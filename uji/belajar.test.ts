import { beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { tambahHari, wita } from '../bersama/waktu.ts'
import { bacaBerkas } from '../server/berkas.ts'
import { db } from '../server/db.ts'
import { klien, masukBaru, orang, siapkan, type Klien } from './alat.ts'

let sup: Klien, keti: Klien, budi: Klien, citra: Klien
const id: Record<string, string> = {}
beforeAll(async () => {
  await siapkan()
  await orang('superadmin', 'super_admin')
  await orang('30000001', 'keti')
  await orang('30000002')
  await orang('30000003')
  sup = await masukBaru('superadmin')
  keti = await masukBaru('30000001')
  budi = await masukBaru('30000002')
  citra = await masukBaru('30000003')
  for (const a of (await keti('GET', '/anggota')).data) id[a.nim ?? 'super'] = a.id
})
const kini = wita().tanggal
const unggah = async (k: Klien, nama = 'slide.pdf') => {
  const f = new FormData()
  f.set('berkas', new File(['isi'], nama))
  return (await k('POST', '/berkas', f)).data.id as string
}

it('semua rute butuh akun', async () => {
  for (const r of ['/lab', '/absen', '/materi', '/kelompok']) expect((await klien()('GET', r)).status).toBe(401)
})

describe('lab', () => {
  const m = { matkul: 'basis', nomor: 1, judul: 'ERD', jumlah: 4, tanggal: kini, jam: '20:00' }
  it('modul ditulis pengurus, tandanya milik masing-masing', async () => {
    expect((await budi('PUT', '/lab/baru', m)).status).toBe(403)
    expect((await keti('PUT', '/lab/baru', { ...m, matkul: 'diskrit' })).data.galat).toMatch(/tidak punya lab/)
    expect((await keti('PUT', '/lab/baru', { ...m, nomor: null })).data.galat).toMatch(/nomor modul/)
    expect((await keti('PUT', '/lab/baru', m)).status).toBe(200)
    expect((await keti('PUT', '/lab/baru', m)).data.galat).toMatch(/Modul 1 Basis Data sudah ada/)
    const [x] = (await budi('GET', '/lab')).data
    expect(x).toMatchObject({ judul: 'ERD', tanda: [0, 0, 0, 0] })
    expect((await budi('PUT', `/lab/${x.id}/2`, { status: 2 })).status).toBe(200)
    expect((await budi('PUT', `/lab/${x.id}/2`, { status: 3 })).status).toBe(200)
    expect((await budi('PUT', `/lab/${x.id}/4`, { status: 1 })).status).toBe(200)
    expect((await budi('PUT', `/lab/${x.id}/5`, { status: 1 })).status).toBe(404)
    expect((await budi('PUT', `/lab/${x.id}/1`, { status: 9 })).status).toBe(400)
    expect((await budi('GET', '/lab')).data[0].tanda).toEqual([0, 3, 0, 1])
    expect((await citra('GET', '/lab')).data[0].tanda).toEqual([0, 0, 0, 0])
    await budi('PUT', `/lab/${x.id}/2`, { status: 0 })
    /* mengubah modul tidak menghilangkan tanda */
    expect((await keti('PUT', '/lab/' + x.id, { ...m, judul: 'ERD lanjut', tanggal: null })).status).toBe(200)
    expect((await budi('GET', '/lab')).data[0]).toMatchObject({ judul: 'ERD lanjut', batasVideo: null, tanda: [0, 0, 0, 1] })
    expect((await budi('DELETE', '/lab/' + x.id)).status).toBe(403)
    expect((await keti('DELETE', '/lab/' + x.id)).status).toBe(200)
    expect((await budi('GET', '/lab')).data).toEqual([])
  })
  it('yang 4 SKS punya lab, dan modulnya ikut semesternya', async () => {
    const k = { hari: 0, mulai: 480, selesai: 600, ruang: 'Lab 2', online: false, praktikum: true }
    const baru = async (matkul: string) => (await keti('PUT', '/lab/baru', { ...m, matkul })).status
    expect(await baru('jaringan')).toBe(400)
    await sup('PUT', '/jadwal/semester', { semester: 3 })
    expect(await baru('jaringan')).toBe(200)
    expect(await baru('statistika')).toBe(400)
    expect(await baru('basis')).toBe(400)
    expect((await budi('GET', '/lab')).data).toHaveLength(1)
    /* tanda praktikum hanya berlaku untuk yang punya lab */
    await sup('PUT', '/jadwal/baru', { ...k, matkul: 'jaringan' })
    await sup('PUT', '/jadwal/baru', { ...k, matkul: 'statistika', hari: 1 })
    expect((await budi('GET', '/jadwal')).data.kuliah.map((x: { praktikum: boolean }) => x.praktikum)).toEqual([true, false])
    await sup('PUT', '/jadwal/semester', { semester: 8 })
    expect(await baru('skripsi')).toBe(400)
    await sup('PUT', '/jadwal/semester', { semester: 2 })
    expect((await budi('GET', '/lab')).data).toEqual([])
  })
})

describe('absen', () => {
  const a = { matkul: 'aljabar', tanggal: kini, alasan: 'izin', keterangan: 'acara' }
  it('catatan hanya terlihat dan bisa diubah pemiliknya', async () => {
    expect((await budi('PUT', '/absen/baru', a)).status).toBe(200)
    expect((await budi('PUT', '/absen/baru', a)).data.galat).toMatch(/sudah dicatat/)
    expect((await budi('PUT', '/absen/baru', { ...a, tanggal: tambahHari(kini, 1) })).data.galat).toMatch(/belum lewat/)
    expect((await budi('PUT', '/absen/baru', { ...a, alasan: '' })).data.galat).toMatch(/alasannya/)
    const [x] = (await budi('GET', '/absen')).data.catatan
    for (const k of [sup, keti, citra]) {
      expect((await k('GET', '/absen')).data.catatan).toEqual([])
      expect((await k('PUT', '/absen/' + x.id, a)).status).toBe(404)
      await k('DELETE', '/absen/' + x.id)
    }
    expect((await budi('GET', '/absen')).data.catatan).toHaveLength(1)
    expect((await budi('PUT', '/absen/' + x.id, { ...a, alasan: 'sakit' })).status).toBe(200)
    expect((await budi('DELETE', '/absen/' + x.id)).status).toBe(200)
    expect((await budi('GET', '/absen')).data.catatan).toEqual([])
  })
  it('aturan sekelas dari pengurus, aturan sendiri hanya untuk sendiri', async () => {
    const r = { jatah: 3, dihitung: ['alpa', 'izin', 'izin'], catatan: '', sekelas: true }
    expect((await budi('PUT', '/absen/aturan/basis', r)).status).toBe(403)
    expect((await keti('PUT', '/absen/aturan/basis', r)).status).toBe(200)
    expect((await keti('PUT', '/absen/aturan/basis', { ...r, jatah: 4 })).status).toBe(200)
    expect((await budi('PUT', '/absen/aturan/basis', { ...r, jatah: 2, sekelas: false })).status).toBe(200)
    expect((await budi('PUT', '/absen/aturan/basis', { ...r, jatah: 1, sekelas: false })).status).toBe(200)
    expect((await budi('GET', '/absen')).data).toMatchObject({ sekelas: { basis: { jatah: 4, dihitung: ['izin', 'alpa'] } }, sendiri: { basis: { jatah: 1 } } })
    expect((await citra('GET', '/absen')).data).toMatchObject({ sekelas: { basis: { jatah: 4 } }, sendiri: {} })
    await budi('DELETE', '/absen/aturan/basis')
    expect((await budi('GET', '/absen')).data).toMatchObject({ sekelas: { basis: { jatah: 4 } }, sendiri: {} })
  })
})

describe('materi', () => {
  const m = { judul: 'Slide 1', matkul: 'basis', tautan: '', catatan: '', berkas: [] as string[] }
  it('ditambah pengurus, dibuka sekelas, dan filenya ikut terhapus', async () => {
    const f = await unggah(keti)
    expect((await budi('POST', '/materi', { ...m, tautan: 'https://contoh.test' })).status).toBe(403)
    expect((await keti('POST', '/materi', m)).data.galat).toMatch(/file atau tautan/)
    expect((await keti('POST', '/materi', { ...m, tautan: 'javascript:alert(1)' })).data.galat).toMatch(/Tautannya belum benar/)
    const { id: mid } = (await keti('POST', '/materi', { ...m, tautan: 'contoh.test/a', berkas: [f] })).data
    const [x] = (await budi('GET', '/materi')).data
    expect(x).toMatchObject({ baru: true, tautan: 'https://contoh.test/a', berkas: [{ id: f, nama: 'slide.pdf' }] })
    expect((await keti('GET', '/materi')).data[0].baru).toBe(false)
    expect((await budi('GET', '/berkas/' + f)).status).toBe(200)
    await budi('POST', '/materi/dibaca', { sampai: x.dibuat })
    expect((await budi('GET', '/materi')).data[0].baru).toBe(false)
    /* pembersihan file sisa tidak menyentuh file yang sudah dipakai */
    await db.execute(sql`update berkas set dibuat = now() - interval '3 days'`)
    await unggah(keti, 'lain.pdf')
    expect((await budi('GET', '/berkas/' + f)).status).toBe(200)
    /* satu file tidak bisa dipakai dua kali */
    expect((await keti('POST', '/materi', { ...m, berkas: [f] })).status).toBe(400)
    expect((await budi('DELETE', '/materi/' + mid)).status).toBe(403)
    expect((await sup('DELETE', '/materi/' + mid)).status).toBe(200)
    expect(await bacaBerkas(f)).toBeNull()
  })
})

describe('kelompok', () => {
  it('dibagi pengurus, isinya diperiksa', async () => {
    const [a, b, c] = [id['30000001']!, id['30000002']!, id['30000003']!]
    const k = { nama: 'Makalah', matkul: 'basis', kelompok: [{ ketua: b, anggota: [a, b] }, { ketua: null, anggota: [c] }] }
    const salah = async (g: object[]) => (await keti('PUT', '/kelompok/baru', { ...k, kelompok: g })).data.galat
    expect((await budi('PUT', '/kelompok/baru', k)).status).toBe(403)
    expect(await salah([{ ketua: null, anggota: [a] }, { ketua: null, anggota: [] }])).toMatch(/Kelompok 2 masih kosong/)
    expect(await salah([{ ketua: null, anggota: [a] }, { ketua: null, anggota: [a] }])).toMatch(/dua kelompok/)
    expect(await salah([{ ketua: c, anggota: [a] }, { ketua: null, anggota: [c] }])).toMatch(/Ketua/)
    expect(await salah([{ ketua: null, anggota: [a] }, { ketua: null, anggota: [id.super!] }])).toMatch(/tidak di kelas/)
    const { id: kid } = (await keti('PUT', '/kelompok/baru', k)).data
    expect((await citra('GET', '/kelompok')).data).toMatchObject([{ id: kid, nama: 'Makalah', kelompok: k.kelompok, penulis: { peran: 'keti' } }])
    expect((await sup('PUT', '/kelompok/' + kid, { ...k, nama: 'Baru', matkul: null })).status).toBe(200)
    expect((await budi('DELETE', '/kelompok/' + kid)).status).toBe(403)
    expect((await keti('DELETE', '/kelompok/' + kid)).status).toBe(200)
    expect((await keti('PUT', '/kelompok/' + kid, k)).status).toBe(404)
  })
})
