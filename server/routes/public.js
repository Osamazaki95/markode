import { Hono } from 'hono'
import { q, one, tx } from '../db.js'
import { Fail, need, text, list, email, phone, password, date, file, saveFile, limit, note, mail, canMail, signIn, signOut, whoami, lock, fits, hash, sixDigits, isTeam, rights } from '../lib.js'

export const HOURS = ['10:00', '11:30', '13:00', '14:30', '16:00', '18:00']
export const cairo = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
export const tellTeam = async (area, kind, ref, body, run = q) => {
  for (const u of await run("select id, role from users where role <> 'client'", []))
    if (rights(u.role).includes(area)) await note(u.id, kind, ref, body, run)
}
const r = new Hono()

/* ---------- forms on the website ---------- */
r.post('/quote', async c => {
  await limit(c, 'form', 8, 60)
  const b = await c.req.json()
  const row = {
    name: text(b.name, 120, 1), phone: phone(b.phone), email: email(b.mail, true), business: text(b.biz, 160),
    body: text(b.why, 4000, 20),
    info: { need: list(b.need), type: text(b.type, 80), size: text(b.size, 40), when: text(b.when, 80), budget: text(b.budget, 80), amount: text(b.amount, 20) }
  }
  need(row.info.need.length, 400, 'check')
  const f = b.file ? file(b.file) : null
  const u = await whoami(c)
  const id = await tx(async run => {
    const [{ id }] = await run("insert into requests (user_id, kind, name, phone, email, business, info, body) values ($1,'quote',$2,$3,$4,$5,$6,$7) returning id",
      [u?.role === 'client' ? u.id : null, row.name, row.phone, row.email, row.business, JSON.stringify(row.info), row.body])
    if (f) await saveFile(run, f, { request: id })
    await tellTeam('requests', 'request', id, row.name, run)
    return id
  })
  await mail(process.env.TEAM_MAIL, 'Markode: new quote request', `${row.name}\n${row.phone}\n${row.info.need.join(', ')}\n\n${row.body}`)
  return c.json({ id }, 201)
})

r.post('/contact', async c => {
  await limit(c, 'form', 8, 60)
  const b = await c.req.json()
  const v = [text(b.name, 120, 1), phone(b.phone), email(b.mail, true), text(b.msg, 4000, 20)]
  const { id } = await one("insert into requests (kind, name, phone, email, body) values ('contact',$1,$2,$3,$4) returning id", v)
  await tellTeam('requests', 'request', id, v[0])
  await mail(process.env.TEAM_MAIL, 'Markode: new message', `${v[0]}\n${v[1]}\n\n${v[3]}`)
  return c.json({ id }, 201)
})

r.get('/slots', async c => c.json({ taken: (await q('select day, hour from bookings where day >= $1', [cairo()])).map(x => x.day + ' ' + x.hour) }))
r.post('/book', async c => {
  await limit(c, 'book', 5, 60)
  const b = await c.req.json()
  const day = date(b.day), hour = text(b.hour, 5), now = Date.parse(cairo())
  need(HOURS.includes(hour) && new Date(day).getUTCDay() !== 5 && Date.parse(day) > now && Date.parse(day) <= now + 21 * 864e5, 400, 'date')
  const u = await whoami(c)
  const row = await one('insert into bookings (user_id, day, hour, how, name, phone) values ($1,$2,$3,$4,$5,$6) on conflict (day, hour) do nothing returning id',
    [u?.id ?? null, day, hour, text(b.how, 40, 1), u?.name || text(b.name, 120), phone(b.phone)])
  need(row, 409, 'slot')
  await tellTeam('agenda', 'booking', row.id, `${day} ${hour}`)
  return c.json({ day, hour }, 201)
})

/* ---------- a written quote, opened from its private link ---------- */
const offer = c => one('select o.*, r.name, r.business from quotes o join requests r on r.id = o.request_id where o.token = $1', [text(c.req.param('token'), 80)])
r.get('/offer/:token', async c => {
  const o = await offer(c)
  need(o, 404, 'gone')
  return c.json({ name: o.name, business: o.business, items: o.items, total: o.total, handover: o.handover, notes: o.notes, status: o.status, created: o.created })
})
r.post('/offer/:token', async c => {
  await limit(c, 'offer', 20, 60)
  const o = await offer(c), { yes } = await c.req.json()
  need(o, 404, 'gone')
  need(o.status === 'sent', 409, 'answered')
  const status = yes === true ? 'accepted' : 'refused'
  await q('update quotes set status = $2 where id = $1', [o.id, status])
  await q('update requests set status = $2 where id = $1', [o.request_id, status])
  await tellTeam('requests', 'quote-' + status, o.request_id, o.name)
  return c.json({ status })
})

/* ---------- accounts ---------- */
export const me = u => u && { id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone, business: u.business, team: isTeam(u.role), can: rights(u.role) }
r.get('/me', async c => c.json({ me: me(await whoami(c)) || null }))

r.post('/auth/register', async c => {
  await limit(c, 'register', 6, 60)
  const b = await c.req.json()
  const v = [text(b.name, 120, 1), email(b.email), phone(b.phone), await lock(password(b.pass))]
  need(v[1] !== String(process.env.OWNER_EMAIL || '').toLowerCase(), 409, 'taken')
  const u = await one('insert into users (name, email, phone, pass) values ($1,$2,$3,$4) on conflict (email) do nothing returning *', v)
  need(u, 409, 'taken')
  await signIn(c, u.id)
  return c.json({ me: me(u) }, 201)
})

// The first owner comes from the server's own settings, once. After that the database decides.
async function firstOwner(mailAddr, pass) {
  const E = process.env.OWNER_EMAIL?.trim().toLowerCase(), P = process.env.OWNER_PASSWORD
  if (!E || !P || P.length < 10 || mailAddr !== E || hash(pass) !== hash(P)) return
  if (await one("select 1 from users where role = 'owner'")) return
  return one("insert into users (role, name, email, pass) values ('owner','Markode',$1,$2) on conflict (email) do update set role = 'owner', pass = excluded.pass returning *", [E, await lock(P)])
}
r.post('/auth/login', async c => {
  await limit(c, 'login', 30, 15)
  const b = await c.req.json(), e = email(b.email), pass = String(b.pass ?? '')
  let u = await one('select * from users where email = $1', [e])
  if (u?.role !== 'owner') u = (await firstOwner(e, pass)) || u
  need(!(u?.locked_until && new Date(u.locked_until) > new Date()), 423, 'locked')
  if (!(await fits(pass, u?.pass))) {
    if (u) {
      const { tries } = await one('update users set tries = tries + 1 where id = $1 returning tries', [u.id])
      if (tries >= 5) {
        await q("update users set tries = 0, locked_until = now() + interval '15 minutes' where id = $1", [u.id])
        throw new Fail(423, 'locked')
      }
    }
    throw new Fail(401, 'wrong')
  }
  need(!b.team || isTeam(u.role), 403, 'team')
  await q('update users set tries = 0, locked_until = null where id = $1', [u.id])
  await signIn(c, u.id, b.short ? 1 : 30)
  return c.json({ me: me(u) })
})
r.post('/auth/logout', async c => (await signOut(c), c.json({ ok: true })))

r.post('/auth/forgot', async c => {
  await limit(c, 'forgot', 5, 60)
  const e = email((await c.req.json()).email)
  if (canMail()) {
    const u = await one('select id from users where email = $1', [e])
    if (u) {
      const code = sixDigits()
      await q("delete from links where user_id = $1 and kind = 'reset'", [u.id])
      await q("insert into links (id, kind, user_id, expires) values ($1,'reset',$2, now() + interval '10 minutes')", [hash(u.id + ':' + code), u.id])
      await mail(e, `Markode: ${code}`, `${code}\n\nYour code works for 10 minutes. If you did not ask for it, ignore this message.\nالكود شغّال 10 دقايق. لو مش انت اللي طلبته، سيبه.`)
    }
  }
  return c.json({ mail: canMail() }) // same answer whether or not the account exists
})
const newPass = async (c, userId, pass) => {
  await q('update users set pass = $2, tries = 0, locked_until = null where id = $1', [userId, await lock(pass)])
  await q('delete from sessions where user_id = $1', [userId])
  await q('delete from links where user_id = $1', [userId])
  await signIn(c, userId)
  return c.json({ me: me(await one('select * from users where id = $1', [userId])) })
}
r.post('/auth/reset', async c => {
  await limit(c, 'reset', 10, 60)
  const b = await c.req.json(), pass = password(b.pass)
  const l = await one("select l.* from links l join users u on u.id = l.user_id where u.email = $1 and l.kind = 'reset' and l.expires > now() and l.tries < 5", [email(b.email)])
  need(l, 400, 'code')
  if (l.id !== hash(l.user_id + ':' + text(b.code, 6))) {
    await q('update links set tries = tries + 1 where id = $1', [l.id])
    throw new Fail(400, 'code')
  }
  return newPass(c, l.user_id, pass)
})
r.post('/auth/open', async c => {
  await limit(c, 'open', 20, 60)
  const b = await c.req.json(), pass = password(b.pass)
  const l = await one("select * from links where id = $1 and kind = 'access' and expires > now()", [hash(text(b.token, 80))])
  need(l, 404, 'gone')
  return newPass(c, l.user_id, pass)
})
export default r
