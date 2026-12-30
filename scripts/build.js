// Runs before every deploy.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { SCHEMA } from '../server/schema.js'

// 1. Netlify Database applies this file before it publishes.
mkdirSync('netlify/database/migrations', { recursive: true })
writeFileSync('netlify/database/migrations/0001_init.sql', SCHEMA.trimStart())

// 2. Facebook and WhatsApp need the full address of the preview picture. Netlify gives us the site's URL.
const site = process.env.SITE_URL || process.env.URL
if (site) {
  const f = 'public/index.html', html = readFileSync(f, 'utf8')
  writeFileSync(f, html.replace(/content="[^"]*\/img\/share\.jpg"/, `content="${new URL('/img/share.jpg', site)}"`))
}
console.log('Build done.')
