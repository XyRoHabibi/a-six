/* Notifikasi ke browser lewat Web Push (isinya dikunci, layanan pengirimnya tidak bisa membacanya) dan ke aplikasi Android lewat Firebase. */
import { Hono } from 'hono'
import { and, eq, gt, inArray, ne, sql } from 'drizzle-orm'
import { sendNotification } from 'web-push'
import { isianNotif, isianPerangkat, isianPerangkatHp, type JenisNotif } from '../bersama/aturan.ts'
import { gambarMatkul, MATKUL, type Gaya, type Matkul } from '../bersama/kurikulum.ts'
import { ALAMAT, galat, isian, type Env } from './dasar.ts'
import { db } from './db.ts'
import { adaFirebase, kirimHp } from './firebase.ts'
import { bolehCoba } from './login.ts'
import { anggota, perangkat, sesi } from './tabel.ts'

export type Kabar = { judul: string; isi: string; /** halaman yang dibuka saat diketuk */ ke: string; /** gambar notifikasinya; kalau kosong, mengikuti halamannya */ matkul?: Matkul | null; gambar?: string; warna?: string }
const publicKey = process.env.VAPID_PUBLIK
const privateKey = process.env.VAPID_RAHASIA
/* layanan pengirim menolak alamat http, jadi di laptop dipakai alamat contoh */
const subject = ALAMAT?.startsWith('https://') ? ALAMAT : 'https://example.com'

/* Gambar dan warna notifikasi. Semuanya dikirim dari sini, jadi bisa diganti tanpa memasang ulang APK. Warnanya sama dengan src/gaya/a6.css. */
const WARNA: Record<Gaya, string> = { struktur: '#e07a3c', basis: '#9eb0c0', aljabar: '#6aaad8', diskrit: '#e37d63', orkom: '#4dbb98' }
const RUPA: Record<string, [gambar: string, warna: string]> = {
  info: ['i-info', '#e07a3c'], tugas: ['i-tugas', '#efb23e'], jadwal: ['i-jadwal', '#6aaad8'], lab: ['i-lab', '#4dbb98'], materi: ['i-materi', '#6aaad8'],
  kelompok: ['i-kelompok', '#9eb0c0'], voting: ['i-voting', '#e37d63'], ultah: ['i-ultah', '#efb23e'],
}
function rupa({ ke, matkul, gambar, warna }: Kabar) {
  const [g, w] = RUPA[ke.split('/')[1]!] ?? ['senang', '#e07a3c']
  return { gambar: gambar ?? (matkul ? gambarMatkul(matkul) : `/aset/${g}.webp`), warna: warna ?? (matkul ? WARNA[MATKUL[matkul].gaya] : w) }
}

/* aplikasi Android disimpan di tabel yang sama, alamatnya diawali ini */
const HP = 'fcm:'
type Perangkat = { endpoint: string; p256dh: string; auth: string }
const buang = (endpoint: string) => db.delete(perangkat).where(eq(perangkat.endpoint, endpoint))
async function kirim(p: Perangkat, kabar: Kabar): Promise<boolean> {
  const { judul, isi, ke } = kabar
  const pendek = isi.length > 300 ? `${isi.slice(0, 297)}...` : isi
  if (p.endpoint.startsWith(HP)) {
    const hasil = await kirimHp(p.endpoint.slice(HP.length), { judul, isi: pendek, ke, ...rupa(kabar) })
    if (hasil === 'hilang') await buang(p.endpoint)
    return hasil === 'ok'
  }
  if (!publicKey || !privateKey) return false
  try {
    await sendNotification({ endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } }, JSON.stringify({ judul, isi: pendek, ke, gambar: rupa(kabar).gambar }), {
      vapidDetails: { subject, publicKey, privateKey }, TTL: 12 * 3600, urgency: 'high', timeout: 5000,
    })
    return true
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode
    /* izinnya sudah dicabut di HP-nya */
    if (status === 404 || status === 410) await buang(p.endpoint)
    else console.error('Notifikasi gagal dikirim:', status ?? (e as Error).message)
    return false
  }
}

/**
 * Mengabari semua orang yang menyalakan notifikasi jenis ini. Isinya boleh berbeda tiap orang; null berarti orang itu dilewati.
 * Tidak pernah melempar kesalahan: info atau tugasnya sudah tersimpan, jadi notifikasi yang gagal tidak boleh membatalkannya.
 */
export async function kabari(jenis: JenisNotif, kabar: Kabar | ((anggotaId: string) => Kabar | null), siapa: { kecuali?: string; hanya?: string[] } = {}): Promise<number> {
  if ((!publicKey && !adaFirebase) || siapa.hanya?.length === 0) return 0
  try {
    const semua = await db
      .select({ id: anggota.id, mati: anggota.notifMati, endpoint: perangkat.endpoint, p256dh: perangkat.p256dh, auth: perangkat.auth })
      .from(perangkat)
      .innerJoin(sesi, and(eq(sesi.id, perangkat.sesiId), gt(sesi.expiresAt, sql`now()`)))
      .innerJoin(anggota, and(eq(anggota.id, sesi.userId), eq(anggota.aktif, true)))
      .where(and(siapa.kecuali ? ne(anggota.id, siapa.kecuali) : undefined, siapa.hanya ? inArray(anggota.id, siapa.hanya) : undefined))
    const hasil = await Promise.all(
      semua.filter((p) => !p.mati.includes(jenis)).map(async (p) => {
        const k = typeof kabar === 'function' ? kabar(p.id) : kabar
        return !!k && kirim(p, k)
      }),
    )
    return hasil.filter(Boolean).length
  } catch (e) {
    console.error('Notifikasi gagal:', e)
    return 0
  }
}

/** Satu sesi satu perangkat; alamat lamanya tidak dipakai lagi kalau HP atau browsernya memberi yang baru. */
const simpan = (sesiId: string, { endpoint, p256dh, auth }: Perangkat) =>
  db.transaction(async (tx) => {
    await tx.delete(perangkat).where(and(eq(perangkat.sesiId, sesiId), ne(perangkat.endpoint, endpoint)))
    const nilai = { sesiId, p256dh, auth }
    await tx.insert(perangkat).values({ endpoint, ...nilai }).onConflictDoUpdate({ target: perangkat.endpoint, set: nilai })
  })

export const notifikasi = new Hono<Env>()
  .get('/notifikasi', async (c) => {
    const { id, sesiId } = c.get('saya')
    const [[a], sini] = await Promise.all([
      db.select({ mati: anggota.notifMati }).from(anggota).where(eq(anggota.id, id)),
      db.select({ e: perangkat.endpoint }).from(perangkat).where(eq(perangkat.sesiId, sesiId)),
    ])
    return c.json({ kunci: publicKey || null, apk: adaFirebase, mati: a!.mati, diSini: sini.length > 0 })
  })
  .put('/notifikasi', isian(isianNotif), async (c) => {
    await db.update(anggota).set({ notifMati: [...new Set(c.req.valid('json').mati)] }).where(eq(anggota.id, c.get('saya').id))
    return c.json({ ok: true })
  })
  .put('/notifikasi/perangkat', isian(isianPerangkat), async (c) => {
    const { endpoint, keys } = c.req.valid('json')
    await simpan(c.get('saya').sesiId, { endpoint, p256dh: keys.p256dh, auth: keys.auth })
    return c.json({ ok: true })
  })
  .put('/notifikasi/hp', isian(isianPerangkatHp), async (c) => {
    await simpan(c.get('saya').sesiId, { endpoint: HP + c.req.valid('json').fid, p256dh: '', auth: '' })
    return c.json({ ok: true })
  })
  .delete('/notifikasi/perangkat', async (c) => {
    await db.delete(perangkat).where(eq(perangkat.sesiId, c.get('saya').sesiId))
    return c.json({ ok: true })
  })
  /** Contoh, hanya ke perangkat yang sedang dipakai. */
  .post('/notifikasi/coba', async (c) => {
    const { id, sesiId } = c.get('saya')
    if (!(await bolehCoba(`contoh:${id}`, 10))) throw galat(429, 'Sudah banyak contoh dikirim. Tunggu 15 menit, lalu coba lagi.')
    const [p] = await db.select().from(perangkat).where(eq(perangkat.sesiId, sesiId))
    if (!p) throw galat(409, 'Notifikasi di perangkat ini belum menyala.')
    if (!(await kirim(p, { judul: 'Notifikasi A-SIX menyala', isi: 'Info kelas, tugas, dan pengingat akan muncul seperti ini.', ke: '/' })))
      throw galat(409, 'Contohnya gagal dikirim. Matikan notifikasinya, lalu nyalakan lagi.')
    return c.json({ ok: true })
  })
