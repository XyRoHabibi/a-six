/* Jadwal, info, catatan, dan tugas. Semua rute di sini sudah melewati pemeriksaan masuk di api.ts. */
import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm'
import {
  adaMatkul, isianBerkas, isianCatatan, isianDibaca, isianInfo, isianKuliah, isianLibur, isianSelesai, isianSemester, isianTugas, isianUjian, JENIS_UJIAN, kodeSemester, MAKS_BERKAS, MATKUL, pengurus, punyaLab, type Matkul,
} from '../bersama/aturan.ts'
import { dariWita, HARI, tulisHari, tulisJam, wita } from '../bersama/waktu.ts'
import { bacaBerkas, kepalaBerkas, simpanBerkas, tautanKirim } from './berkas.ts'
import { galat, HILANG, isian, wajibPengurus, wajibSuper, type Env, type Saya } from './dasar.ts'
import { db } from './db.ts'
import { kabari } from './notifikasi.ts'
import { belumDipakai, bersihkanSisa, buang, buangSendiri, pasangLampiran, tandaiBuang } from './lampiran.ts'
import { semesterKini } from './semester.ts'
import { anggota, berkas, catatan, dosen, info, kuliah, pengaturan, tugas, tugasSelesai, ujian } from './tabel.ts'

const matkulDari = (k: string): Matkul => {
  if (!adaMatkul(k)) throw galat(404, 'Mata kuliahnya tidak ditemukan.')
  return k
}
const kapanKumpul = (d: Date) => {
  const b = wita(d)
  return `dikumpul ${tulisHari(b.tanggal)} jam ${tulisJam(b.menit)}`
}
const penulis = { nama: anggota.panggilan, peran: anggota.peran }
const namaBersih = (n: string) => n.replace(/[\p{Cc}/\\]/gu, '').slice(-120) || 'lampiran'
async function cekJatahBerkas(id: string) {
  await bersihkanSisa()
  const [n] = await db.select({ n: count() }).from(berkas).where(and(belumDipakai, eq(berkas.pengunggahId, id)))
  if (n!.n >= 20) throw galat(429, 'Terlalu banyak file yang belum dipakai. Coba lagi nanti.')
}

/* ---------- tugas ---------- */
/** Tugas sekelas diurus semua pengurus; tugas pribadi hanya pemiliknya, termasuk super admin tidak bisa. */
async function tugasMilik(id: string, saya: Saya) {
  const [t] = await db.select().from(tugas).where(and(eq(tugas.id, id), or(isNull(tugas.pemilikId), eq(tugas.pemilikId, saya.id))))
  if (!t) throw galat(404, HILANG)
  return t
}
async function tugasBisaDiubah(id: string, saya: Saya) {
  const t = await tugasMilik(id, saya)
  if (!t.pemilikId && !pengurus(saya.peran)) throw galat(403, 'Tugas sekelas hanya bisa diubah ketua tingkat dan admin.')
  return t
}
export const kelas = new Hono<Env>()
  /* ---------- jadwal tetap ---------- */
  .get('/jadwal', async (c) => {
    const semester = await semesterKini()
    const [k, u, d, [p]] = await Promise.all([
      db.select().from(kuliah).where(inArray(kuliah.matkul, kodeSemester(semester))).orderBy(asc(kuliah.hari), asc(kuliah.mulai)),
      db.select().from(ujian).where(inArray(ujian.matkul, kodeSemester(semester))).orderBy(asc(ujian.tanggal), asc(ujian.mulai)),
      db.select().from(dosen),
      db.select({ libur: pengaturan.libur }).from(pengaturan),
    ])
    return c.json({ semester, kuliah: k, ujian: u, libur: p?.libur ?? false, dosen: Object.fromEntries(d.map((x) => [x.matkul, x.nama])) as Partial<Record<Matkul, string>> })
  })
  .put('/jadwal/semester', wajibSuper, isian(isianSemester), async (c) => {
    const set = c.req.valid('json')
    await db.insert(pengaturan).values({ id: 1, ...set }).onConflictDoUpdate({ target: pengaturan.id, set })
    return c.json({ ok: true })
  })
  .put('/jadwal/libur', wajibSuper, isian(isianLibur), async (c) => {
    const set = c.req.valid('json')
    await db.insert(pengaturan).values({ id: 1, ...set }).onConflictDoUpdate({ target: pengaturan.id, set })
    return c.json({ ok: true })
  })
  .put('/jadwal/:id', wajibSuper, isian(isianKuliah), async (c) => {
    const { dosen: namaDosen, ...isi } = c.req.valid('json')
    const id = c.req.param('id')
    const baru = id === 'baru'
    const kode = kodeSemester(await semesterKini())
    if (!kode.includes(isi.matkul)) throw galat(409, 'Mata kuliah ini bukan dari semester yang sedang dipakai. Muat ulang halamannya.')
    const [bentrok] = await db
      .select()
      .from(kuliah)
      .where(and(eq(kuliah.hari, isi.hari), lt(kuliah.mulai, isi.selesai), gt(kuliah.selesai, isi.mulai), ne(kuliah.id, id), inArray(kuliah.matkul, kode)))
    if (bentrok) throw galat(409, `Bentrok dengan ${MATKUL[bentrok.matkul].pendek}, ${HARI[bentrok.hari]} ${tulisJam(bentrok.mulai)}–${tulisJam(bentrok.selesai)}.`)
    const nilai = { ...isi, ruang: isi.online ? '' : isi.ruang, praktikum: isi.praktikum && punyaLab(isi.matkul) }
    await db.transaction(async (tx) => {
      if (baru) await tx.insert(kuliah).values({ id: randomUUID(), ...nilai })
      else if (!(await tx.update(kuliah).set(nilai).where(eq(kuliah.id, id)).returning({ id: kuliah.id })).length) throw galat(404, HILANG)
      if (namaDosen) await tx.insert(dosen).values({ matkul: isi.matkul, nama: namaDosen }).onConflictDoUpdate({ target: dosen.matkul, set: { nama: namaDosen } })
      else if (namaDosen === '') await tx.delete(dosen).where(eq(dosen.matkul, isi.matkul))
    })
    return c.json({ ok: true })
  })
  .delete('/jadwal/:id', wajibSuper, async (c) => {
    await db.delete(kuliah).where(eq(kuliah.id, c.req.param('id')))
    return c.json({ ok: true })
  })
  .put('/ujian/:id', wajibSuper, isian(isianUjian), async (c) => {
    const isi = c.req.valid('json')
    const id = c.req.param('id')
    const kode = kodeSemester(await semesterKini())
    if (!kode.includes(isi.matkul)) throw galat(409, 'Mata kuliah ini bukan dari semester yang sedang dipakai. Muat ulang halamannya.')
    const lain = await db.select().from(ujian).where(and(ne(ujian.id, id), inArray(ujian.matkul, kode)))
    if (lain.some((u) => u.matkul === isi.matkul && u.jenis === isi.jenis)) throw galat(409, `${JENIS_UJIAN[isi.jenis]} ${MATKUL[isi.matkul].pendek} sudah ada di jadwal.`)
    const bentrok = lain.find((u) => u.tanggal === isi.tanggal && u.mulai < isi.selesai && u.selesai > isi.mulai)
    if (bentrok) throw galat(409, `Bentrok dengan ${JENIS_UJIAN[bentrok.jenis]} ${MATKUL[bentrok.matkul].pendek}, jam ${tulisJam(bentrok.mulai)}–${tulisJam(bentrok.selesai)}.`)
    if (id === 'baru') await db.insert(ujian).values({ id: randomUUID(), ...isi })
    else if (!(await db.update(ujian).set(isi).where(eq(ujian.id, id)).returning({ id: ujian.id })).length) throw galat(404, HILANG)
    return c.json({ ok: true })
  })
  .delete('/ujian/:id', wajibSuper, async (c) => {
    await db.delete(ujian).where(eq(ujian.id, c.req.param('id')))
    return c.json({ ok: true })
  })

  /* ---------- info ---------- */
  .get('/info', async (c) => {
    const saya = c.get('saya')
    const [[a], semua] = await Promise.all([
      db.select({ dibaca: anggota.infoDibaca }).from(anggota).where(eq(anggota.id, saya.id)),
      db
        .select({ id: info.id, isi: info.isi, penting: info.penting, matkul: info.matkul, tanggal: info.tanggal, dibuat: info.dibuat, penulisId: info.penulisId, penulis })
        .from(info)
        .leftJoin(anggota, eq(anggota.id, info.penulisId))
        /* info penting tentang kuliah yang tanggalnya sudah lewat tidak lagi ditahan di atas */
        .orderBy(desc(sql`${info.penting} and coalesce(${info.tanggal} >= ${wita().tanggal}, true)`), desc(info.dibuat))
        .limit(100),
    ])
    return c.json(semua.map(({ penulisId, ...i }) => ({ ...i, baru: penulisId !== saya.id && i.dibuat > a!.dibaca })))
  })
  .post('/info/dibaca', isian(isianDibaca), async (c) => {
    /* sampai info terakhir yang tampil di layar, supaya info yang baru masuk sedetik kemudian tetap dihitung baru */
    const sampai = new Date(Math.min(Date.parse(c.req.valid('json').sampai), Date.now()))
    await db.update(anggota).set({ infoDibaca: sampai }).where(and(eq(anggota.id, c.get('saya').id), lt(anggota.infoDibaca, sampai)))
    return c.json({ ok: true })
  })
  .post('/info', wajibPengurus, isian(isianInfo), async (c) => {
    const i = c.req.valid('json')
    await db.insert(info).values({ id: randomUUID(), ...i, penulisId: c.get('saya').id, dibuat: new Date() })
    await kabari('info', { judul: `${i.penting ? 'Info penting' : 'Info kelas'}${i.matkul ? `: ${MATKUL[i.matkul].pendek}` : ''}`, isi: i.isi, ke: '/info', matkul: i.matkul }, { kecuali: c.get('saya').id })
    return c.json({ ok: true })
  })
  .put('/info/:id', wajibPengurus, isian(isianInfo), async (c) => {
    const kena = await db.update(info).set(c.req.valid('json')).where(eq(info.id, c.req.param('id'))).returning({ id: info.id })
    if (!kena.length) throw galat(404, HILANG)
    return c.json({ ok: true })
  })
  .delete('/info/:id', wajibPengurus, async (c) => {
    await db.delete(info).where(eq(info.id, c.req.param('id')))
    return c.json({ ok: true })
  })

  /* ---------- catatan mata kuliah ---------- */
  .get('/catatan', async (c) =>
    c.json(
      await db
        .select({ id: catatan.id, matkul: catatan.matkul, isi: catatan.isi, dibuat: catatan.dibuat, penulis })
        .from(catatan)
        .leftJoin(anggota, eq(anggota.id, catatan.penulisId))
        .orderBy(desc(catatan.dibuat)),
    ),
  )
  .post('/catatan/:matkul', wajibPengurus, isian(isianCatatan), async (c) => {
    const matkul = matkulDari(c.req.param('matkul'))
    await db.insert(catatan).values({ id: randomUUID(), matkul, isi: c.req.valid('json').isi, penulisId: c.get('saya').id })
    return c.json({ ok: true })
  })
  .put('/catatan/:id', wajibPengurus, isian(isianCatatan), async (c) => {
    const kena = await db.update(catatan).set(c.req.valid('json')).where(eq(catatan.id, c.req.param('id'))).returning({ id: catatan.id })
    if (!kena.length) throw galat(404, HILANG)
    return c.json({ ok: true })
  })
  .delete('/catatan/:id', wajibPengurus, async (c) => {
    await db.delete(catatan).where(eq(catatan.id, c.req.param('id')))
    return c.json({ ok: true })
  })

  /* ---------- tugas ---------- */
  .get('/tugas', async (c) => {
    const { id } = c.get('saya')
    const semua = await db
      .select({
        id: tugas.id, nama: tugas.nama, matkul: tugas.matkul, batas: tugas.batas, deskripsi: tugas.deskripsi, pemilikId: tugas.pemilikId, penulis,
        selesai: sql<boolean>`${tugasSelesai.tugasId} is not null`,
      })
      .from(tugas)
      .leftJoin(anggota, eq(anggota.id, tugas.penulisId))
      .leftJoin(tugasSelesai, and(eq(tugasSelesai.tugasId, tugas.id), eq(tugasSelesai.anggotaId, id)))
      .where(and(or(isNull(tugas.pemilikId), eq(tugas.pemilikId, id)), gt(tugas.batas, sql`now() - interval '180 days'`)))
      .orderBy(asc(tugas.batas), asc(tugas.nama))
    const file = semua.length
      ? await db
          .select({ id: berkas.id, nama: berkas.nama, ukuran: berkas.ukuran, tugasId: berkas.tugasId })
          .from(berkas)
          .where(inArray(berkas.tugasId, semua.map((t) => t.id)))
          .orderBy(asc(berkas.dibuat))
      : []
    return c.json(
      semua.map(({ pemilikId, ...t }) => ({ ...t, pribadi: pemilikId !== null, berkas: file.filter((f) => f.tugasId === t.id).map(({ tugasId: _, ...f }) => f) })),
    )
  })
  .post('/tugas', isian(isianTugas), async (c) => {
    const saya = c.get('saya')
    const { berkas: file, tanggal, jam, pribadi, ...isi } = c.req.valid('json')
    if (!pribadi && !pengurus(saya.peran)) throw galat(403, 'Tugas sekelas hanya bisa dibuat ketua tingkat dan admin.')
    const batas = dariWita(tanggal, jam)
    if (batas < new Date()) throw galat(400, 'Batas kumpulnya sudah lewat.')
    const id = randomUUID()
    await db.transaction(async (tx) => {
      await tx.insert(tugas).values({ id, ...isi, batas, pemilikId: pribadi ? saya.id : null, penulisId: saya.id })
      await pasangLampiran(tx, { tugasId: id }, file, saya)
    })
    if (!pribadi) await kabari('tugas', { judul: `Tugas baru: ${isi.nama}`, isi: `${isi.matkul ? `${MATKUL[isi.matkul].pendek}, ` : ''}${kapanKumpul(batas)}`, ke: '/tugas', matkul: isi.matkul }, { kecuali: saya.id })
    return c.json({ id })
  })
  .put('/tugas/:id', isian(isianTugas), async (c) => {
    const saya = c.get('saya')
    const lama = await tugasBisaDiubah(c.req.param('id'), saya)
    /* tugas pribadi tidak bisa berubah menjadi tugas sekelas, dan sebaliknya */
    const { berkas: file, tanggal, jam, pribadi: _, ...isi } = c.req.valid('json')
    const batas = dariWita(tanggal, jam)
    if (batas < new Date() && +batas !== +lama.batas) throw galat(400, 'Batas kumpulnya sudah lewat.')
    const lepas = await db.transaction(async (tx) => {
      await tx.update(tugas).set({ ...isi, batas }).where(eq(tugas.id, lama.id))
      return pasangLampiran(tx, { tugasId: lama.id }, file, saya)
    })
    await buang(lepas)
    if (!lama.pemilikId && +batas !== +lama.batas) await kabari('tugas', { judul: `Batas kumpul berubah: ${isi.nama}`, isi: `Sekarang ${kapanKumpul(batas)}`, ke: '/tugas', matkul: isi.matkul }, { kecuali: saya.id })
    return c.json({ id: lama.id })
  })
  .delete('/tugas/:id', async (c) => {
    const t = await tugasBisaDiubah(c.req.param('id'), c.get('saya'))
    const file = await db.transaction(async (tx) => {
      const f = await tx.update(berkas).set(tandaiBuang).where(eq(berkas.tugasId, t.id)).returning({ id: berkas.id })
      await tx.delete(tugas).where(eq(tugas.id, t.id))
      return f
    })
    await buang(file)
    return c.json({ ok: true })
  })
  .put('/tugas/:id/selesai', isian(isianSelesai), async (c) => {
    const saya = c.get('saya')
    const t = await tugasMilik(c.req.param('id'), saya)
    const satu = { tugasId: t.id, anggotaId: saya.id }
    if (c.req.valid('json').selesai) await db.insert(tugasSelesai).values(satu).onConflictDoNothing()
    else await db.delete(tugasSelesai).where(and(eq(tugasSelesai.tugasId, t.id), eq(tugasSelesai.anggotaId, saya.id)))
    return c.json({ ok: true })
  })

  /* ---------- lampiran ---------- */
  /* kirimKe null: filenya dikirim ke /berkas di bawah */
  .post('/berkas/izin', isian(isianBerkas), async (c) => {
    const { nama, ukuran } = c.req.valid('json')
    const b = { id: randomUUID(), nama: namaBersih(nama), ukuran }
    await cekJatahBerkas(c.get('saya').id)
    const kirimKe = await tautanKirim(b.id, ukuran)
    if (kirimKe) await db.insert(berkas).values({ ...b, pengunggahId: c.get('saya').id })
    return c.json({ ...b, kirimKe })
  })
  .post('/berkas', async (c) => {
    const saya = c.get('saya')
    const f = (await c.req.parseBody().catch(() => ({}) as Record<string, unknown>)).berkas
    if (!(f instanceof File)) throw galat(400, 'Filenya tidak terbaca. Coba pilih lagi.')
    if (!f.size) throw galat(400, `${f.name} kosong.`)
    if (f.size > MAKS_BERKAS) throw galat(413, `${f.name} lebih dari 10 MB.`)
    await cekJatahBerkas(saya.id)
    const id = randomUUID()
    const nama = namaBersih(f.name)
    await simpanBerkas(id, new Uint8Array(await f.arrayBuffer()))
    await db.insert(berkas).values({ id, nama, ukuran: f.size, pengunggahId: saya.id })
    return c.json({ id, nama, ukuran: f.size })
  })
  /* yang sudah menempel ke tugas atau materi dihapus lewat tugas atau materinya */
  .delete('/berkas/:id', async (c) => {
    await buangSendiri(c.req.param('id'), c.get('saya'))
    return c.json({ ok: true })
  })
  .get('/berkas/:id', async (c) => {
    const saya = c.get('saya')
    const [b] = await db
      .select({ id: berkas.id, nama: berkas.nama })
      .from(berkas)
      .leftJoin(tugas, eq(tugas.id, berkas.tugasId))
      .where(
        and(
          eq(berkas.id, c.req.param('id')),
          or(and(belumDipakai, eq(berkas.pengunggahId, saya.id)), isNotNull(berkas.materiId), and(eq(tugas.id, berkas.tugasId), or(isNull(tugas.pemilikId), eq(tugas.pemilikId, saya.id)))),
        ),
      )
    const isi = b && (await bacaBerkas(b.id))
    if (!isi) throw galat(404, 'Lampirannya tidak ditemukan.')
    return c.body(isi, 200, kepalaBerkas(b.nama))
  })
