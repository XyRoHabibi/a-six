/* Notifikasi ke HP lewat Web Push. Isinya dikunci untuk browser penerimanya, jadi layanan pengirimnya tidak bisa membacanya. */
import { Hono } from 'hono'
import { and, eq, gt, inArray, ne, sql } from 'drizzle-orm'
import { sendNotification } from 'web-push'
import { isianNotif, isianPerangkat, type JenisNotif } from '../bersama/aturan.ts'
import { galat, isian, type Env } from './dasar.ts'
import { db } from './db.ts'
import { bolehCoba } from './login.ts'
import { anggota, perangkat, sesi } from './tabel.ts'

export type Kabar = { judul: string; isi: string; /** halaman yang dibuka saat diketuk */ ke: string }
const publicKey = process.env.VAPID_PUBLIK
const privateKey = process.env.VAPID_RAHASIA
/* layanan pengirim menolak alamat http, jadi di laptop dipakai alamat contoh */
const subject = process.env.ALAMAT?.startsWith('https://') ? process.env.ALAMAT : 'https://example.com'

type Perangkat = { endpoint: string; p256dh: string; auth: string }
async function kirim(p: Perangkat, { judul, isi, ke }: Kabar): Promise<boolean> {
  if (!publicKey || !privateKey) return false
  try {
    const pendek = isi.length > 300 ? `${isi.slice(0, 297)}...` : isi
    await sendNotification({ endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } }, JSON.stringify({ judul, isi: pendek, ke }), {
      vapidDetails: { subject, publicKey, privateKey }, TTL: 12 * 3600, urgency: 'high', timeout: 5000,
    })
    return true
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode
    /* izinnya sudah dicabut di HP-nya */
    if (status === 404 || status === 410) await db.delete(perangkat).where(eq(perangkat.endpoint, p.endpoint))
    else console.error('Notifikasi gagal dikirim:', status ?? (e as Error).message)
    return false
  }
}

/**
 * Mengabari semua orang yang menyalakan notifikasi jenis ini. Isinya boleh berbeda tiap orang; null berarti orang itu dilewati.
 * Tidak pernah melempar kesalahan: info atau tugasnya sudah tersimpan, jadi notifikasi yang gagal tidak boleh membatalkannya.
 */
export async function kabari(jenis: JenisNotif, kabar: Kabar | ((anggotaId: string) => Kabar | null), siapa: { kecuali?: string; hanya?: string[] } = {}): Promise<number> {
  if (!publicKey || siapa.hanya?.length === 0) return 0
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

export const notifikasi = new Hono<Env>()
  .get('/notifikasi', async (c) => {
    const { id, sesiId } = c.get('saya')
    const [[a], sini] = await Promise.all([
      db.select({ mati: anggota.notifMati }).from(anggota).where(eq(anggota.id, id)),
      db.select({ e: perangkat.endpoint }).from(perangkat).where(eq(perangkat.sesiId, sesiId)),
    ])
    return c.json({ kunci: publicKey || null, mati: a!.mati, diSini: sini.length > 0 })
  })
  .put('/notifikasi', isian(isianNotif), async (c) => {
    await db.update(anggota).set({ notifMati: [...new Set(c.req.valid('json').mati)] }).where(eq(anggota.id, c.get('saya').id))
    return c.json({ ok: true })
  })
  .put('/notifikasi/perangkat', isian(isianPerangkat), async (c) => {
    const { endpoint, keys } = c.req.valid('json')
    const { sesiId } = c.get('saya')
    await db.transaction(async (tx) => {
      /* satu sesi satu perangkat; alamat lamanya tidak dipakai lagi kalau browser memberi yang baru */
      await tx.delete(perangkat).where(and(eq(perangkat.sesiId, sesiId), ne(perangkat.endpoint, endpoint)))
      const nilai = { sesiId, p256dh: keys.p256dh, auth: keys.auth }
      await tx.insert(perangkat).values({ endpoint, ...nilai }).onConflictDoUpdate({ target: perangkat.endpoint, set: nilai })
    })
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
