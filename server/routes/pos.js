// The cashier system. Every visitor gets a private trial shop, tied to a cookie in their browser.
import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { q, one, tx } from '../db.js'
import { need, text, whole, phone, id, token, hash, cookie, limit } from '../lib.js'

export const SAMPLE = [['Cotton shirt', 'قميص قطن', 420, 18, '62210014'], ['Linen trousers', 'بنطلون كتان', 560, 9, '62210021'], ['Leather belt', 'حزام جلد', 240, 31, '62210038'], ['Wool scarf', 'كوفية صوف', 180, 3, '62210045'], ['Canvas bag', 'شنطة قماش', 310, 12, '62210052'], ['Socks, 3 pairs', 'شراب، 3 أزواج', 95, 46, '62210069'], ['Denim jacket', 'جاكيت جينز', 890, 5, '62210076'], ['Cap', 'كاب', 150, 2, '62210083'], ['Polo shirt', 'تيشيرت بولو', 350, 22, '62210090'], ['Knit sweater', 'بلوفر تريكو', 640, 0, '62210106'], ['Shoes', 'حذاء', 980, 7, '62210113'], ['Sunglasses', 'نضارة شمس', 270, 14, '62210120']]
const r = new Hono()
const DAYS = 30
const opened = s => hash(s.id + ':' + s.pin)
const shopOf = async c => {
  const k = getCookie(c, 'shop')
  return k && one('select * from shops where id = $1', [hash(k)])
}
r.post('/start', async c => {
  let s = await shopOf(c)
  if (!s) {
    await limit(c, 'shop', 10, 60)
    const k = token()
    s = await tx(async run => {
      await run('delete from shops where created < now() - make_interval(days => $1)', [DAYS])
      const [s] = await run('insert into shops (id) values ($1) returning *', [hash(k)])
      for (const x of SAMPLE) await run('insert into items (shop_id, en, ar, price, qty, code) values ($1,$2,$3,$4,$5,$6)', [s.id, ...x])
      return s
    })
    setCookie(c, 'shop', k, { ...cookie(c), maxAge: DAYS * 86400 })
  }
  return c.json({ demo: s.pin === '1234' })
})
r.post('/pin', async c => {
  const s = await shopOf(c)
  need(s, 401, 'pin')
  await limit(c, 'pin', 20, 15)
  need(text((await c.req.json()).pin, 8) === s.pin, 403, 'pin-wrong')
  setCookie(c, 'till', opened(s), cookie(c))
  return c.json({ shift: !!(await one('select 1 from shifts where shop_id = $1 and closed is null', [s.id])) })
})
r.use(async (c, next) => {
  const s = await shopOf(c)
  need(s && getCookie(c, 'till') === opened(s), 401, 'pin')
  c.set('shop', s)
  await next()
})
const sid = c => c.get('shop').id
const ITEMS = 'select id, en, ar, price, qty, code, low from items where shop_id = $1 and not gone order by id'
const shift = (c, run = q) => run('select * from shifts where shop_id = $1 and closed is null order by id desc limit 1', [sid(c)]).then(l => l[0])

r.post('/leave', c => (deleteCookie(c, 'till', { path: '/' }), c.json({ ok: true })))
r.post('/shift', async c => {
  const f = whole((await c.req.json()).float, 0)
  need(!(await shift(c)), 409, 'shift-open')
  await q('insert into shifts (shop_id, float) values ($1,$2)', [sid(c), f])
  return c.json({ ok: true }, 201)
})
r.get('/sell', async c => {
  const s = await shift(c)
  need(s, 409, 'shift')
  return c.json({ items: await q(ITEMS, [sid(c)]), held: (await one('select count(*)::int as n from held where shop_id = $1', [sid(c)])).n })
})

/* ---------- lines are checked and priced here, never in the browser ---------- */
const price = async (run, shop, lines) => {
  need(Array.isArray(lines) && lines.length && lines.length <= 100, 400, 'cart')
  const want = new Map()
  for (const l of lines) want.set(whole(l.id, 1), (want.get(Number(l.id)) || 0) + whole(l.n, 1, 9999))
  const out = []
  for (const [i, n] of want) {
    const [x] = await run('select * from items where id = $1 and shop_id = $2 and not gone', [i, shop])
    need(x, 409, 'cart')
    need(x.qty >= n, 409, 'stock', { en: x.en, ar: x.ar, left: x.qty })
    out.push({ id: x.id, en: x.en, ar: x.ar, price: x.price, n })
  }
  return out
}
r.post('/sales', async c => {
  const b = await c.req.json(), how = text(b.method, 10)
  need(['cash', 'card', 'wallet', 'split'].includes(how), 400, 'check')
  const who = b.customer ? phone(b.customer) : ''
  const sale = await tx(async run => {
    const [shop] = await run('select * from shops where id = $1 for update', [sid(c)])
    const s = await shift(c, run)
    need(s, 409, 'shift')
    const lines = await price(run, shop.id, b.lines), total = lines.reduce((a, l) => a + l.price * l.n, 0)
    // cash part: all of it, none of it, or what a split payment says
    const got = how === 'card' || how === 'wallet' ? 0 : whole(b.got, how === 'cash' ? total : 1, how === 'split' ? total - 1 : 100_000_000)
    for (const l of lines) await run('update items set qty = qty - $2 where id = $1', [l.id, l.n])
    await run('update shops set next_no = next_no + 1 where id = $1', [shop.id])
    const [x] = await run('insert into sales (shop_id, shift_id, no, lines, total, method, got, customer) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id', [shop.id, s.id, shop.next_no, JSON.stringify(lines), total, how, got, who])
    return x
  })
  return c.json(sale, 201)
})
r.get('/sales', async c => c.json({ sales: await q("select id, no, total, refunded, method, created from sales where shop_id = $1 and created > now() - interval '7 days' order by id desc limit 200", [sid(c)]) }))
r.get('/sales/:id', async c => {
  const s = await one('select * from sales where id = $1 and shop_id = $2', [id(c), sid(c)])
  need(s, 404, 'gone')
  return c.json({ sale: { ...s, shop_id: undefined } })
})
r.get('/find/:id', async c => {
  const s = await one('select id from sales where no = $1 and shop_id = $2', [id(c), sid(c)])
  need(s, 404, 'receipt')
  return c.json(s)
})
r.post('/sales/:id/return', async c => {
  const b = await c.req.json(), n = id(c), why = text(b.why, 80, 1)
  const back = await tx(async run => {
    const [s] = await run('select * from sales where id = $1 and shop_id = $2 for update', [n, sid(c)])
    need(s, 404, 'gone')
    const sh = await shift(c, run)
    need(sh, 409, 'shift')
    let sum = 0
    for (const l of (Array.isArray(b.lines) ? b.lines : []).slice(0, 100)) {
      const x = s.lines.find(k => k.id === Number(l.id)), k = whole(l.n, 1, 9999)
      need(x && x.n - (x.back || 0) >= k, 409, 'returned')
      x.back = (x.back || 0) + k
      x.why = why
      sum += x.price * k
      await run('update items set qty = qty + $2 where id = $1 and shop_id = $3', [x.id, k, sid(c)])
    }
    need(sum, 400, 'pick')
    await run('update sales set lines = $2, refunded = refunded + $3 where id = $1', [s.id, JSON.stringify(s.lines), sum])
    await run('insert into refunds (shop_id, shift_id, sale_id, amount) values ($1,$2,$3,$4)', [sid(c), sh.id, s.id, sum])
    return sum
  })
  return c.json({ back }, 201)
})

r.get('/held', async c => c.json({ held: await q('select * from held where shop_id = $1 order by id desc', [sid(c)]), items: await q(ITEMS, [sid(c)]) }))
r.post('/held', async c => {
  const b = await c.req.json()
  const lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, 100).map(l => ({ id: whole(l.id, 1), n: whole(l.n, 1, 9999) }))
  need(lines.length, 400, 'cart')
  await q('insert into held (shop_id, lines) values ($1,$2)', [sid(c), JSON.stringify(lines)])
  return c.json({ ok: true }, 201)
})
r.delete('/held/:id', async c => (await q('delete from held where id = $1 and shop_id = $2', [id(c), sid(c)]), c.json({ ok: true })))

/* ---------- stock ---------- */
r.get('/items', async c => c.json({ items: await q(ITEMS, [sid(c)]) }))
r.get('/items/:id', async c => {
  const x = await one('select * from items where id = $1 and shop_id = $2 and not gone', [id(c), sid(c)])
  need(x, 404, 'gone')
  return c.json({ item: { ...x, shop_id: undefined } })
})
const shape = async (c, skip) => {
  const b = await c.req.json(), code = text(b.code, 60)
  if (code) need(!(await one('select 1 from items where shop_id = $1 and code = $2 and not gone and id <> $3', [sid(c), code, skip || 0])), 409, 'code-taken')
  return [text(b.name, 120, 1), whole(b.price, 1), whole(b.qty, 0, 1_000_000), code, whole(b.low, 0, 1_000_000)]
}
r.post('/items', async c => {
  const { n } = await one('select count(*)::int as n from items where shop_id = $1', [sid(c)])
  need(n < 1000, 409, 'full')
  return c.json(await one('insert into items (shop_id, en, ar, price, qty, code, low) values ($1,$2,$2,$3,$4,$5,$6) returning id', [sid(c), ...(await shape(c))]), 201)
})
r.put('/items/:id', async c => {
  const n = id(c), old = await one('select en, ar from items where id = $1 and shop_id = $2 and not gone', [n, sid(c)])
  need(old, 404, 'gone')
  const [name, ...v] = await shape(c, n), same = name === old.en || name === old.ar
  await q('update items set en = $2, ar = $3, price = $4, qty = $5, code = $6, low = $7 where id = $1', [n, same ? old.en : name, same ? old.ar : name, ...v])
  return c.json({ ok: true })
})
r.delete('/items/:id', async c => (await q('update items set gone = true where id = $1 and shop_id = $2', [id(c), sid(c)]), c.json({ ok: true })))
r.post('/count', async c => {
  const l = (await c.req.json()).count, diff = []
  need(Array.isArray(l) && l.length <= 1000, 400, 'check')
  await tx(async run => {
    for (const x of l) {
      const n = whole(x.n, 0, 1_000_000), [i] = await run('select en, ar, qty from items where id = $1 and shop_id = $2 and not gone for update', [whole(x.id, 1), sid(c)])
      if (i && i.qty !== n) {
        diff.push({ en: i.en, ar: i.ar, by: n - i.qty })
        await run('update items set qty = $2 where id = $1', [x.id, n])
      }
    }
  })
  return c.json({ diff })
})

/* ---------- reports and closing ---------- */
r.get('/reports', async c => {
  const days = await q("select to_char(d, 'YYYY-MM-DD') as day, coalesce((select sum(total)::int from sales where shop_id = $1 and (created at time zone 'Africa/Cairo')::date = d::date), 0) as total from generate_series((now() at time zone 'Africa/Cairo')::date - 6, (now() at time zone 'Africa/Cairo')::date, interval '1 day') d order by d", [sid(c)])
  const sales = await q("select lines, total, refunded from sales where shop_id = $1 and created > now() - interval '7 days'", [sid(c)])
  const best = {}
  for (const s of sales) for (const l of s.lines) (best[l.id] ||= { en: l.en, ar: l.ar, n: 0 }).n += l.n - (l.back || 0)
  return c.json({ days, count: sales.length, total: sales.reduce((a, s) => a + s.total, 0), back: sales.reduce((a, s) => a + s.refunded, 0), best: Object.values(best).filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 5) })
})
r.get('/customers', async c => c.json({ customers: await q("select customer as phone, count(*)::int as visits, sum(total - refunded)::int as spent from sales where shop_id = $1 and customer <> '' group by customer order by visits desc", [sid(c)]) }))
const till = async (c, run = q) => {
  const s = await shift(c, run)
  need(s, 409, 'shift')
  const [x] = await run("select coalesce(sum(case method when 'cash' then total when 'split' then got else 0 end), 0)::int as cash, count(*)::int as sales, coalesce(sum(total), 0)::int as total from sales where shift_id = $1", [s.id])
  const [b] = await run('select coalesce(sum(amount), 0)::int as back from refunds where shift_id = $1', [s.id])
  return { id: s.id, opened: s.opened, float: s.float, ...x, ...b, expected: s.float + x.cash - b.back }
}
r.get('/till', async c => c.json(await till(c)))
r.post('/close', async c => {
  const b = await c.req.json(), counted = whole(b.counted, 0)
  const x = await till(c), diff = counted - x.expected
  const why = text(b.note, 1000)
  need(!diff || why.length >= 10, 409, 'drawer', { diff })
  await q('update shifts set counted = $2, note = $3, closed = now() where id = $1', [x.id, counted, why])
  return c.json({ diff, total: x.total, sales: x.sales })
})
export default r
