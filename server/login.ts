import { randomInt, randomUUID } from 'node:crypto'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { username } from 'better-auth/plugins'
import { and, eq, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm'
import { MAKS_SANDI, MIN_SANDI } from '../bersama/aturan.ts'
import { ALAMAT } from './dasar.ts'
import { db } from './db.ts'
import { akun, anggota, pengaturan, pengguna, percobaan, sesi, verifikasi } from './tabel.ts'

const rahasia = process.env.RAHASIA ?? ''
if (rahasia.length < 32) throw new Error('RAHASIA di .env harus diisi, minimal 32 karakter.')

/* Halaman bawaan Better Auth sengaja tidak dibuka; semua lewat rute kita sendiri di api.ts. */
export const auth = betterAuth({
  appName: 'A-SIX',
  baseURL: ALAMAT,
  secret: rahasia,
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user: pengguna, session: sesi, account: akun, verification: verifikasi },
  }),
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: MIN_SANDI, maxPasswordLength: MAKS_SANDI },
  session: { expiresIn: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24 },
  plugins: [username()],
  telemetry: { enabled: false },
})

/* ---------- kata sandi awal ---------- */
/* tanpa huruf dan angka yang mirip: 0 o 1 i l */
const HURUF = 'abcdefghjkmnpqrstuvwxyz23456789'
export const UMUR_SANDI_AWAL_HARI = 7

const batasBaru = () => new Date(Date.now() + UMUR_SANDI_AWAL_HARI * 864e5)
const sandiAcak = () => {
  const k = Array.from({ length: 8 }, () => HURUF[randomInt(HURUF.length)]).join('')
  return `${k.slice(0, 4)}-${k.slice(4)}`
}

/** Kata sandi awal yang sama untuk semua anggota; null kalau belum ditentukan. */
export const sandiKelas = async () => (await db.select({ s: pengaturan.sandiAwal }).from(pengaturan))[0]?.s ?? null

/**
 * Menyimpan kata sandi awal kelas dan memasangnya ke semua anggota yang belum punya kata sandi sendiri.
 * Super admin tidak ikut, karena akunnya terlalu penting untuk memakai kata sandi yang diketahui sekelas.
 */
export async function pasangSandiKelas(sandi: string): Promise<number> {
  const password = await (await auth.$context).password.hash(sandi)
  return db.transaction(async (tx) => {
    await tx.insert(pengaturan).values({ id: 1, sandiAwal: sandi }).onConflictDoUpdate({ target: pengaturan.id, set: { sandiAwal: sandi } })
    const milik = and(eq(akun.userId, anggota.id), eq(akun.providerId, 'credential'))
    const sasaran = await tx
      .select({ id: anggota.id, akun: akun.id })
      .from(anggota)
      .leftJoin(akun, milik)
      .where(and(eq(anggota.aktif, true), ne(anggota.peran, 'super_admin'), or(isNull(akun.id), isNotNull(anggota.sandiAwalSampai))))
    if (!sasaran.length) return 0
    const id = sasaran.map((s) => s.id)
    const punya = sasaran.filter((s) => s.akun).map((s) => s.id)
    const belum = sasaran.filter((s) => !s.akun).map((s) => s.id)
    await tx.update(anggota).set({ sandiAwalSampai: batasBaru() }).where(inArray(anggota.id, id))
    if (punya.length) await tx.update(akun).set({ password, updatedAt: new Date() }).where(and(inArray(akun.userId, punya), eq(akun.providerId, 'credential')))
    if (belum.length) await tx.insert(akun).values(belum.map((u) => ({ id: randomUUID(), userId: u, accountId: u, providerId: 'credential', password })))
    await tx.delete(sesi).where(inArray(sesi.userId, id))
    return id.length
  })
}

/** Memasang kata sandi awal untuk satu orang (acak kalau tidak disebut). Pemiliknya wajib menggantinya saat pertama masuk. */
export async function buatSandiAwal(anggotaId: string, sandi = sandiAcak()): Promise<string> {
  /* ditandai dulu, supaya kata sandi awal tidak pernah berlaku tanpa kewajiban mengganti */
  await db
    .update(anggota)
    .set({ sandiAwalSampai: batasBaru() })
    .where(eq(anggota.id, anggotaId))
  await pasangSandi(anggotaId, sandi)
  return sandi
}

export async function sandiSama(penggunaId: string, password: string) {
  const ctx = await auth.$context
  const a = (await ctx.internalAdapter.findAccounts(penggunaId)).find((x) => x.providerId === 'credential')
  return !!a?.password && ctx.password.verify({ hash: a.password, password })
}
export async function pasangSandi(penggunaId: string, sandi: string) {
  const ctx = await auth.$context
  const password = await ctx.password.hash(sandi)
  const ada = (await ctx.internalAdapter.findAccounts(penggunaId)).some((a) => a.providerId === 'credential')
  if (ada) await ctx.internalAdapter.updatePassword(penggunaId, password)
  else await ctx.internalAdapter.createAccount({ userId: penggunaId, providerId: 'credential', accountId: penggunaId, password })
  await keluarkan(penggunaId)
}
/** Mengeluarkan satu akun dari semua perangkatnya. */
export const keluarkan = (penggunaId: string) => db.delete(sesi).where(eq(sesi.userId, penggunaId))

/* ---------- batas percobaan ---------- */
const MENIT = 15
/** Menambah hitungan dan memberi tahu apakah masih boleh mencoba. */
export async function bolehCoba(kunci: string, maks: number): Promise<boolean> {
  const lewat = sql`${percobaan.mulai} < now() - make_interval(mins => ${MENIT})`
  const [b] = await db
    .insert(percobaan)
    .values({ kunci, jumlah: 1 })
    .onConflictDoUpdate({
      target: percobaan.kunci,
      set: {
        jumlah: sql`case when ${lewat} then 1 else ${percobaan.jumlah} + 1 end`,
        mulai: sql`case when ${lewat} then now() else ${percobaan.mulai} end`,
      },
    })
    .returning({ jumlah: percobaan.jumlah })
  return b!.jumlah <= maks
}
export async function lupakanCoba(kunci: string[]) {
  await db.delete(percobaan).where(inArray(percobaan.kunci, kunci))
  await db.delete(percobaan).where(lt(percobaan.mulai, sql`now() - interval '1 day'`))
}
