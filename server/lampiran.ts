/* Memasangkan file yang sudah diunggah ke tugas atau materi. */
import { and, eq, inArray, isNull, lt, sql } from 'drizzle-orm'
import { hapusBerkas } from './berkas.ts'
import { galat, type Saya } from './dasar.ts'
import { db } from './db.ts'
import { berkas } from './tabel.ts'

/** File yang belum menempel ke tugas atau materi mana pun. */
export const belumDipakai = and(isNull(berkas.tugasId), isNull(berkas.materiId))
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
type Induk = { tugasId: string } | { materiId: string }

/** Mengembalikan file yang dilepas, untuk dihapus isinya setelah transaksinya berhasil. */
export async function pasangLampiran(tx: Tx, induk: Induk, baru: string[], saya: Saya): Promise<string[]> {
  const milik = 'tugasId' in induk ? eq(berkas.tugasId, induk.tugasId) : eq(berkas.materiId, induk.materiId)
  const lama = (await tx.select({ id: berkas.id }).from(berkas).where(milik)).map((b) => b.id)
  const tambah = [...new Set(baru)].filter((id) => !lama.includes(id))
  if (tambah.length) {
    const kena = await tx.update(berkas).set(induk).where(and(inArray(berkas.id, tambah), belumDipakai, eq(berkas.pengunggahId, saya.id))).returning({ id: berkas.id })
    if (kena.length !== tambah.length) throw galat(400, 'Ada file yang hilang. Pilih lagi filenya.')
  }
  const lepas = lama.filter((id) => !baru.includes(id))
  if (lepas.length) await tx.delete(berkas).where(inArray(berkas.id, lepas))
  return lepas
}
/** File yang diunggah tapi tugas atau materinya tidak jadi disimpan. */
export async function bersihkanSisa() {
  const sisa = await db.delete(berkas).where(and(belumDipakai, lt(berkas.dibuat, sql`now() - interval '1 day'`))).returning({ id: berkas.id })
  await hapusBerkas(sisa.map((b) => b.id))
}
