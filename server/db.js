import pg from 'pg'
import { SCHEMA } from './schema.js'

// Where the data lives:
//   DATABASE_URL     any Postgres (Neon, Supabase, your own)
//   NETLIFY_DB_URL   set by Netlify Database on its own
//   neither          a local folder, for development only
let ready

async function connect() {
  const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL
  if (url) {
    const local = /@(localhost|127\.0\.0\.1)/.test(url)
    const pool = new pg.Pool({
      connectionString: url,
      max: 4,
      idleTimeoutMillis: 10_000,
      ssl: local || /sslmode=disable/.test(url) ? false : undefined
    })
    pool.on('error', () => {})
    return {
      query: (sql, args) => pool.query(sql, args).then(r => r.rows),
      exec: sql => pool.query(sql),
      async tx(run) {
        const c = await pool.connect()
        try {
          await c.query('begin')
          const out = await run((sql, args) => c.query(sql, args).then(r => r.rows))
          await c.query('commit')
          return out
        } catch (e) {
          await c.query('rollback')
          throw e
        } finally {
          c.release()
        }
      }
    }
  }
  if (process.env.ON_NETLIFY || process.env.NODE_ENV === 'production')
    throw new Error('No database. Set DATABASE_URL, or turn on Netlify Database.')
  const name = '@electric-sql/pglite' // a variable, so it is never bundled for production
  const { PGlite } = await import(name)
  const lite = new PGlite(process.env.DATA_DIR === 'memory' ? undefined : process.env.DATA_DIR || './.data')
  return {
    query: (sql, args) => lite.query(sql, args).then(r => r.rows),
    exec: sql => lite.exec(sql),
    tx: run => lite.transaction(t => run((sql, args) => t.query(sql, args).then(r => r.rows)))
  }
}

export function db() {
  ready ??= connect()
    .then(async d => {
      const [{ there }] = await d.query("select to_regclass('public.refunds') is not null as there")
      if (!there) await d.exec(SCHEMA)
      return d
    })
    .catch(e => {
      ready = undefined
      throw e
    })
  return ready
}

export const q = async (sql, args = []) => (await db()).query(sql, args)
export const one = async (sql, args = []) => (await q(sql, args))[0]
export const tx = async run => (await db()).tx(run)
