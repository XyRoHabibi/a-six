/* Voting: dibuat siapa saja, dipilih anggota kelas. Hasilnya baru dikirim setelah orangnya memilih atau votingnya tutup. */
import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { and, desc, eq } from 'drizzle-orm'
import { isianSuara, isianVoting, pengurus } from '../bersama/aturan.ts'
import { dariWita } from '../bersama/waktu.ts'
import { galat, HILANG, isian, type Env, type Saya } from './dasar.ts'
import { db } from './db.ts'
import { kabari } from './notifikasi.ts'
import { anggota, suara, voting } from './tabel.ts'

type Voting = typeof voting.$inferSelect
const tertutup = (v: Voting) => v.ditutup || +v.tutup <= Date.now()
async function ambil(id: string): Promise<Voting> {
  const [v] = await db.select().from(voting).where(eq(voting.id, id))
  if (!v) throw galat(404, HILANG)
  return v
}
async function yangDikelola(id: string, saya: Saya) {
  const v = await ambil(id)
  if (v.pembuatId !== saya.id && !pengurus(saya.peran)) throw galat(403, 'Hanya pembuatnya, ketua tingkat, atau admin yang bisa melakukan ini.')
  return v
}

export const rute = new Hono<Env>()
  .get('/voting', async (c) => {
    const saya = c.get('saya')
    const [semua, masuk] = await Promise.all([
      db.select({ v: voting, pembuat: { nama: anggota.panggilan, peran: anggota.peran, avatar: anggota.avatar } }).from(voting).leftJoin(anggota, eq(anggota.id, voting.pembuatId)).orderBy(desc(voting.dibuat)),
      db.select({ votingId: suara.votingId, anggotaId: suara.anggotaId, pilihan: suara.pilihan }).from(suara).innerJoin(anggota, and(eq(anggota.id, suara.anggotaId), eq(anggota.aktif, true))),
    ])
    return c.json(
      semua.map(({ v, pembuat }) => {
        const s = masuk.filter((x) => x.votingId === v.id)
        const pilihanku = s.find((x) => x.anggotaId === saya.id)?.pilihan ?? null
        const terlihat = !!pilihanku || tertutup(v) || !saya.anggotaKelas
        const pemilih = v.pilihan.map((_, i) => s.filter((x) => x.pilihan.includes(i)).map((x) => x.anggotaId))
        return {
          id: v.id, pertanyaan: v.pertanyaan, pilihan: v.pilihan, banyak: v.banyak, rahasia: v.rahasia, tutup: v.tutup, ditutup: v.ditutup,
          pembuat, punyaku: v.pembuatId === saya.id, jumlah: s.length, pilihanku,
          hasil: terlihat ? pemilih.map((p) => p.length) : null,
          /** siapa memilih apa; tidak pernah dikirim kalau namanya dirahasiakan */
          pemilih: terlihat && !v.rahasia ? pemilih : null,
        }
      }),
    )
  })
  .post('/voting', isian(isianVoting), async (c) => {
    const { tanggal, jam, ...isi } = c.req.valid('json')
    const tutup = dariWita(tanggal, jam)
    if (+tutup <= Date.now()) throw galat(400, 'Waktu penutupannya sudah lewat.')
    const id = randomUUID()
    await db.insert(voting).values({ id, ...isi, tutup, pembuatId: c.get('saya').id })
    await kabari('lain', { judul: 'Voting baru', isi: isi.pertanyaan, ke: '/voting' }, { kecuali: c.get('saya').id })
    return c.json({ id })
  })
  .put('/voting/:id/suara', isian(isianSuara), async (c) => {
    const saya = c.get('saya')
    if (!saya.anggotaKelas) throw galat(403, 'Akun super admin tidak ikut memilih.')
    const v = await ambil(c.req.param('id'))
    if (tertutup(v)) throw galat(409, 'Votingnya sudah ditutup.')
    const pilihan = [...new Set(c.req.valid('json').pilihan)].sort((a, b) => a - b)
    if (pilihan.some((i) => i >= v.pilihan.length)) throw galat(400, 'Pilihannya tidak ada. Muat ulang halamannya.')
    if (!v.banyak && pilihan.length > 1) throw galat(400, 'Hanya boleh memilih satu.')
    await db.insert(suara).values({ votingId: v.id, anggotaId: saya.id, pilihan }).onConflictDoUpdate({ target: [suara.votingId, suara.anggotaId], set: { pilihan } })
    return c.json({ ok: true })
  })
  .post('/voting/:id/tutup', async (c) => {
    const v = await yangDikelola(c.req.param('id'), c.get('saya'))
    if (!tertutup(v)) await db.update(voting).set({ ditutup: true }).where(eq(voting.id, v.id))
    return c.json({ ok: true })
  })
  .delete('/voting/:id', async (c) => {
    const v = await yangDikelola(c.req.param('id'), c.get('saya'))
    await db.delete(voting).where(eq(voting.id, v.id))
    return c.json({ ok: true })
  })
