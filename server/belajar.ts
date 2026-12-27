/* Lab, absen, materi, dan kelompok. Semua rute di sini sudah melewati pemeriksaan masuk di api.ts. */
import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, or } from 'drizzle-orm'
import {
  adaMatkul, isianAbsen, isianAturanAbsen, isianDibaca, isianKelompok, isianMateri, isianModul, isianTanda, kodeSemester, MATKUL, pengurus, punyaLab, type Matkul,
} from '../bersama/aturan.ts'
import { dariWita, wita } from '../bersama/waktu.ts'
import { hapusBerkas } from './berkas.ts'
import { galat, HILANG, isian, kembar, wajibPengurus, type Env } from './dasar.ts'
import { db } from './db.ts'
import { kabari } from './notifikasi.ts'
import { pasangLampiran } from './lampiran.ts'
import { semesterKini } from './semester.ts'
import { absen, anggota, aturanAbsen, berkas, kelompok, materi, modul, modulTanda, pengguna } from './tabel.ts'

const penulis = { nama: anggota.panggilan, peran: anggota.peran }
/** Kelompok hanya berisi anggota kelas yang aktif, bukan akun pengelola. */
async function pastikanSekelas(id: string[]) {
  const ada = await db
    .select({ id: anggota.id, nim: pengguna.username })
    .from(anggota)
    .innerJoin(pengguna, eq(pengguna.id, anggota.id))
    .where(and(eq(anggota.aktif, true), inArray(anggota.id, id)))
  if (ada.filter((a) => /^\d+$/.test(a.nim ?? '')).length !== id.length) throw galat(400, 'Ada orang yang sudah tidak di kelas ini. Muat ulang, lalu bagi lagi.')
}

export const belajar = new Hono<Env>()
  /* ---------- lab ---------- */
  .get('/lab', async (c) => {
    const [semua, tanda] = await Promise.all([
      db.select().from(modul).where(inArray(modul.matkul, kodeSemester(await semesterKini()))).orderBy(asc(modul.matkul), desc(modul.nomor)),
      db.select().from(modulTanda).where(eq(modulTanda.anggotaId, c.get('saya').id)),
    ])
    return c.json(semua.map((m) => ({ ...m, tanda: Array.from({ length: m.jumlah }, (_, i) => tanda.find((t) => t.modulId === m.id && t.kasus === i + 1)?.status ?? 0) })))
  })
  .put('/lab/:id', wajibPengurus, isian(isianModul), async (c) => {
    const { tanggal, jam, ...isi } = c.req.valid('json')
    const id = c.req.param('id')
    if (!punyaLab(isi.matkul) || MATKUL[isi.matkul].semester !== (await semesterKini())) throw galat(400, 'Mata kuliah ini tidak punya lab di semester ini.')
    const nilai = { ...isi, batasVideo: tanggal ? dariWita(tanggal, jam) : null }
    try {
      if (id === 'baru') {
        await db.insert(modul).values({ id: randomUUID(), ...nilai })
        await kabari('lain', { judul: `Modul ${isi.nomor} ${MATKUL[isi.matkul].pendek}`, isi: `${isi.judul}, ${isi.jumlah} studi kasus`, ke: '/lab', matkul: isi.matkul }, { kecuali: c.get('saya').id })
      }
      else if (!(await db.update(modul).set(nilai).where(eq(modul.id, id)).returning({ id: modul.id })).length) throw galat(404, HILANG)
    } catch (e) {
      if (kembar(e)) throw galat(409, `Modul ${isi.nomor} ${MATKUL[isi.matkul].pendek} sudah ada.`)
      throw e
    }
    return c.json({ ok: true })
  })
  .delete('/lab/:id', wajibPengurus, async (c) => {
    await db.delete(modul).where(eq(modul.id, c.req.param('id')))
    return c.json({ ok: true })
  })
  .put('/lab/:id/:kasus', isian(isianTanda), async (c) => {
    const [m] = await db.select({ id: modul.id, jumlah: modul.jumlah }).from(modul).where(eq(modul.id, c.req.param('id')))
    const kasus = Number(c.req.param('kasus'))
    if (!m || !Number.isInteger(kasus) || kasus < 1 || kasus > m.jumlah) throw galat(404, HILANG)
    const kunci = { modulId: m.id, anggotaId: c.get('saya').id, kasus }
    const { status } = c.req.valid('json')
    if (status) await db.insert(modulTanda).values({ ...kunci, status }).onConflictDoUpdate({ target: [modulTanda.modulId, modulTanda.anggotaId, modulTanda.kasus], set: { status } })
    else await db.delete(modulTanda).where(and(eq(modulTanda.modulId, m.id), eq(modulTanda.anggotaId, kunci.anggotaId), eq(modulTanda.kasus, kasus)))
    return c.json({ ok: true })
  })

  /* ---------- absen ---------- */
  .get('/absen', async (c) => {
    const { id } = c.get('saya')
    const [catatan, aturan] = await Promise.all([
      db.select({ id: absen.id, matkul: absen.matkul, tanggal: absen.tanggal, alasan: absen.alasan, keterangan: absen.keterangan }).from(absen).where(eq(absen.anggotaId, id)).orderBy(desc(absen.tanggal)),
      db.select().from(aturanAbsen).where(or(isNull(aturanAbsen.anggotaId), eq(aturanAbsen.anggotaId, id))),
    ])
    const rapi = (a: (typeof aturan)[number]) => ({ jatah: a.jatah, dihitung: a.dihitung, catatan: a.catatan })
    const ambil = (sendiri: boolean) => Object.fromEntries(aturan.filter((a) => (a.anggotaId !== null) === sendiri).map((a) => [a.matkul, rapi(a)])) as Partial<Record<Matkul, ReturnType<typeof rapi>>>
    return c.json({ catatan, sekelas: ambil(false), sendiri: ambil(true) })
  })
  .put('/absen/aturan/:matkul', isian(isianAturanAbsen), async (c) => {
    const saya = c.get('saya')
    const matkul = c.req.param('matkul')
    if (!adaMatkul(matkul)) throw galat(404, HILANG)
    const { sekelas, ...isi } = c.req.valid('json')
    if (sekelas && !pengurus(saya.peran)) throw galat(403, 'Aturan sekelas hanya bisa diubah ketua tingkat dan admin.')
    await db
      .insert(aturanAbsen)
      .values({ id: randomUUID(), matkul, anggotaId: sekelas ? null : saya.id, ...isi })
      .onConflictDoUpdate({ target: [aturanAbsen.matkul, aturanAbsen.anggotaId], set: isi })
    return c.json({ ok: true })
  })
  /** Kembali memakai aturan sekelas. */
  .delete('/absen/aturan/:matkul', async (c) => {
    const matkul = c.req.param('matkul')
    if (!adaMatkul(matkul)) throw galat(404, HILANG)
    await db.delete(aturanAbsen).where(and(eq(aturanAbsen.matkul, matkul), eq(aturanAbsen.anggotaId, c.get('saya').id)))
    return c.json({ ok: true })
  })
  .put('/absen/:id', isian(isianAbsen), async (c) => {
    const saya = c.get('saya')
    const isi = c.req.valid('json')
    const id = c.req.param('id')
    if (isi.tanggal > wita().tanggal) throw galat(400, 'Tanggalnya belum lewat. Catat setelah kuliahnya selesai.')
    try {
      if (id === 'baru') await db.insert(absen).values({ id: randomUUID(), anggotaId: saya.id, ...isi })
      else if (!(await db.update(absen).set(isi).where(and(eq(absen.id, id), eq(absen.anggotaId, saya.id))).returning({ id: absen.id })).length) throw galat(404, HILANG)
    } catch (e) {
      if (kembar(e)) throw galat(409, `${MATKUL[isi.matkul].pendek} di tanggal itu sudah dicatat.`)
      throw e
    }
    return c.json({ ok: true })
  })
  .delete('/absen/:id', async (c) => {
    await db.delete(absen).where(and(eq(absen.id, c.req.param('id')), eq(absen.anggotaId, c.get('saya').id)))
    return c.json({ ok: true })
  })

  /* ---------- materi ---------- */
  .get('/materi', async (c) => {
    const saya = c.get('saya')
    const [[a], semua, file] = await Promise.all([
      db.select({ dibaca: anggota.materiDibaca }).from(anggota).where(eq(anggota.id, saya.id)),
      db
        .select({ id: materi.id, judul: materi.judul, matkul: materi.matkul, tautan: materi.tautan, catatan: materi.catatan, dibuat: materi.dibuat, penulisId: materi.penulisId, penulis })
        .from(materi)
        .leftJoin(anggota, eq(anggota.id, materi.penulisId))
        .orderBy(desc(materi.dibuat)),
      db.select({ id: berkas.id, nama: berkas.nama, ukuran: berkas.ukuran, materiId: berkas.materiId }).from(berkas).where(isNotNull(berkas.materiId)).orderBy(asc(berkas.dibuat)),
    ])
    return c.json(
      semua.map(({ penulisId, ...m }) => ({
        ...m,
        baru: penulisId !== saya.id && m.dibuat > a!.dibaca,
        berkas: file.filter((f) => f.materiId === m.id).map(({ materiId: _, ...f }) => f),
      })),
    )
  })
  .post('/materi/dibaca', isian(isianDibaca), async (c) => {
    const sampai = new Date(Math.min(Date.parse(c.req.valid('json').sampai), Date.now()))
    await db.update(anggota).set({ materiDibaca: sampai }).where(and(eq(anggota.id, c.get('saya').id), lt(anggota.materiDibaca, sampai)))
    return c.json({ ok: true })
  })
  .post('/materi', wajibPengurus, isian(isianMateri), async (c) => {
    const saya = c.get('saya')
    const { berkas: file, ...isi } = c.req.valid('json')
    const id = randomUUID()
    await db.transaction(async (tx) => {
      await tx.insert(materi).values({ id, ...isi, penulisId: saya.id, dibuat: new Date() })
      await pasangLampiran(tx, { materiId: id }, file, saya)
    })
    await kabari('lain', { judul: `Materi baru: ${isi.judul}`, isi: isi.matkul ? MATKUL[isi.matkul].pendek : 'Tanpa mata kuliah', ke: '/materi', matkul: isi.matkul }, { kecuali: saya.id })
    return c.json({ id })
  })
  .put('/materi/:id', wajibPengurus, isian(isianMateri), async (c) => {
    const { berkas: file, ...isi } = c.req.valid('json')
    const id = c.req.param('id')
    const lepas = await db.transaction(async (tx) => {
      if (!(await tx.update(materi).set(isi).where(eq(materi.id, id)).returning({ id: materi.id })).length) throw galat(404, HILANG)
      return pasangLampiran(tx, { materiId: id }, file, c.get('saya'))
    })
    await hapusBerkas(lepas)
    return c.json({ id })
  })
  .delete('/materi/:id', wajibPengurus, async (c) => {
    const id = c.req.param('id')
    const file = await db.transaction(async (tx) => {
      const f = await tx.delete(berkas).where(eq(berkas.materiId, id)).returning({ id: berkas.id })
      await tx.delete(materi).where(eq(materi.id, id))
      return f
    })
    await hapusBerkas(file.map((f) => f.id))
    return c.json({ ok: true })
  })

  /* ---------- kelompok ---------- */
  .get('/kelompok', async (c) =>
    c.json(
      await db
        .select({ id: kelompok.id, nama: kelompok.nama, matkul: kelompok.matkul, kelompok: kelompok.isi, dibuat: kelompok.dibuat, penulis })
        .from(kelompok)
        .leftJoin(anggota, eq(anggota.id, kelompok.penulisId))
        .orderBy(desc(kelompok.dibuat)),
    ),
  )
  .put('/kelompok/:id', wajibPengurus, isian(isianKelompok), async (c) => {
    const { kelompok: isi, ...n } = c.req.valid('json')
    await pastikanSekelas(isi.flatMap((g) => g.anggota))
    let id = c.req.param('id')
    if (id === 'baru') {
      id = randomUUID()
      await db.insert(kelompok).values({ id, ...n, isi, penulisId: c.get('saya').id })
      const ke = `/kelompok/${id}`
      await kabari('lain', (o) => ({ judul: `Kelompok ${n.nama}`, isi: `Kamu di kelompok ${isi.findIndex((g) => g.anggota.includes(o)) + 1}`, ke }), { kecuali: c.get('saya').id, hanya: isi.flatMap((g) => g.anggota) })
    } else if (!(await db.update(kelompok).set({ ...n, isi }).where(eq(kelompok.id, id)).returning({ id: kelompok.id })).length) throw galat(404, HILANG)
    return c.json({ id })
  })
  .delete('/kelompok/:id', wajibPengurus, async (c) => {
    await db.delete(kelompok).where(eq(kelompok.id, c.req.param('id')))
    return c.json({ ok: true })
  })
