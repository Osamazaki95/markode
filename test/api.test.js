// The whole API against a throwaway database: node --test
import test from 'node:test'
import assert from 'node:assert/strict'
if (!process.env.DATABASE_URL) process.env.DATA_DIR = 'memory'
process.env.OWNER_EMAIL = 'owner@example.com'
process.env.OWNER_PASSWORD = 'Owner-pass-2026'
process.env.TRUST_PROXY = '1'
const { app } = await import('../server/app.js')

let n = 0
/** One browser: its own cookies and its own address. */
function browser() {
  const jar = {}, ip = '10.0.0.' + ++n
  const go = async (method, path, body, extra = {}) => {
    const r = await app.request('http://site.test/api' + path, {
      method,
      headers: { host: 'site.test', 'x-forwarded-for': ip, cookie: Object.entries(jar).map(x => x.join('=')).join('; '), ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...extra },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    for (const c of r.headers.getSetCookie()) {
      const [k, v] = c.split(';')[0].split('=')
      if (/max-age=0/i.test(c)) delete jar[k]
      else jar[k] = v
    }
    const j = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text()
    return { s: r.status, ...(typeof j === 'object' ? j : { text: j }), h: r.headers }
  }
  return { get: p => go('GET', p), post: (p, b = {}, x) => go('POST', p, b, x), put: (p, b) => go('PUT', p, b), patch: (p, b) => go('PATCH', p, b), del: p => go('DELETE', p), jar }
}
const PNG = { name: 'design.png', type: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }
const mona = browser(), other = browser(), owner = browser(), guest = browser()
const G = {}

test('accounts', async () => {
  assert.equal((await guest.get('/home')).s, 401)
  assert.equal((await mona.post('/auth/register', { name: 'Mona', email: 'mona@example.com', phone: '01012345678', pass: 'short' })).error, 'pass')
  const r = await mona.post('/auth/register', { name: 'Mona <b>', email: 'Mona@Example.com', phone: '+20 101 234 5678', pass: 'mona-pass-1' })
  assert.equal(r.s, 201)
  assert.equal(r.me.phone, '01012345678')
  assert.ok(!JSON.stringify(r).includes('pass'))
  G.mona = r.me.id
  assert.equal((await other.post('/auth/register', { name: 'x', email: 'mona@example.com', phone: '01012345678', pass: 'mona-pass-1' })).error, 'taken')
  assert.equal((await other.post('/auth/register', { name: 'Other', email: 'other@example.com', phone: '01112345678', pass: 'other-pass-1' })).s, 201)
  assert.equal((await guest.post('/auth/register', { name: 'x', email: 'owner@example.com', phone: '01012345678', pass: 'steal-it-1' })).error, 'taken')
  assert.equal((await mona.get('/team/overview')).s, 403)
})
test('only our own pages may write', async () => {
  assert.equal((await guest.post('/contact', {}, { origin: 'https://evil.example' })).error, 'origin')
})
test('visitor addresses are only believed from Cloudflare', async () => {
  const { fromCloudflare } = await import('../server/lib.js')
  assert.ok(fromCloudflare('172.68.1.1') && fromCloudflare('2a06:98c0:3600::103'))
  assert.ok(!fromCloudflare('41.33.1.1') && !fromCloudflare('nonsense'))
})
test('the first owner', async () => {
  assert.equal((await owner.post('/auth/login', { email: 'owner@example.com', pass: 'wrong-pass-1' })).error, 'wrong')
  const r = await owner.post('/auth/login', { email: 'owner@example.com', pass: 'Owner-pass-2026', team: true })
  assert.equal(r.me.role, 'owner')
  assert.equal((await other.post('/auth/login', { email: 'other@example.com', pass: 'other-pass-1', team: true })).error, 'team')
})
test('five wrong passwords lock the account', async () => {
  const b = browser()
  await b.post('/auth/register', { name: 'L', email: 'lock@example.com', phone: '01012345678', pass: 'lock-pass-1' })
  for (let i = 0; i < 4; i++) assert.equal((await b.post('/auth/login', { email: 'lock@example.com', pass: 'x' })).error, 'wrong')
  assert.equal((await b.post('/auth/login', { email: 'lock@example.com', pass: 'x' })).s, 423)
  assert.equal((await b.post('/auth/login', { email: 'lock@example.com', pass: 'lock-pass-1' })).error, 'locked')
})
test('quote request, quote, project', async () => {
  assert.equal((await guest.post('/quote', { need: ['Website'], name: 'Karim', phone: '123', why: 'x'.repeat(30) })).error, 'phone')
  const r = await guest.post('/quote', { need: ['Website'], name: 'Karim', phone: '٠١٠١٢٣٤٥٦٧٨', biz: 'Café', why: 'We count stock by hand every week', file: PNG })
  assert.equal(r.s, 201)
  const d = await owner.get('/team/requests/' + r.id)
  assert.equal(d.request.phone, '01012345678')
  assert.equal(d.files.length, 1)
  assert.equal((await owner.get(`/files/${d.files[0].id}/raw`)).s, 200)
  assert.equal((await mona.get(`/files/${d.files[0].id}/raw`)).s, 404)
  const o = await owner.post(`/team/requests/${r.id}/quote`, { items: [{ label: 'Site', price: 9000 }, { label: 'Photos', price: '1500' }], handover: '2027-02-01' })
  assert.equal((await guest.get('/offer/' + o.token)).total, 10500)
  assert.equal((await guest.get('/offer/nope')).s, 404)
  assert.equal((await guest.post('/offer/' + o.token, { yes: true })).status, 'accepted')
  assert.equal((await guest.post('/offer/' + o.token, { yes: false })).error, 'answered')
  const p = await owner.post('/team/projects', { request: r.id, name: 'Café site', value: 10500, handover: '2027-02-01' })
  assert.equal(p.s, 201)
  const link = await owner.post(`/team/clients/${p.client}/link`), karim = browser()
  assert.equal((await karim.post('/auth/open', { token: link.token, pass: 'karim-pass-1' })).me.name, 'Karim')
  assert.equal((await karim.post('/auth/open', { token: link.token, pass: 'karim-pass-2' })).error, 'gone')
  assert.equal((await karim.get('/home')).projects.length, 1)
})
test('project, files, approval', async () => {
  const p = await owner.post('/team/projects', { client: G.mona, name: 'Shop system', value: 25000, handover: '2027-01-20' })
  G.p = p.id
  assert.equal((await owner.patch('/team/projects/' + p.id, { stage: 9 })).s, 400)
  await owner.patch('/team/projects/' + p.id, { stage: 2 })
  assert.equal((await mona.get('/projects/' + p.id)).project.stage, 2)
  assert.equal((await other.get('/projects/' + p.id)).s, 404)
  const a = await owner.post(`/team/projects/${p.id}/approvals`, { title: 'Sales screen', file: PNG })
  const seen = await mona.get('/approvals/' + a.id)
  assert.equal(seen.approval.file, 'design.png')
  assert.equal((await other.get('/approvals/' + a.id)).s, 404)
  assert.equal((await other.post('/approvals/' + a.id, { yes: true })).s, 404)
  assert.equal((await other.get(`/files/${seen.approval.file_id}/raw`)).s, 404)
  assert.equal((await mona.get(`/files/${seen.approval.file_id}/raw`)).h.get('content-type'), 'image/png')
  assert.equal((await mona.post('/approvals/' + a.id, { note: 'short' })).s, 400)
  assert.equal((await mona.post('/approvals/' + a.id, { yes: true })).status, 'yes')
  assert.equal((await mona.post(`/projects/${p.id}/files`, { name: 'x.html', type: 'text/html', data: 'PGI+' })).s, 201)
  const f = (await mona.get(`/projects/${p.id}/files`)).files[0], raw = await mona.get(`/files/${f.id}/raw`)
  assert.equal(raw.h.get('content-type'), 'application/octet-stream')
  assert.match(raw.h.get('content-disposition'), /^attachment/)
  assert.equal((await other.post(`/projects/${p.id}/files`, PNG)).s, 404)
})
test('invoices', async () => {
  const i = await owner.post('/team/invoices', { client: G.mona, title: 'Stage 1', amount: 12500, due: '2026-01-01' })
  assert.equal((await mona.get('/invoices/' + i.id)).invoice.late, true)
  assert.equal((await other.get('/invoices/' + i.id)).s, 404)
  assert.equal((await mona.post(`/invoices/${i.id}/pay`, { method: 'bank', ref: '' })).s, 400)
  assert.equal((await mona.post(`/invoices/${i.id}/pay`, { method: 'bank', ref: 'TX-1' })).s, 200)
  assert.equal((await mona.post(`/invoices/${i.id}/pay`, { method: 'bank', ref: 'TX-1' })).error, 'answered')
  assert.equal((await mona.post(`/team/invoices/${i.id}/paid`)).s, 403)
  await owner.post(`/team/invoices/${i.id}/paid`)
  assert.equal((await mona.get('/invoices/' + i.id)).invoice.status, 'paid')
})
test('messages and notifications', async () => {
  await mona.post('/chat', { body: '<img src=x onerror=alert(1)>' })
  assert.equal((await owner.get('/team/chats')).chats[0].unread, 1)
  await owner.post('/team/chats/' + G.mona, { body: 'Hello' })
  assert.equal((await mona.get('/chat')).messages.length, 2)
  assert.equal((await other.get('/chat')).messages.length, 0)
  assert.ok((await mona.get('/notes')).notes.length > 3)
})
test('team roles', async () => {
  const m = await owner.post('/team/members', { name: 'Dev', email: 'dev@example.com', role: 'developer' }), dev = browser()
  assert.equal((await owner.post('/team/members', { name: 'X', email: 'x@example.com', role: 'owner' })).s, 400)
  await dev.post('/auth/open', { token: m.token, pass: 'dev-pass-12' })
  assert.equal((await dev.get('/team/projects')).s, 200)
  assert.equal((await dev.get('/team/projects/' + G.p)).project.value, undefined)
  for (const p of ['/team/invoices', '/team/clients', '/team/requests', '/team/members', '/team/settings', '/team/chats', '/team/agenda']) assert.equal((await dev.get(p)).s, 403, p)
  assert.equal((await dev.post('/team/projects', { client: G.mona, name: 'x', value: 1, handover: '2027-01-01' })).s, 403)
  await owner.del('/team/members/' + m.id)
  assert.equal((await dev.get('/team/projects')).s, 401)
})
test('booking', async () => {
  let d = Date.now() + 2 * 864e5
  while (new Date(d).getUTCDay() === 5) d += 864e5
  const day = new Date(d).toISOString().slice(0, 10), b = { day, hour: '10:00', how: 'Phone', name: 'A', phone: '01012345678' }
  const two = await Promise.all([guest.post('/book', b), other.post('/book', b)])
  assert.deepEqual(two.map(x => x.s).sort(), [201, 409])
  assert.equal((await guest.post('/book', { ...b, day: '2020-01-01' })).error, 'date')
  assert.deepEqual((await guest.get('/slots')).taken, [day + ' 10:00'])
})
test('password change, email change and delete', async () => {
  assert.equal((await other.put('/me', { name: 'O', email: 'new@example.com', phone: '01112345678' })).error, 'pass-needed')
  assert.equal((await other.post('/me/pass', { old: 'nope', pass: 'other-pass-2' })).error, 'old')
  assert.equal((await other.post('/me/pass', { old: 'other-pass-1', pass: 'other-pass-2' })).s, 200)
  assert.equal((await other.post('/auth/forgot', { email: 'other@example.com' })).mail, false)
  assert.equal((await other.post('/auth/reset', { email: 'other@example.com', code: '000000', pass: 'other-pass-3' })).error, 'code')
  assert.equal((await other.post('/me/delete', { pass: 'other-pass-2' })).s, 200)
  assert.equal((await other.post('/auth/login', { email: 'other@example.com', pass: 'other-pass-2' })).error, 'wrong')
  assert.equal((await owner.post('/me/delete', { pass: 'Owner-pass-2026' })).error, 'owner')
})
test('cashier: a full shift', async () => {
  const c = browser(), z = browser()
  assert.equal((await c.get('/pos/sell')).error, 'pin')
  for (const b of [c, z]) {
    await b.post('/pos/start')
    assert.equal((await b.post('/pos/pin', { pin: '0000' })).error, 'pin-wrong')
    assert.equal((await b.post('/pos/pin', { pin: '1234' })).shift, false)
  }
  assert.equal((await c.get('/pos/sell')).error, 'shift')
  await c.post('/pos/shift', { float: 500 })
  assert.equal((await c.post('/pos/shift', { float: 500 })).error, 'shift-open')
  const it = (await c.get('/pos/sell')).items, shirt = it[0], cap = it[7]
  assert.equal((await c.post('/pos/sales', { lines: [{ id: cap.id, n: 3 }], method: 'cash', got: 450 })).error, 'stock')
  assert.equal((await c.post('/pos/sales', { lines: [{ id: shirt.id, n: 1 }], method: 'cash', got: 100 })).error, 'number')
  const s = await c.post('/pos/sales', { lines: [{ id: shirt.id, n: 2, price: 1 }], method: 'cash', got: 1000, customer: '01012345678' })
  assert.equal((await c.get('/pos/sales/' + s.id)).sale.total, 840)
  assert.equal((await z.get('/pos/sales/' + s.id)).s, 404)
  assert.equal((await z.get('/pos/items/' + shirt.id)).s, 404)
  await c.post('/pos/sales', { lines: [{ id: shirt.id, n: 1 }], method: 'split', got: 100 })
  await c.post('/pos/sales', { lines: [{ id: shirt.id, n: 1 }], method: 'card' })
  assert.equal((await c.get('/pos/items/' + shirt.id)).item.qty, 14)
  assert.equal((await c.post(`/pos/sales/${s.id}/return`, { lines: [{ id: shirt.id, n: 3 }], why: 'Defect' })).error, 'returned')
  assert.equal((await c.post(`/pos/sales/${s.id}/return`, { lines: [{ id: shirt.id, n: 1 }], why: 'Defect' })).back, 420)
  assert.equal((await c.get('/pos/items/' + shirt.id)).item.qty, 15)
  assert.equal((await c.get('/pos/till')).expected, 500 + 840 + 100 - 420)
  // the last two caps, asked for twice at the same moment
  const race = await Promise.all([1, 2].map(() => c.post('/pos/sales', { lines: [{ id: cap.id, n: 2 }], method: 'card' })))
  assert.deepEqual(race.map(x => x.s).sort(), [201, 409])
  const r = await c.get('/pos/reports')
  assert.equal(r.total, 840 + 420 + 420 + 300)
  assert.equal(r.days.at(-1).total, r.total)
  assert.equal((await c.post('/pos/close', { counted: 900 })).diff, -120)
  assert.equal((await c.post('/pos/close', { counted: 900, note: 'Paid the delivery' })).s, 200)
  assert.equal((await c.get('/pos/sell')).error, 'shift')
})
test.after(() => setTimeout(() => process.exit(), 50).unref())
