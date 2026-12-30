// Runs before every deploy.
import { mkdirSync, writeFileSync } from 'node:fs'
import { SCHEMA } from '../server/schema.js'

// Netlify Database applies this file before it publishes.
mkdirSync('netlify/database/migrations', { recursive: true })
writeFileSync('netlify/database/migrations/0001_init.sql', SCHEMA.trimStart())

console.log('Build done.')
