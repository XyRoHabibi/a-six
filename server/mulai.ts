/* Server pengembangan di laptop. Vite meneruskan /api ke sini. */
import { serve } from '@hono/node-server'
import { api } from './api.ts'
import { migrasi } from './db.ts'
import { pengingatKini } from './pengingat.ts'

await migrasi()
const port = Number(process.env.PORT ?? 8788)
serve({ fetch: api.fetch, port, hostname: '127.0.0.1' }, () => console.log(`Server siap di port ${port}`))
/* di laptop tidak ada penjadwal, jadi dicek sendiri tiap menit */
setInterval(() => void pengingatKini().catch((e) => console.error('Pengingat gagal:', e)), 60_000)
