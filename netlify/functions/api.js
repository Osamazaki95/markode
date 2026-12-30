import { getConnectionString } from '@netlify/database'
import { app } from '../../server/app.js'

process.env.ON_NETLIFY = '1'
if (!process.env.DATABASE_URL) {
  try {
    process.env.DATABASE_URL = getConnectionString()
  } catch (e) {
    console.error('Netlify Database is not ready:', e.message)
  }
}
export default req => app.fetch(req)
export const config = { path: '/api/*' }
