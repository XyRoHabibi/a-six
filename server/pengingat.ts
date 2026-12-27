/* Pengingat harian: jam 7 malam untuk besok, jam 7 pagi untuk ulang tahun dan yang dikumpul hari ini. */
import { timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import { and, asc, eq, gte, inArray, isNotNull, lt, ne, sql } from 'drizzle-orm'
import { JENIS_UJIAN, kodeSemester, MATKUL } from '../bersama/aturan.ts'
import { dariWita, hariKe, tambahHari, tulisJam, ultahBerikut, wita } from '../bersama/waktu.ts'
import { galat, type Env } from './dasar.ts'
import { db } from './db.ts'
import { bersihkanSisa } from './lampiran.ts'
import { kabari, type Kabar } from './notifikasi.ts'
import { semesterKini } from './semester.ts'
import { anggota, info, kuliah, modul, modulTanda, pengaturan, pengingatTerkirim, pengguna, tugas, tugasSelesai, ujian } from './tabel.ts'

type Kapan = 'pagi' | 'malam'

/** Yang dikumpul di satu tanggal dan belum selesai, per orang. */
async function perluKumpul(tanggal: string) {
  const dari = dariWita(tanggal, '00:00')
  const sampai = dariWita(tambahHari(tanggal, 1), '00:00')
  const [T, selesai, video] = await Promise.all([
    db.select({ id: tugas.id, nama: tugas.nama, batas: tugas.batas, pemilikId: tugas.pemilikId }).from(tugas).where(and(gte(tugas.batas, dari), lt(tugas.batas, sampai))).orderBy(asc(tugas.batas)),
    db.select({ tugasId: tugasSelesai.tugasId, anggotaId: tugasSelesai.anggotaId }).from(tugasSelesai).innerJoin(tugas, eq(tugas.id, tugasSelesai.tugasId)).where(and(gte(tugas.batas, dari), lt(tugas.batas, sampai))),
    db
      .select({ anggotaId: modulTanda.anggotaId, matkul: modul.matkul, nomor: modul.nomor, batas: modul.batasVideo, jumlah: sql<number>`count(*)::int` })
      .from(modulTanda)
      .innerJoin(modul, eq(modul.id, modulTanda.modulId))
      /* 2 = perlu video, lihat STATUS_LAB */
      .where(and(eq(modulTanda.status, 2), isNotNull(modul.batasVideo), gte(modul.batasVideo, dari), lt(modul.batasVideo, sampai)))
      .groupBy(modulTanda.anggotaId, modul.id),
  ])
  return (id: string) => ({
    tugas: T.filter((t) => (!t.pemilikId || t.pemilikId === id) && !selesai.some((s) => s.tugasId === t.id && s.anggotaId === id)),
    video: video.filter((v) => v.anggotaId === id),
  })
}
type Kumpul = ReturnType<Awaited<ReturnType<typeof perluKumpul>>>
const jamDari = (d: Date) => tulisJam(wita(d).menit)
const barisKumpul = ({ tugas, video }: Kumpul) => [
  ...tugas.map((t) => `${t.nama}, dikumpul jam ${jamDari(t.batas)}`),
  ...video.map((v) => `${v.jumlah} video ${MATKUL[v.matkul].pendek} modul ${v.nomor}, batas jam ${jamDari(v.batas!)}`),
]
/** Ujian semester ini di satu tanggal. */
const ujianDi = async (tanggal: string) =>
  db.select().from(ujian).where(and(eq(ujian.tanggal, tanggal), inArray(ujian.matkul, kodeSemester(await semesterKini())))).orderBy(asc(ujian.mulai))
type Ujian = Awaited<ReturnType<typeof ujianDi>>
const barisUjian = (U: Ujian) => U.map((u) => `${tulisJam(u.mulai)} ${JENIS_UJIAN[u.jenis]} ${MATKUL[u.matkul].pendek} di ${u.ruang}`)
const KARTU = 'Jangan lupa bawa kartu ujian.'
const hitung = (ujian: number, kuliah: number, k: Kumpul) =>
  [ujian && `${ujian} ujian`, kuliah && `${kuliah} kuliah`, k.tugas.length && `${k.tugas.length} tugas`, k.video.length && 'video studi kasus'].filter(Boolean).join(', ')

async function malam(kini: string) {
  const besok = tambahHari(kini, 1)
  const [U, kumpul, [atur], semua, ada] = await Promise.all([
    ujianDi(besok),
    perluKumpul(besok),
    db.select({ libur: pengaturan.libur }).from(pengaturan),
    db.select().from(kuliah).where(and(eq(kuliah.hari, hariKe(besok)), inArray(kuliah.matkul, kodeSemester(await semesterKini())))).orderBy(asc(kuliah.mulai)),
    db.select({ matkul: info.matkul }).from(info).where(and(eq(info.tanggal, besok), isNotNull(info.matkul))),
  ])
  const K = atur?.libur ? [] : semua
  const barisKuliah = K.map((k) => `${tulisJam(k.mulai)} ${MATKUL[k.matkul].pendek}${k.online ? ', online' : k.ruang ? ` di ${k.ruang}` : ''}${ada.some((i) => i.matkul === k.matkul) ? ' (cek info)' : ''}`)
  return kabari('pengingat', (id): Kabar | null => {
    const k = kumpul(id)
    const baris = [...barisUjian(U), ...(U.length ? [KARTU] : []), ...barisKuliah, ...barisKumpul(k)]
    return baris.length ? { judul: `Besok: ${hitung(U.length, K.length, k)}`, isi: baris.join('\n'), ke: U.length ? '/jadwal' : k.tugas.length ? '/tugas' : k.video.length ? '/lab' : '/jadwal' } : null
  })
}

async function pagi(kini: string) {
  const [U, kumpul, orang] = await Promise.all([
    ujianDi(kini),
    perluKumpul(kini),
    db.select({ id: anggota.id, nama: anggota.panggilan, avatar: anggota.avatar, lahir: anggota.tanggalLahir, nim: pengguna.username }).from(anggota).innerJoin(pengguna, eq(pengguna.id, anggota.id)).where(and(eq(anggota.aktif, true), isNotNull(anggota.tanggalLahir))),
  ])
  const u = U.length ? await kabari('pengingat', (): Kabar => ({ judul: `Hari ini: ${U.length} ujian`, isi: [...barisUjian(U), KARTU].join('\n'), ke: '/jadwal' })) : 0
  const ultah = orang.filter((o) => /^\d+$/.test(o.nim ?? '') && ultahBerikut(o.lahir!.slice(5), kini) === kini)
  const a = await kabari('pengingat', (id): Kabar | null => {
    const k = kumpul(id)
    const baris = barisKumpul(k)
    return baris.length ? { judul: `Terakhir hari ini: ${hitung(0, 0, k)}`, isi: baris.join('\n'), ke: k.tugas.length ? '/tugas' : '/lab' } : null
  })
  /* maskot orangnya, kalau sudah memilih */
  const maskot = (a: number | null | undefined) => (a == null ? {} : { gambar: `/aset/avatar/${a}.webp` })
  const b = ultah.length ? await kabari('ultah', (id): Kabar | null => {
    const sendiri = ultah.find((o) => o.id === id)
    if (sendiri) return { judul: `Selamat ulang tahun, ${sendiri.nama}!`, isi: 'Semoga harimu menyenangkan. Dari teman-teman A-SIX.', ke: '/ultah', ...maskot(sendiri.avatar) }
    return { judul: `${ultah.map((o) => o.nama).join(' dan ')} ulang tahun hari ini`, isi: 'Ketuk untuk kirim ucapan.', ke: '/ultah', ...maskot(ultah[0]!.avatar) }
  }) : 0
  return u + a + b
}

/** Mengirim satu putaran pengingat; dipanggil dua kali pun hanya terkirim sekali sehari. */
export async function kirimPengingat(kapan: Kapan): Promise<number | null> {
  const { tanggal } = wita()
  const kunci = `${kapan}:${tanggal}`
  const [baru] = await db.insert(pengingatTerkirim).values({ kunci }).onConflictDoNothing().returning()
  if (!baru) return null
  await db.delete(pengingatTerkirim).where(and(lt(pengingatTerkirim.dibuat, sql`now() - interval '7 days'`), ne(pengingatTerkirim.kunci, kunci)))
  return kapan === 'malam' ? malam(tanggal) : pagi(tanggal)
}
/** Untuk server di laptop: mengirim kalau sekarang memang waktunya. Yang terlewat lebih dari tiga jam tidak disusulkan. */
export async function pengingatKini() {
  const jam = Math.floor(wita().menit / 60)
  if (jam >= 7 && jam < 10) await kirimPengingat('pagi')
  if (jam >= 19 && jam < 22) await kirimPengingat('malam')
}

const cocok = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
export const rutePengingat = new Hono<Env>().get('/pengingat/:kapan', async (c) => {
  const rahasia = process.env.CRON_SECRET
  const kapan = c.req.param('kapan')
  if (!rahasia || !cocok(c.req.header('authorization') ?? '', `Bearer ${rahasia}`) || (kapan !== 'pagi' && kapan !== 'malam')) throw galat(404, 'Tidak ditemukan.')
  await bersihkanSisa().catch((e) => console.error('Sisa file gagal dibersihkan:', e))
  return c.json({ terkirim: await kirimPengingat(kapan) })
})
