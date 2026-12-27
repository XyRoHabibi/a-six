/* Lampiran saat tersambung ke Vercel Blob. Layanannya ditiru, tidak ada yang dikirim ke luar. */
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { MAKS_BERKAS } from '../bersama/aturan.ts'

const { isi, minta, rusak } = vi.hoisted(() => {
  process.env.BLOB_READ_WRITE_TOKEN = 'uji'
  return { isi: new Map<string, string>(), minta: [] as any[], rusak: { blob: false } }
})
vi.mock('@vercel/blob', () => ({
  issueSignedToken: async (o: any) => (minta.push(o), { delegationToken: 'd', clientSigningToken: 's', validUntil: o.validUntil }),
  presignUrl: async (_: unknown, o: any) => (minta.push(o), { presignedUrl: `https://blob.test/${o.pathname}` }),
  get: async (p: string) => (isi.has(p) ? { statusCode: 200, stream: new Blob([isi.get(p)!]).stream(), blob: {} } : null),
  del: async (p: string[]) => { if (rusak.blob) throw new Error('Blob mati'); p.forEach((x) => isi.delete(x)) },
}))
const { db, migrasi } = await import('../server/db.ts')
const { bersihkanSisa } = await import('../server/lampiran.ts')
const { berkas } = await import('../server/tabel.ts')
const { masukBaru, orang } = await import('./alat.ts')

describe('lampiran di Vercel Blob', () => {
  let budi: Awaited<ReturnType<typeof masukBaru>>, citra: typeof budi
  beforeAll(async () => {
    await migrasi()
    await orang('13020250001'); await orang('13020250002')
    budi = await masukBaru('13020250001'); citra = await masukBaru('13020250002')
  })
  const tugas = { nama: 'Punyaku', matkul: null, tanggal: '2099-01-01', jam: '20:00', deskripsi: '', pribadi: true }

  it('memberi tautan untuk satu file saja, sebesar ukurannya, dan sebentar', async () => {
    const { status, data } = await budi('POST', '/berkas/izin', { nama: 'a/b.pdf', ukuran: 9_000_000 })
    expect(status).toBe(200)
    expect(data).toMatchObject({ nama: 'ab.pdf', ukuran: 9_000_000, kirimKe: `https://blob.test/berkas/${data.id}` })
    const [izin, tautan] = minta
    expect(izin).toMatchObject({ pathname: `berkas/${data.id}`, operations: ['put'], maximumSizeInBytes: 9_000_000 })
    expect(izin.validUntil).toBeLessThan(Date.now() + 11 * 60_000)
    expect(tautan).toMatchObject({ operation: 'put', access: 'private', allowOverwrite: false, addRandomSuffix: false })
  })
  it('menolak yang kosong, terlalu besar, dan yang belum masuk', async () => {
    const n = minta.length
    for (const ukuran of [0, MAKS_BERKAS + 1, 1.5]) expect((await budi('POST', '/berkas/izin', { nama: 'a.pdf', ukuran })).status).toBe(400)
    const { klien } = await import('./alat.ts')
    expect((await klien()('POST', '/berkas/izin', { nama: 'a.pdf', ukuran: 5 })).status).toBe(401)
    expect(minta).toHaveLength(n)
  })
  it('dibuka lewat server dengan izin yang sama, lalu ikut terhapus', async () => {
    const f = (await budi('POST', '/berkas/izin', { nama: 'catatan.pdf', ukuran: 3 })).data
    expect((await budi('GET', '/berkas/' + f.id)).status).toBe(404)
    isi.set(`berkas/${f.id}`, 'isi')
    const { status, data } = await budi('POST', '/tugas', { ...tugas, berkas: [f.id] })
    expect(status).toBe(200)
    const h = await budi('GET', '/berkas/' + f.id)
    expect(await h.r.text()).toBe('isi')
    expect(h.r.headers.get('content-type')).toBe('application/pdf')
    expect((await citra('GET', '/berkas/' + f.id)).status).toBe(404)
    expect((await budi('DELETE', '/tugas/' + data.id)).status).toBe(200)
    expect(isi.size).toBe(0)
  })
  const unggah = async (k: typeof budi) => {
    const { id } = (await k('POST', '/berkas/izin', { nama: 'a.pdf', ukuran: 3 })).data
    isi.set(`berkas/${id}`, 'isi')
    return id as string
  }
  const catatan = async (id: string) => (await db.select().from(berkas)).some((b) => b.id === id)
  it('file yang batal dipakai langsung terhapus, hanya oleh pengunggahnya', async () => {
    const id = await unggah(budi)
    await citra('DELETE', '/berkas/' + id)
    expect(isi.has('berkas/' + id)).toBe(true)
    expect((await budi('DELETE', '/berkas/' + id)).status).toBe(200)
    expect(isi.has('berkas/' + id)).toBe(false)
    expect((await budi('GET', '/berkas/' + id)).status).toBe(404)
    expect((await budi('POST', '/tugas', { ...tugas, berkas: [id] })).status).toBe(400)
    /* unggahan yang terlambat selesai tetap tersapu */
    isi.set('berkas/' + id, 'telat')
    await bersihkanSisa()
    expect(isi.has('berkas/' + id)).toBe(false)
    expect(await catatan(id)).toBe(false)
  })
  it('file yang sudah menempel tidak bisa dihapus lewat jalur batal', async () => {
    const id = await unggah(budi)
    const t = (await budi('POST', '/tugas', { ...tugas, berkas: [id] })).data
    await budi('DELETE', '/berkas/' + id)
    await bersihkanSisa()
    expect((await budi('GET', '/berkas/' + id)).status).toBe(200)
    await budi('PUT', '/tugas/' + t.id, { ...tugas, berkas: [] })
    expect(isi.has('berkas/' + id)).toBe(false)
    expect(await catatan(id)).toBe(false)
  })
  it('penyimpanan yang sedang bermasalah dicoba lagi, tidak ada file yang tertinggal', async () => {
    const id = await unggah(budi)
    const t = (await budi('POST', '/tugas', { ...tugas, berkas: [id] })).data
    rusak.blob = true
    const catat = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await budi('DELETE', '/tugas/' + t.id)).status).toBe(200)
    expect(catat).toHaveBeenCalled()
    catat.mockRestore()
    expect(await catatan(id)).toBe(true)
    expect((await budi('GET', '/berkas/' + id)).status).toBe(404)
    rusak.blob = false
    await bersihkanSisa()
    expect(isi.has('berkas/' + id)).toBe(false)
    expect(await catatan(id)).toBe(false)
  })
  it('membatasi file yang tidak jadi dipakai', async () => {
    let status = 200
    for (let i = 0; i < 21 && status === 200; i++) ({ status } = await citra('POST', '/berkas/izin', { nama: 'x.png', ukuran: 9 }))
    expect(status).toBe(429)
  })
})
