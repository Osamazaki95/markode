import { Hono } from 'hono'
import { Fail } from './lib.js'
import open from './routes/public.js'
import client from './routes/client.js'
import team from './routes/team.js'
import pos from './routes/pos.js'

export const app = new Hono().basePath('/api')

app.use(async (c, next) => {
  if (!['GET', 'HEAD'].includes(c.req.method)) {
    // Only our own pages may change anything.
    const from = c.req.header('origin'), host = c.req.header('x-forwarded-host') || c.req.header('host') || new URL(c.req.url).host
    if (from && new URL(from).host !== host) return c.json({ error: 'origin' }, 403)
    if (c.req.method !== 'DELETE' && !c.req.header('content-type')?.startsWith('application/json')) return c.json({ error: 'check' }, 415)
  }
  await next()
  if (!c.res.headers.has('cache-control')) c.res.headers.set('cache-control', 'no-store')
})
app.get('/health', c => c.json({ ok: true }))
app.route('/pos', pos)
app.route('/team', team)
app.route('/', open)
app.route('/', client)
app.notFound(c => c.json({ error: 'gone' }, 404))
app.onError((e, c) => {
  if (e instanceof Fail) return c.json({ error: e.code, ...e.extra }, e.status)
  if (e instanceof SyntaxError) return c.json({ error: 'check' }, 400)
  console.error(e)
  return c.json({ error: 'server' }, 500)
})
