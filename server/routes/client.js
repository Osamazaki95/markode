import { Hono } from 'hono'
import { q, one, tx } from '../db.js'
import { need, text, email, phone, password, list, id, file, saveFile, sendFile, whoami, lock, fits, limit, rights, isTeam, signIn, signOut } from '../lib.js'
import { me, tellTeam, cairo } from './public.js'

const r = new Hono()
r.use(async (c, next) => {
  const u = await whoami(c)
  need(u, 401, 'login')
  c.set('user', u)
  await next()
})
const uid = c => c.get('user').id
export const PROJECT = `select p.*, u.name as client,
  (select count(*)::int from files f where f.project_id = p.id) as files,
  (select a.id from approvals a where a.project_id = p.id and a.status = 'waiting' order by a.id desc limit 1) as waiting
  from projects p join users u on u.id = p.client_id`
export const INVOICE = `select i.*, u.name as client, p.name as project,
  (i.status = 'waiting' and i.due < $1) as late
  from invoices i join users u on u.id = i.client_id left join projects p on p.id = i.project_id`

/* ---------- the person ---------- */
r.put('/me', async c => {
  const b = await c.req.json(), e = email(b.email), u = c.get('user')
  need(e === u.email || (await fits(b.pass, u.pass)), 403, 'pass-needed')
  need(!(await one('select 1 from users where email = $1 and id <> $2', [e, u.id])), 409, 'taken')
  return c.json({ me: me(await one('update users set name = $2, phone = $3, email = $4, business = $5 where id = $1 returning *', [u.id, text(b.name, 120, 1), b.phone || !isTeam(u.role) ? phone(b.phone) : '', e, text(b.business, 160)])) })
})
r.post('/me/pass', async c => {
  await limit(c, 'pass', 10, 15)
  const b = await c.req.json(), u = c.get('user')
  need(await fits(b.old, u.pass), 403, 'old')
  await q('update users set pass = $2 where id = $1', [u.id, await lock(password(b.pass))])
  await q('delete from sessions where user_id = $1', [u.id])
  await signIn(c, u.id)
  return c.json({ ok: true })
})
r.post('/me/delete', async c => {
  await limit(c, 'pass', 10, 15)
  const u = c.get('user')
  need(u.role !== 'owner', 403, 'owner')
  need(await fits((await c.req.json()).pass, u.pass), 403, 'old')
  await signOut(c)
  await q('delete from users where id = $1', [u.id])
  return c.json({ ok: true })
})

/* ---------- home and projects ---------- */
r.get('/home', async c => {
  const [projects, approvals, invoices, n] = [
    await q(PROJECT + ' where p.client_id = $1 order by p.id desc', [uid(c)]),
    await q("select a.id, a.title, p.name as project from approvals a join projects p on p.id = a.project_id where p.client_id = $1 and a.status = 'waiting' order by a.id", [uid(c)]),
    await q(INVOICE + " where i.client_id = $2 and i.status = 'waiting' order by i.due limit 1", [cairo(), uid(c)]),
    await one('select count(*)::int as n from notes where user_id = $1 and not read', [uid(c)])
  ]
  return c.json({ projects, approvals, invoice: invoices[0] || null, unread: n.n })
})
r.get('/projects', async c => c.json({ projects: await q(PROJECT + ' where p.client_id = $1 order by p.id desc', [uid(c)]) }))
const mine = async c => {
  const p = await one(PROJECT + ' where p.id = $1 and p.client_id = $2', [id(c), uid(c)])
  need(p, 404, 'gone')
  return p
}
r.get('/projects/:id', async c => {
  const p = await mine(c)
  const x = await one("select (select count(*)::int from invoices where project_id = $1 and status = 'waiting') as bills, (select count(*)::int from messages where client_id = $2 and by_team and not read) as unread, (select count(*)::int from tasks where project_id = $1) as tasks, (select count(*)::int from tasks where project_id = $1 and done_at is not null) as done", [p.id, uid(c)])
  return c.json({ project: p, ...x })
})
const FILE = 'select id, name, type, size, by_team, created, project_id from files'
r.get('/projects/:id/files', async c => {
  const p = await mine(c)
  return c.json({ project: p, files: await q(FILE + ' where project_id = $1 order by id desc', [p.id]) })
})
r.post('/projects/:id/files', async c => {
  await limit(c, 'file', 40, 60)
  const p = await mine(c), f = file(await c.req.json())
  const n = await saveFile(q, f, { client: uid(c), project: p.id })
  await tellTeam('projects', 'file', p.id, f.name)
  return c.json({ id: n }, 201)
})

/* ---------- files: the client sees their own, the team sees what its role allows ---------- */
const seen = async (c, cols) => {
  const u = c.get('user'), f = await one(`select ${cols}, client_id, project_id, request_id from files where id = $1`, [id(c)])
  const can = rights(u.role)
  need(f && (isTeam(u.role)
    ? (f.project_id && can.includes('projects')) || (f.request_id && can.includes('requests')) || (!f.project_id && f.client_id && can.includes('messages'))
    : f.client_id === u.id || (f.project_id && (await one('select 1 from projects where id = $1 and client_id = $2', [f.project_id, u.id])))), 404, 'gone')
  return f
}
r.get('/files/:id', async c => c.json({ file: await seen(c, 'id, name, type, size, by_team, created') }))
r.get('/files/:id/raw', async c => sendFile(await seen(c, 'name, type, data')))

/* ---------- approvals ---------- */
const approval = async c => {
  const a = await one('select a.*, p.name as project, p.client_id, f.name as file, f.type as filetype from approvals a join projects p on p.id = a.project_id left join files f on f.id = a.file_id where a.id = $1 and p.client_id = $2', [id(c), uid(c)])
  need(a, 404, 'gone')
  return a
}
r.get('/approvals/:id', async c => c.json({ approval: await approval(c) }))
r.post('/approvals/:id', async c => {
  const a = await approval(c), b = await c.req.json()
  need(a.status === 'waiting', 409, 'answered')
  const yes = b.yes === true, reply = yes ? '' : text(b.note, 2000, 10)
  await q('update approvals set status = $2, reply = $3 where id = $1', [a.id, yes ? 'yes' : 'changes', reply])
  await tellTeam('projects', yes ? 'approved' : 'changes', a.project_id, a.title)
  return c.json({ status: yes ? 'yes' : 'changes', project: a.project_id })
})

/* ---------- invoices ---------- */
r.get('/invoices', async c => c.json({ invoices: await q(INVOICE + ' where i.client_id = $2 order by i.id desc', [cairo(), uid(c)]) }))
const bill = async c => {
  const i = await one(INVOICE + ' where i.id = $2 and i.client_id = $3', [cairo(), id(c), uid(c)])
  need(i, 404, 'gone')
  return i
}
r.get('/invoices/:id', async c => c.json({ invoice: await bill(c), pay: (await one("select value from settings where key = 'pay'"))?.value || '' }))
r.post('/invoices/:id/pay', async c => {
  const i = await bill(c), b = await c.req.json()
  need(i.status === 'waiting', 409, 'answered')
  const how = text(b.method, 20)
  need(['wallet', 'bank', 'cash'].includes(how), 400, 'check')
  await q("update invoices set status = 'checking', method = $2, ref = $3 where id = $1", [i.id, how, text(b.ref, 120, how === 'cash' ? 0 : 3)])
  await tellTeam('invoices', 'paid', i.id, i.client)
  return c.json({ ok: true })
})

/* ---------- messages, requests, notifications ---------- */
const CHAT = 'select m.id, m.by_team, m.body, m.file_id, m.created, f.name as file from messages m left join files f on f.id = m.file_id where m.client_id = $1 and m.id > $2 order by m.id desc limit 200'
r.get('/chat', async c => {
  const l = await q(CHAT, [uid(c), Number(c.req.query('after')) || 0])
  if (l.some(m => m.by_team)) await q('update messages set read = true where client_id = $1 and by_team and not read', [uid(c)])
  return c.json({ messages: l.reverse() })
})
r.post('/chat', async c => {
  need(c.get('user').role === 'client', 403, 'role')
  await limit(c, 'chat', 120, 60)
  const b = await c.req.json(), f = b.file ? file(b.file) : null, body = text(b.body, 4000, f ? 0 : 1), u = c.get('user')
  await tx(async run => {
    const fid = f ? await saveFile(run, f, { client: u.id }) : null
    await run('insert into messages (client_id, by_team, body, file_id) values ($1, false, $2, $3)', [u.id, body, fid])
    await tellTeam('messages', 'message', u.id, u.name, run)
  })
  return c.json({ ok: true }, 201)
})
r.get('/chats', async c => {
  const last = await one('select body, created, by_team, file_id from messages where client_id = $1 order by id desc limit 1', [uid(c)])
  const { n } = await one('select count(*)::int as n from messages where client_id = $1 and by_team and not read', [uid(c)])
  return c.json({ last: last || null, unread: n })
})
r.post('/requests', async c => {
  await limit(c, 'form', 8, 60)
  const b = await c.req.json(), u = c.get('user')
  const { id } = await one("insert into requests (user_id, kind, name, phone, email, business, info, body) values ($1,'app',$2,$3,$4,$5,$6,$7) returning id",
    [u.id, u.name, u.phone, u.email || '', u.business, JSON.stringify({ need: list([b.need]), title: text(b.title, 160, 1), when: text(b.when, 80) }), text(b.body, 4000, 20)])
  await tellTeam('requests', 'request', id, u.name)
  return c.json({ id }, 201)
})
r.get('/requests', async c => c.json({ requests: await q("select r.id, r.info, r.status, r.created, (select token from quotes o where o.request_id = r.id order by o.id desc limit 1) as offer from requests r where r.user_id = $1 and r.kind <> 'contact' order by r.id desc", [uid(c)]) }))
r.get('/notes', async c => c.json({ notes: await q('select * from notes where user_id = $1 order by id desc limit 60', [uid(c)]) }))
r.post('/notes/read', async c => (await q('update notes set read = true where user_id = $1', [uid(c)]), c.json({ ok: true })))
export default r
