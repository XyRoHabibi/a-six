/* Memasangkan file yang sudah diunggah ke tugas atau materi. */
import { and, eq, gt, inArray, isNull, lt, or, sql } from 'drizzle-orm'
import { diBlob, hapusBerkas } from './berkas.ts'
import { galat, type Saya } from './dasar.ts'
import { db } from './db.ts'
import { berkas } from './tabel.ts'

/*
 * Isi file ada di luar database, jadi keduanya tidak bisa dihapus bersamaan. Catatannya ditandai dulu, lalu isinya dihapus,
 * baru catatannya dibuang. Kalau penyimpanannya sedang bermasalah, yang bertanda dicoba lagi oleh bersihkanSisa.
 */
const TANDA = new Date(0)
export const tandaiBuang = { tugasId: null, materiId: null, dibuat: TANDA }
const lepas = and(isNull(berkas.tugasId), isNull(berkas.materiId))
/** File yang belum menempel ke tugas atau materi mana pun, dan tidak sedang dibuang. */
export const belumDipakai = and(lepas, gt(berkas.dibuat, TANDA))
/** Untuk file yang sudah ditandai. */
export async function buang(file: { id: string }[]) {
  const id = file.map((f) => f.id)
  if (id.length && (await hapusBerkas(id))) await db.delete(berkas).where(inArray(berkas.id, id))
}
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
type Induk = { tugasId: string } | { materiId: string }

/** Mengembalikan file yang dilepas, untuk dibuang setelah transaksinya berhasil. */
export async function pasangLampiran(tx: Tx, induk: Induk, baru: string[], saya: Saya): Promise<{ id: string }[]> {
  const milik = 'tugasId' in induk ? eq(berkas.tugasId, induk.tugasId) : eq(berkas.materiId, induk.materiId)
  const lama = (await tx.select({ id: berkas.id }).from(berkas).where(milik)).map((b) => b.id)
  const tambah = [...new Set(baru)].filter((id) => !lama.includes(id))
  if (tambah.length) {
    const kena = await tx.update(berkas).set(induk).where(and(inArray(berkas.id, tambah), belumDipakai, eq(berkas.pengunggahId, saya.id))).returning({ id: berkas.id })
    if (kena.length !== tambah.length) throw galat(400, 'Ada file yang hilang. Pilih lagi filenya.')
  }
  const dibuang = lama.filter((id) => !baru.includes(id))
  return dibuang.length ? tx.update(berkas).set(tandaiBuang).where(inArray(berkas.id, dibuang)).returning({ id: berkas.id }) : []
}
/** File yang tidak jadi dipakai: dihapus orangnya, atau lembarnya ditutup sebelum disimpan. */
export async function buangSendiri(id: string, saya: Saya) {
  const file = await db.update(berkas).set(tandaiBuang).where(and(eq(berkas.id, id), belumDipakai, eq(berkas.pengunggahId, saya.id))).returning({ id: berkas.id })
  /* tautan kirimnya bisa saja masih berjalan, jadi catatannya ditinggal supaya bersihkanSisa menghapusnya sekali lagi */
  if (!diBlob) await buang(file)
  else if (file.length) await hapusBerkas(file.map((f) => f.id))
}
/** Yang belum sempat terhapus: aplikasinya ditutup paksa, internetnya putus, atau penyimpanannya bermasalah. */
export async function bersihkanSisa() {
  await buang(await db.update(berkas).set(tandaiBuang).where(and(lepas, or(eq(berkas.dibuat, TANDA), lt(berkas.dibuat, sql`now() - interval '6 hours'`)))).returning({ id: berkas.id }))
}
