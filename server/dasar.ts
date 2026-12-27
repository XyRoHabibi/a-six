/* Bagian kecil yang dipakai semua rute. */
import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { validator } from 'hono/validator'
import type { z } from 'zod'
import { pengurus, type Peran } from '../bersama/aturan.ts'

export const galat = (status: 400 | 401 | 403 | 404 | 409 | 413 | 429, pesan: string) => new HTTPException(status, { message: pesan })

/** Alamat aplikasinya; di Vercel dibaca sendiri kalau tidak diisi. */
export const ALAMAT = process.env.ALAMAT || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined)

export const HILANG = 'Datanya sudah tidak ada. Mungkin baru saja dihapus.'
/** Nama batasan data unik yang dilanggar di Postgres, atau null. */
export const kembar = (e: unknown): string | null => {
  for (let x = e as { code?: string; constraint?: string; cause?: unknown } | undefined; x; x = x.cause as typeof x)
    if (x.code === '23505') return x.constraint ?? 'unik'
  return null
}

/** Memeriksa isian dengan aturan bersama, lalu menjawab pesan pertama yang salah. */
export const isian = <S extends z.ZodType>(skema: S) =>
  validator('json', (v): z.output<S> => {
    const h = skema.safeParse(v)
    if (!h.success) throw galat(400, h.error.issues[0]?.message ?? 'Isiannya belum benar.')
    return h.data
  })

export type Saya = { id: string; sesiId: string; peran: Peran; sandiAwal: boolean; sampai: Date | null; /** punya NIM; akun pengelola bukan anggota kelas */ anggotaKelas: boolean }
export type Env = { Variables: { saya: Saya } }

export const wajibSuper = createMiddleware<Env>(async (c, next) => {
  if (c.get('saya').peran !== 'super_admin') throw galat(403, 'Hanya super admin yang bisa melakukan ini.')
  await next()
})
export const wajibPengurus = createMiddleware<Env>(async (c, next) => {
  if (!pengurus(c.get('saya').peran)) throw galat(403, 'Hanya ketua tingkat dan admin yang bisa melakukan ini.')
  await next()
})
