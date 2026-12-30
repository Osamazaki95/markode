// One plain Node server: the API and the site together. Works on any host that runs Node.
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { app } from './server/app.js'
import { HEADERS } from './server/headers.js'

const all = new Hono()
all.route('/', app)
all.use(async (c, next) => {
  await next()
  for (const [k, v] of Object.entries(HEADERS)) c.res.headers.set(k, v)
})
all.use('/*', serveStatic({ root: './public' }))
const port = Number(process.env.PORT) || 3000
export const server = serve({ fetch: all.fetch, port }, i => console.log(`Markode is running on http://localhost:${i.port}`))
