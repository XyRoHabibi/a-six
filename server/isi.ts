/* Mengisi akun dari data/anggota.csv. Aman dijalankan berulang: yang sudah ada tidak diubah. */
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { and, eq } from 'drizzle-orm'
import type { Peran } from '../bersama/aturan.ts'
import { db, migrasi, tutup } from './db.ts'
import { buatSandiAwal } from './login.ts'
import { akun, anggota, pengguna } from './tabel.ts'

const baca = async (nama: string) =>
  (await readFile(new URL(`../../data/${nama}`, import.meta.url), 'utf8'))
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((b) => b.split(',').map((x) => x.trim()))
const judul = (n: string) => n.toLowerCase().replace(/(^|[\s.])\p{L}/gu, (h) => h.toUpperCase())

await migrasi()
const kelas = await baca('anggota.csv')
const tambahan = new Map((await baca('panggilan.csv')).map(([no, panggilan, peran]) => [no, { panggilan, peran }]))

async function tambah(username: string, email: string, nama: string, panggilan: string, peran: Peran) {
  const [ada] = await db.select({ id: pengguna.id }).from(pengguna).where(eq(pengguna.username, username))
  if (ada) return 0
  const id = randomUUID()
  await db.transaction(async (tx) => {
    await tx.insert(pengguna).values({ id, name: nama, email, username })
    await tx.insert(anggota).values({ id, panggilan, peran })
  })
  return 1
}

let baru = 0
for (const [no, nim, nama] of kelas) {
  if (!nim || !nama) continue
  const t = tambahan.get(no)
  const n = judul(nama)
  baru += await tambah(nim, `${nim}@student.umi.ac.id`, n, t?.panggilan || n.split(' ')[0]!, (t?.peran || 'anggota') as Peran)
}
baru += await tambah('superadmin', 'superadmin@a-six.invalid', 'Super admin', 'Super admin', 'super_admin')
console.log(`${baru} akun baru ditambahkan.`)

const [s] = await db
  .select({ id: pengguna.id, akun: akun.id })
  .from(pengguna)
  .leftJoin(akun, and(eq(akun.userId, pengguna.id), eq(akun.providerId, 'credential')))
  .where(eq(pengguna.username, 'superadmin'))
/* npm run db:isi -- --sandi-baru : kalau super admin lupa kata sandinya */
if (s && (!s.akun || process.argv.includes('--sandi-baru')))
  console.log(`\nMasuk sebagai super admin:\n  NIM             : superadmin\n  Kata sandi awal : ${await buatSandiAwal(s.id)}\n`)
await tutup()
