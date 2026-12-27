import { fileURLToPath } from 'node:url'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as tabel from './tabel.ts'

export type Db = PgDatabase<PgQueryResultHKT, typeof tabel>
const migrationsFolder = fileURLToPath(new URL('./migrasi', import.meta.url))

async function buka(): Promise<{ db: Db; migrasi: () => Promise<void>; tutup: () => Promise<void> }> {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL belum diisi. Salin .env.contoh menjadi .env.')
  if (url === 'memori') {
    /* hanya untuk pengujian otomatis */
    const { PGlite } = await import('@electric-sql/pglite')
    const { drizzle } = await import('drizzle-orm/pglite')
    const { migrate } = await import('drizzle-orm/pglite/migrator')
    const klien = new PGlite()
    const db = drizzle(klien, { schema: tabel })
    return { db, migrasi: () => migrate(db, { migrationsFolder }), tutup: () => klien.close() }
  }
  const { Pool } = await import('pg')
  const { drizzle } = await import('drizzle-orm/node-postgres')
  const { migrate } = await import('drizzle-orm/node-postgres/migrator')
  const klien = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 10_000, idleTimeoutMillis: process.env.VERCEL ? 5_000 : 10_000 })
  /* di Vercel server ditidurkan di antara permintaan; koneksinya ditutup dulu supaya tidak menggantung */
  if (process.env.VERCEL) (await import('@vercel/functions')).attachDatabasePool(klien)
  /* koneksi menganggur yang diputus server tidak boleh mematikan aplikasi */
  klien.on('error', (e) => console.error('Koneksi database terputus:', e.message))
  const db = drizzle(klien, { schema: tabel })
  return { db, migrasi: () => migrate(db, { migrationsFolder }), tutup: () => klien.end() }
}

export const { db, migrasi, tutup } = await buka()
