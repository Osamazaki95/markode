import { randomBytes, randomInt, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { BlockList, isIP } from 'node:net'
import { promisify } from 'node:util'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { q, one } from './db.js'

const kdf = promisify(scrypt)

/** An error the browser can explain. `code` is looked up in public/api.js. */
export class Fail extends Error {
  constructor(status, code, extra) {
    super(code)
    this.status = status
    this.code = code
    this.extra = extra
  }
}
export const need = (ok, status, code, extra) => {
  if (!ok) throw new Fail(status, code, extra)
}

/* ---------- reading what people send ---------- */
const latin = s => String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
export const text = (v, max = 200, min = 0) => {
  const s = typeof v === 'string' || typeof v === 'number' ? String(v).trim() : ''
  need(s.length >= min, 400, 'check')
  return s.slice(0, max)
}
export const list = v => (Array.isArray(v) ? v : []).slice(0, 20).map(x => text(x, 80))
export const email = (v, optional) => {
  const s = text(v, 200).toLowerCase()
  if (!s && optional) return ''
  need(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s), 400, 'email')
  return s
}
export const phone = v => {
  const s = latin(text(v, 30)).replace(/[\s-]/g, '')
  need(/^(\+?20|0)1[0125]\d{8}$/.test(s), 400, 'phone')
  return '0' + s.replace(/^\+?20|^0/, '')
}
export const password = v => {
  const s = typeof v === 'string' ? v : ''
  need(s.length > 7 && s.length < 200 && /\d/.test(s) && /[A-Za-z\u0600-\u06FF]/.test(s), 400, 'pass')
  return s
}
export const whole = (v, min = 0, max = 100_000_000) => {
  const n = Number(latin(v))
  need(v !== '' && v != null && Number.isInteger(n) && n >= min && n <= max, 400, 'number')
  return n
}
export const date = v => {
  const s = text(v, 10)
  need(/^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)), 400, 'date')
  return s
}
export const id = c => whole(c.req.param('id'), 1, 2_000_000_000)

/* ---------- files ---------- */
export const MAX_FILE = 4 * 1024 * 1024 // functions accept about 6 MB, and base64 adds a third
export const file = f => {
  need(f && typeof f.data === 'string', 400, 'file')
  const data = Buffer.from(f.data, 'base64')
  need(data.length > 0, 400, 'file')
  need(data.length <= MAX_FILE, 413, 'big')
  return { name: text(f.name, 160).replace(/[\\/\r\n"]/g, '_') || 'file', type: text(f.type, 100) || 'application/octet-stream', data }
}
export const saveFile = async (run, f, o) =>
  (
    await run(
      'insert into files (client_id, project_id, request_id, by_team, name, type, size, data) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id',
      [o.client ?? null, o.project ?? null, o.request ?? null, !!o.team, f.name, f.type, f.data.length, f.data]
    )
  )[0].id
const SHOWN = /^(image\/(png|jpeg|gif|webp)|application\/pdf|video\/mp4)$/
export const sendFile = f =>
  new Response(f.data, {
    headers: {
      'content-type': SHOWN.test(f.type) ? f.type : 'application/octet-stream',
      'content-disposition': `${SHOWN.test(f.type) ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
      'cache-control': 'private, max-age=300'
    }
  })

/* ---------- passwords, sessions, one-time links ---------- */
export const token = () => randomBytes(24).toString('base64url')
export const hash = s => createHash('sha256').update(s).digest('hex')
export const sixDigits = () => String(randomInt(0, 1_000_000)).padStart(6, '0')
export async function lock(pass) {
  const salt = randomBytes(16)
  return salt.toString('hex') + ':' + (await kdf(pass, salt, 32)).toString('hex')
}
export async function fits(pass, saved) {
  const [salt, key] = (saved || '00:' + '0'.repeat(64)).split(':')
  const got = await kdf(String(pass ?? ''), Buffer.from(salt, 'hex'), 32)
  return timingSafeEqual(got, Buffer.from(key, 'hex')) && !!saved
}
const COOKIE = 'markode'
export const cookie = c => ({ httpOnly: true, sameSite: 'Lax', path: '/', secure: new URL(c.req.url).protocol === 'https:' || c.req.header('x-forwarded-proto') === 'https' })
export async function signIn(c, userId, days = 30) {
  const t = token()
  await q("insert into sessions (id, user_id, expires) values ($1, $2, now() + make_interval(days => $3))", [hash(t), userId, days])
  setCookie(c, COOKIE, t, { ...cookie(c), maxAge: days * 86400 })
}
export async function signOut(c) {
  const t = getCookie(c, COOKIE)
  if (t) await q('delete from sessions where id = $1', [hash(t)])
  deleteCookie(c, COOKIE, { path: '/' })
}
export async function whoami(c) {
  const t = getCookie(c, COOKIE)
  if (!t) return
  return one('select u.* from sessions s join users u on u.id = s.user_id where s.id = $1 and s.expires > now()', [hash(t)])
}
/** A private link the team can send on WhatsApp: opens the account and sets a password. */
export async function accessLink(userId, days = 7) {
  const t = token()
  await q("delete from links where user_id = $1 and kind = 'access'", [userId])
  await q("insert into links (id, kind, user_id, expires) values ($1, 'access', $2, now() + make_interval(days => $3))", [hash(t), userId, days])
  return t
}

/* ---------- who may do what ---------- */
const CAN = {
  owner: ['requests', 'clients', 'projects', 'messages', 'agenda', 'invoices', 'team', 'settings'],
  lead: ['requests', 'clients', 'projects', 'messages', 'agenda'],
  designer: ['projects'],
  developer: ['projects'],
  accounts: ['invoices', 'clients']
}
export const ROLES = Object.keys(CAN)
export const rights = role => CAN[role] || []
export const isTeam = role => role in CAN
export const may = area => async (c, next) => {
  need(rights(c.get('user')?.role).includes(area), 403, 'role')
  await next()
}

/* ---------- slowing down guessing and spam ---------- */
// Cloudflare's published addresses (cloudflare.com/ips), plus the block its Workers call out from.
const CF = new BlockList()
for (const x of '173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32'.split(' ')) {
  const [net, bits] = x.split('/')
  CF.addSubnet(net, +bits, net.includes(':') ? 'ipv6' : 'ipv4')
}
export const fromCloudflare = ip => isIP(ip) > 0 && CF.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4')

export async function limit(c, what, max, minutes) {
  // A forwarded address is only believed when we know a proxy wrote it.
  const direct = process.env.ON_NETLIFY && c.req.header('x-nf-client-connection-ip')
  const ip = (direct && fromCloudflare(direct) && c.req.header('x-client-ip')) || direct
    || (process.env.TRUST_PROXY && c.req.header('x-forwarded-for')?.split(',').at(-1).trim())
    || c.env?.incoming?.socket?.remoteAddress || 'local'
  const key = what + ':' + hash(ip).slice(0, 24)
  const { n } = await one('select count(*)::int as n from hits where key = $1 and at > now() - make_interval(mins => $2)', [key, minutes])
  need(n < max, 429, 'slow')
  await q('insert into hits (key) values ($1)', [key])
  if (Math.random() < 0.02) await q("delete from hits where at < now() - interval '1 day'")
}

/* ---------- telling people ---------- */
export const note = (userId, kind, ref, body = '', run = q) =>
  run('insert into notes (user_id, kind, ref, text) values ($1,$2,$3,$4)', [userId, kind, ref ?? null, String(body).slice(0, 200)])
export const canMail = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM)
export async function mail(to, subject, body) {
  if (!canMail() || !to) return false
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text: body })
    })
    return r.ok
  } catch {
    return false
  }
}
