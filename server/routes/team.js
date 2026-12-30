import { Hono } from 'hono'
import { q, one, tx } from '../db.js'
import { need, text, email, phone, whole, date, id, file, saveFile, whoami, note, may, isTeam, rights, ROLES, accessLink, token, mail, limit } from '../lib.js'
import { PROJECT, INVOICE } from './client.js'
import { cairo } from './public.js'

const r = new Hono()
r.use(async (c, next) => {
  const u = await whoami(c)
  need(u, 401, 'login')
  need(isTeam(u.role), 403, 'team')
  c.set('user', u)
  await next()
})
const has = (c, a) => rights(c.get('user').role).includes(a)
const found = x => (need(x, 404, 'gone'), x)
const trim = (c, p) => (has(c, 'invoices') || has(c, 'clients') ? p : { ...p, value: undefined })

r.get('/overview', async c => {
  const day = cairo(), out = { projects: 0, waiting: 0, requests: [], calls: [] }
  if (has(c, 'projects')) {
    Object.assign(out, await one("select (select count(*)::int from projects where stage < 5) as projects, (select count(*)::int from approvals where status = 'waiting') as waiting"))
    out.weeks = (await q("select w::int as w, (select count(*)::int from tasks where done_at >= date_trunc('week', now()) - make_interval(weeks => 7 - w::int) and done_at < date_trunc('week', now()) - make_interval(weeks => 6 - w::int)) as n from generate_series(0, 7) w order by w")).map(x => x.n)
  }
  if (has(c, 'invoices')) Object.assign(out, await one("select coalesce(sum(amount) filter (where due >= $1 and left(due, 7) = left($1, 7)), 0)::int as due, coalesce(sum(amount) filter (where due < $1), 0)::int as late, (select count(*)::int from invoices where status = 'checking') as checking from invoices where status = 'waiting'", [day]))
  if (has(c, 'requests')) out.requests = await q("select id, name, business, info, status, kind, created from requests where status = 'new' order by id desc limit 5")
  if (has(c, 'agenda')) out.calls = await q('select id, day, hour, how, name, phone from bookings where day >= $1 order by day, hour limit 4', [day])
  if (has(c, 'messages')) out.unread = (await one('select count(distinct client_id)::int as n from messages where not by_team and not read')).n
  return c.json(out)
})

/* ---------- requests and quotes ---------- */
r.get('/requests', may('requests'), async c => c.json({ requests: await q('select id, name, business, info, status, kind, created from requests order by id desc limit 300') }))
r.get('/requests/:id', may('requests'), async c => {
  const x = found(await one('select * from requests where id = $1', [id(c)]))
  return c.json({ request: x, files: await q('select id, name, size from files where request_id = $1', [x.id]), quote: (await one('select token, items, total, status, handover from quotes where request_id = $1 order by id desc limit 1', [x.id])) || null })
})
r.patch('/requests/:id', may('requests'), async c => {
  const s = text((await c.req.json()).status, 20)
  need(['new', 'called', 'declined'].includes(s), 400, 'check')
  const x = found(await one('update requests set status = $2 where id = $1 returning id, user_id', [id(c), s]))
  if (s === 'declined' && x.user_id) await note(x.user_id, 'declined', x.id)
  return c.json({ ok: true })
})
r.post('/requests/:id/quote', may('requests'), async c => {
  const b = await c.req.json(), x = found(await one('select * from requests where id = $1', [id(c)]))
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 20).map(i => ({ label: text(i.label, 200, 1), price: whole(i.price, 1) }))
  need(items.length, 400, 'check')
  const t = token(), total = items.reduce((a, i) => a + i.price, 0)
  await q("update quotes set status = 'replaced' where request_id = $1 and status = 'sent'", [x.id])
  await q('insert into quotes (token, request_id, items, total, handover, notes) values ($1,$2,$3,$4,$5,$6)', [t, x.id, JSON.stringify(items), total, b.handover ? date(b.handover) : '', text(b.notes, 2000)])
  await q("update requests set status = 'quoted' where id = $1", [x.id])
  if (x.user_id) await note(x.user_id, 'quote', null, t)
  const sent = await mail(x.email, 'Markode: your quote', `${process.env.SITE_URL || new URL(c.req.url).origin}/#offer/${t}`)
  return c.json({ token: t, mailed: sent }, 201)
})

/* ---------- clients ---------- */
r.get('/clients', may('clients'), async c => c.json({ clients: await q("select u.id, u.name, u.business, u.phone, (select count(*)::int from projects where client_id = u.id) as projects, (select coalesce(sum(amount), 0)::int from invoices where client_id = u.id and status <> 'paid') as owed from users u where role = 'client' order by u.id desc") }))
r.get('/pick-clients', async c => (need(has(c, 'projects') || has(c, 'invoices'), 403, 'role'), c.json({ clients: await q("select id, name, business from users where role = 'client' order by name") })))
r.get('/clients/:id', may('clients'), async c => {
  const u = found(await one("select id, name, email, phone, business, created, pass is not null as open from users where id = $1 and role = 'client'", [id(c)]))
  const sums = await one("select coalesce(sum(amount) filter (where status = 'paid'), 0)::int as paid, coalesce(sum(amount) filter (where status <> 'paid'), 0)::int as owed from invoices where client_id = $1", [u.id])
  return c.json({ client: u, ...sums, projects: await q('select id, name, stage from projects where client_id = $1 order by id desc', [u.id]) })
})
r.post('/clients', may('clients'), async c => {
  const b = await c.req.json()
  const u = await one('insert into users (name, phone, email, business) values ($1,$2,$3,$4) on conflict (email) do nothing returning id', [text(b.name, 120, 1), phone(b.phone), email(b.email), text(b.business, 160)])
  need(u, 409, 'taken')
  return c.json({ id: u.id, token: await accessLink(u.id) }, 201)
})
r.post('/clients/:id/link', may('clients'), async c => {
  const u = found(await one("select id from users where id = $1 and role = 'client'", [id(c)]))
  return c.json({ token: await accessLink(u.id) })
})

/* ---------- projects ---------- */
r.get('/projects', may('projects'), async c => c.json({ projects: (await q(PROJECT + ' order by p.id desc')).map(p => trim(c, p)) }))
r.post('/projects', may('projects'), async c => {
  need(has(c, 'clients'), 403, 'role')
  const b = await c.req.json()
  const v = [text(b.name, 160, 1), whole(b.value, 0), date(b.handover)]
  const out = await tx(async run => {
    let client = b.client ? whole(b.client, 1) : null, req
    if (b.request) {
      ;[req] = await run('select * from requests where id = $1', [whole(b.request, 1)])
      need(req, 404, 'gone')
      client ||= req.user_id
      if (!client) {
        if (req.email) need(!(await run('select 1 from users where email = $1', [req.email])).length, 409, 'pick-client')
        ;[{ id: client }] = await run('insert into users (name, phone, email, business) values ($1,$2,$3,$4) returning id', [req.name, req.phone, req.email || null, req.business])
      }
    }
    need(client && (await run("select 1 from users where id = $1 and role = 'client'", [client])).length, 400, 'check')
    const [p] = await run('insert into projects (client_id, name, value, handover) values ($1,$2,$3,$4) returning id', [client, ...v])
    if (req) await run("update requests set status = 'project', user_id = $2 where id = $1", [req.id, client])
    await note(client, 'project', p.id, v[0], run)
    return { id: p.id, client }
  })
  return c.json(out, 201)
})
const project = async c => found(await one(PROJECT + ' where p.id = $1', [id(c)]))
r.get('/projects/:id', may('projects'), async c => {
  const p = trim(c, await project(c))
  return c.json({
    project: p,
    tasks: await q('select id, title, done_at is not null as done from tasks where project_id = $1 order by id', [p.id]),
    files: await q('select id, name, size, by_team, created from files where project_id = $1 order by id desc', [p.id]),
    approvals: await q('select id, title, status, reply, created from approvals where project_id = $1 order by id desc', [p.id])
  })
})
r.patch('/projects/:id', may('projects'), async c => {
  const p = await project(c), stage = whole((await c.req.json()).stage, 0, 5)
  if (stage !== p.stage) {
    await q('update projects set stage = $2 where id = $1', [p.id, stage])
    await note(p.client_id, 'stage', p.id, String(stage))
  }
  return c.json({ stage })
})
r.post('/projects/:id/tasks', may('projects'), async c => {
  const p = await project(c)
  return c.json(await one('insert into tasks (project_id, title) values ($1,$2) returning id, title', [p.id, text((await c.req.json()).title, 200, 1)]), 201)
})
r.patch('/tasks/:id', may('projects'), async c => {
  const done = (await c.req.json()).done === true
  found(await one('update tasks set done_at = case when $2 then now() else null end where id = $1 returning id', [id(c), done]))
  return c.json({ ok: true })
})
r.delete('/tasks/:id', may('projects'), async c => (await q('delete from tasks where id = $1', [id(c)]), c.json({ ok: true })))
r.post('/projects/:id/files', may('projects'), async c => {
  const p = await project(c), f = file(await c.req.json())
  const n = await saveFile(q, f, { client: p.client_id, project: p.id, team: true })
  await note(p.client_id, 'file', p.id, f.name)
  return c.json({ id: n }, 201)
})
r.post('/projects/:id/approvals', may('projects'), async c => {
  const p = await project(c), b = await c.req.json(), title = text(b.title, 160, 1), f = b.file ? file(b.file) : null
  const n = await tx(async run => {
    const fid = f ? await saveFile(run, f, { client: p.client_id, project: p.id, team: true }) : null
    await run("update approvals set status = 'replaced' where project_id = $1 and status = 'waiting'", [p.id])
    const [a] = await run('insert into approvals (project_id, file_id, title, note) values ($1,$2,$3,$4) returning id', [p.id, fid, title, text(b.note, 2000)])
    await note(p.client_id, 'approve', a.id, title, run)
    return a.id
  })
  return c.json({ id: n }, 201)
})

/* ---------- invoices ---------- */
r.get('/invoices', may('invoices'), async c => c.json({ invoices: await q(INVOICE + ' order by i.id desc limit 300', [cairo()]) }))
const bill = async c => found(await one(INVOICE + ' where i.id = $2', [cairo(), id(c)]))
r.get('/invoices/:id', may('invoices'), async c => c.json({ invoice: await bill(c) }))
r.post('/invoices', may('invoices'), async c => {
  const b = await c.req.json(), client = whole(b.client, 1)
  found(await one("select 1 from users where id = $1 and role = 'client'", [client]))
  const x = await one('insert into invoices (client_id, title, amount, due) values ($1,$2,$3,$4) returning id', [client, text(b.title, 200, 1), whole(b.amount, 1), date(b.due)])
  if (b.project) await q('update invoices set project_id = p.id from projects p where invoices.id = $1 and p.id = $2 and p.client_id = $3', [x.id, whole(b.project, 1), client])
  await note(client, 'invoice', x.id)
  return c.json(x, 201)
})
r.post('/invoices/:id/paid', may('invoices'), async c => {
  const i = await bill(c)
  await q("update invoices set status = 'paid', paid_at = now() where id = $1", [i.id])
  await note(i.client_id, 'receipt', i.id)
  return c.json({ ok: true })
})
r.post('/invoices/:id/unpaid', may('invoices'), async c => {
  const i = await bill(c)
  need(i.status === 'checking', 409, 'answered')
  await q("update invoices set status = 'waiting', method = '', ref = '' where id = $1", [i.id])
  await note(i.client_id, 'unpaid', i.id)
  return c.json({ ok: true })
})
r.post('/invoices/:id/remind', may('invoices'), async c => {
  const i = await bill(c)
  need(i.status === 'waiting', 409, 'answered')
  await q('update invoices set reminded_at = now() where id = $1', [i.id])
  await note(i.client_id, 'remind', i.id)
  return c.json({ ok: true })
})

/* ---------- calendar, messages, team, settings ---------- */
r.get('/agenda', may('agenda'), async c => c.json({ calls: await q('select id, day, hour, how, name, phone from bookings where day >= $1 order by day, hour', [cairo()]) }))
r.delete('/agenda/:id', may('agenda'), async c => {
  const b = found(await one('delete from bookings where id = $1 returning user_id, day, hour', [id(c)]))
  if (b.user_id) await note(b.user_id, 'uncall', null, b.day + ' ' + b.hour)
  return c.json({ ok: true })
})
r.get('/chats', may('messages'), async c => c.json({ chats: await q("select u.id, u.name, m.body, m.created, m.by_team, (select count(*)::int from messages x where x.client_id = u.id and not x.by_team and not x.read) as unread from users u join messages m on m.id = (select max(id) from messages where client_id = u.id) where u.role = 'client' order by m.id desc") }))
r.get('/chats/:id', may('messages'), async c => {
  const u = found(await one("select id, name, phone from users where id = $1 and role = 'client'", [id(c)]))
  const l = await q('select m.id, m.by_team, m.body, m.file_id, m.created, f.name as file from messages m left join files f on f.id = m.file_id where m.client_id = $1 and m.id > $2 order by m.id desc limit 200', [u.id, Number(c.req.query('after')) || 0])
  if (l.some(m => !m.by_team)) await q('update messages set read = true where client_id = $1 and not by_team and not read', [u.id])
  return c.json({ client: u, messages: l.reverse() })
})
r.post('/chats/:id', may('messages'), async c => {
  const b = await c.req.json(), u = found(await one("select id from users where id = $1 and role = 'client'", [id(c)]))
  const f = b.file ? file(b.file) : null, body = text(b.body, 4000, f ? 0 : 1)
  await tx(async run => {
    const fid = f ? await saveFile(run, f, { client: u.id, team: true }) : null
    await run('insert into messages (client_id, by_team, body, file_id) values ($1, true, $2, $3)', [u.id, body, fid])
    await note(u.id, 'message', null, '', run)
  })
  return c.json({ ok: true }, 201)
})
r.get('/members', may('team'), async c => c.json({ members: await q("select id, name, email, role, pass is not null as open from users where role <> 'client' order by id") }))
r.post('/members', may('team'), async c => {
  await limit(c, 'invite', 20, 60)
  const b = await c.req.json(), role = text(b.role, 20)
  need(ROLES.includes(role) && role !== 'owner', 400, 'check')
  const u = await one('insert into users (role, name, email) values ($1,$2,$3) on conflict (email) do nothing returning id', [role, text(b.name, 120, 1), email(b.email)])
  need(u, 409, 'taken')
  return c.json({ id: u.id, token: await accessLink(u.id) }, 201)
})
r.post('/members/:id/link', may('team'), async c => {
  const u = found(await one("select id from users where id = $1 and role not in ('client','owner')", [id(c)]))
  return c.json({ token: await accessLink(u.id) })
})
r.delete('/members/:id', may('team'), async c => {
  found(await one("delete from users where id = $1 and role not in ('client','owner') returning id", [id(c)]))
  return c.json({ ok: true })
})
r.get('/settings', may('settings'), async c => c.json({ pay: (await one("select value from settings where key = 'pay'"))?.value || '' }))
r.put('/settings', may('settings'), async c => {
  await q("insert into settings (key, value) values ('pay', $1) on conflict (key) do update set value = excluded.value", [text((await c.req.json()).pay, 1000)])
  return c.json({ ok: true })
})
export default r
