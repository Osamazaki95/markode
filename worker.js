// Networks in Egypt cannot reach Netlify, so visitors come in through Cloudflare.
// Cloudflare serves the pages itself. Only /api/* is passed on to the backend.
export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)

    const from = req.headers.get('origin')
    if (from && from !== url.origin) return Response.json({ error: 'origin' }, { status: 403 })

    const headers = new Headers(req.headers)
    headers.delete('host')
    headers.delete('x-forwarded-host')
    if (from) headers.set('origin', new URL(env.BACKEND).origin)
    // Who is really asking, for the limits on guessing and spam. Overwrites anything the visitor sent.
    headers.set('x-client-ip', req.headers.get('cf-connecting-ip') || '')
    try {
      return await fetch(new URL(url.pathname + url.search, env.BACKEND), { method: req.method, headers, body: req.body, redirect: 'manual' })
    } catch {
      return Response.json({ error: 'server' }, { status: 502 })
    }
  }
}
