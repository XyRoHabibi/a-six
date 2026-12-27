import { beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { dariWita, hariKe, rentang, sebutHari, seninDari, tambahHari, tulisHari, wita } from '../bersama/waktu.ts'
import { bacaBerkas } from '../server/berkas.ts'
import { db } from '../server/db.ts'
import { berkas } from '../server/tabel.ts'
import { klien, masukBaru, orang, siapkan, type Klien } from './alat.ts'

let sup: Klien, keti: Klien, adm: Klien, budi: Klien, citra: Klien
beforeAll(async () => {
  await siapkan()
  await orang('superadmin', 'super_admin')
  await orang('20000001', 'keti')
  await orang('20000002', 'admin')
  await orang('20000003')
  await orang('20000004')
  sup = await masukBaru('superadmin')
  keti = await masukBaru('20000001')
  adm = await masukBaru('20000002')
  budi = await masukBaru('20000003')
  citra = await masukBaru('20000004')
})

const besok = tambahHari(wita().tanggal, 1)
const tugasBaru = { nama: 'Latihan graf', matkul: 'diskrit', tanggal: besok, jam: '23:59', deskripsi: '', pribadi: false, berkas: [] as string[] }
const daftar = async (k: Klien) => (await k('GET', '/tugas')).data as any[]
const unggah = (k: Klien, nama = 'soal.pdf', isi: BlobPart = 'isi file') => {
  const f = new FormData()
  f.set('berkas', new File([isi], nama))
  return k('POST', '/berkas', f)
}

describe('waktu WITA', () => {
  it('tanggal dan jam tidak bergantung pada zona komputer', () => {
    expect(wita(new Date('2026-12-27T16:30:00Z'))).toEqual({ tanggal: '2026-12-28', menit: 30 })
    expect(dariWita('2026-12-28', '00:30').toISOString()).toBe('2026-12-27T16:30:00.000Z')
    expect([hariKe('2026-12-28'), hariKe('2026-12-27'), seninDari('2027-01-03')]).toEqual([0, 6, '2026-12-28'])
    expect(tulisHari('2027-04-06')).toBe('Selasa, 6 April')
    expect([rentang('2026-12-21', '2026-12-27'), rentang('2026-12-28', '2027-01-03')]).toEqual(['21–27 Desember', '28 Desember – 3 Januari'])
    expect(sebutHari('2027-01-01', '2026-12-31')).toBe('besok')
  })
})

describe('jadwal tetap', () => {
  const isi = { matkul: 'basis', hari: 1, mulai: 600, selesai: 720, ruang: 'Lab 1', online: false, praktikum: true }
  it('hanya super admin yang bisa mengubah', async () => {
    for (const k of [keti, adm, budi]) {
      expect((await k('PUT', '/jadwal/baru', isi)).status).toBe(403)
      expect((await k('PUT', '/jadwal/semester', { semester: 3 })).status).toBe(403)
      expect((await k('DELETE', '/jadwal/apa-saja')).status).toBe(403)
    }
    expect((await klien()('GET', '/jadwal')).status).toBe(401)
  })
  it('menambah, menolak yang bentrok, mengubah, menghapus', async () => {
    expect((await sup('PUT', '/jadwal/baru', isi)).status).toBe(200)
    expect((await sup('PUT', '/jadwal/baru', { ...isi, matkul: 'orkom', mulai: 700, selesai: 800 })).data.galat).toMatch(/Bentrok dengan Basis Data, Selasa 10\.00–12\.00/)
    expect((await sup('PUT', '/jadwal/baru', { ...isi, matkul: 'orkom', mulai: 720, selesai: 800 })).status).toBe(200)
    expect((await sup('PUT', '/jadwal/baru', { ...isi, hari: 2, selesai: 600 })).data.galat).toMatch(/setelah jam mulai/)
    expect((await sup('PUT', '/jadwal/baru', { ...isi, hari: 2, ruang: ' ' })).data.galat).toMatch(/ruangan/)
    const [a, b] = (await budi('GET', '/jadwal')).data.kuliah
    expect((await sup('PUT', '/jadwal/' + a.id, { ...isi, online: true, dosen: ' Dosen Contoh ' })).status).toBe(200)
    expect((await sup('DELETE', '/jadwal/' + b.id)).status).toBe(200)
    const j = (await budi('GET', '/jadwal')).data
    expect(j.kuliah).toHaveLength(1)
    expect(j.kuliah[0]).toMatchObject({ online: true, ruang: '' })
    expect(j.dosen).toEqual({ basis: 'Dosen Contoh' })
    /* tanpa dosen = tidak berubah, kosong = dihapus, dan jadwal yang gagal tidak ikut mengubah dosen */
    expect((await sup('PUT', '/jadwal/' + a.id, isi)).status).toBe(200)
    expect((await sup('PUT', '/jadwal/tidak-ada', { ...isi, hari: 4, dosen: 'Lain' })).status).toBe(404)
    expect((await budi('GET', '/jadwal')).data.dosen).toEqual({ basis: 'Dosen Contoh' })
    expect((await sup('PUT', '/jadwal/' + a.id, { ...isi, dosen: '' })).status).toBe(200)
    expect((await budi('GET', '/jadwal')).data.dosen).toEqual({})
  })
  it('ganti semester: jadwal lama disimpan dan tidak ikut bentrok', async () => {
    expect((await sup('PUT', '/jadwal/semester', { semester: 9 })).status).toBe(400)
    expect((await budi('GET', '/jadwal')).data.semester).toBe(2)
    expect((await sup('PUT', '/jadwal/baru', { ...isi, matkul: 'statistika', hari: 5 })).status).toBe(409)
    expect((await sup('PUT', '/jadwal/semester', { semester: 3 })).status).toBe(200)
    expect((await budi('GET', '/jadwal')).data).toMatchObject({ semester: 3, kuliah: [] })
    expect((await sup('PUT', '/jadwal/baru', { ...isi, matkul: 'statistika' })).status).toBe(200)
    expect((await budi('GET', '/jadwal')).data.kuliah.map((k: { matkul: string }) => k.matkul)).toEqual(['statistika'])
    expect((await sup('PUT', '/jadwal/semester', { semester: 2 })).status).toBe(200)
    expect((await budi('GET', '/jadwal')).data.kuliah.map((k: { matkul: string }) => k.matkul)).toEqual(['basis'])
  })
})

describe('ujian', () => {
  const u = { matkul: 'basis', jenis: 'uas', tanggal: '2027-06-14', mulai: 480, selesai: 600, ruang: 'U3_04' }
  it('diatur super admin, dilihat sekelas, dan ikut semesternya', async () => {
    for (const k of [keti, adm, budi]) {
      expect((await k('PUT', '/ujian/baru', u)).status).toBe(403)
      expect((await k('DELETE', '/ujian/apa-saja')).status).toBe(403)
    }
    expect((await sup('PUT', '/ujian/baru', u)).status).toBe(200)
    expect((await sup('PUT', '/ujian/baru', { ...u, tanggal: '2027-06-15' })).data.galat).toMatch(/UAS Basis Data sudah ada/)
    expect((await sup('PUT', '/ujian/baru', { ...u, matkul: 'orkom', mulai: 540, selesai: 660 })).data.galat).toMatch(/Bentrok dengan UAS Basis Data, jam 08\.00–10\.00/)
    expect((await sup('PUT', '/ujian/baru', { ...u, matkul: 'orkom', ruang: ' ' })).data.galat).toMatch(/ruangan/)
    expect((await sup('PUT', '/ujian/baru', { ...u, matkul: 'orkom', selesai: 480 })).data.galat).toMatch(/setelah jam mulai/)
    expect((await sup('PUT', '/ujian/baru', { ...u, matkul: 'logika' })).status).toBe(409)
    expect((await sup('PUT', '/ujian/baru', { ...u, matkul: 'orkom', tanggal: '2027-06-10' })).status).toBe(200)
    const L = (await budi('GET', '/jadwal')).data.ujian
    expect(L.map((x: { matkul: string }) => x.matkul)).toEqual(['orkom', 'basis'])
    expect((await sup('PUT', '/ujian/' + L[1].id, { ...u, ruang: 'U4_01' })).status).toBe(200)
    expect((await sup('PUT', '/ujian/tidak-ada', { ...u, matkul: 'aljabar', tanggal: '2027-06-20' })).status).toBe(404)
    expect((await budi('GET', '/jadwal')).data.ujian[1]).toMatchObject({ ruang: 'U4_01', tanggal: '2027-06-14' })
    await sup('PUT', '/jadwal/semester', { semester: 1 })
    expect((await budi('GET', '/jadwal')).data.ujian).toEqual([])
    await sup('PUT', '/jadwal/semester', { semester: 2 })
    for (const x of L) expect((await sup('DELETE', '/ujian/' + x.id)).status).toBe(200)
    expect((await budi('GET', '/jadwal')).data.ujian).toEqual([])
  })
})

describe('info', () => {
  const isi = { isi: 'Kelas pindah', penting: false, matkul: 'basis', tanggal: besok }
  it('ditulis pengurus, dan "baru" dihitung per orang', async () => {
    expect((await budi('POST', '/info', isi)).status).toBe(403)
    expect((await keti('POST', '/info', { ...isi, matkul: null })).status).toBe(400)
    expect((await keti('POST', '/info', isi)).status).toBe(200)
    expect((await adm('POST', '/info', { isi: 'Biasa', penting: true, matkul: null, tanggal: null })).status).toBe(200)
    const b = (await budi('GET', '/info')).data
    expect(b.map((i: any) => [i.isi, i.baru])).toEqual([['Biasa', true], ['Kelas pindah', true]])
    expect(b[1]).toMatchObject({ penulis: { nama: '001', peran: 'keti' }, tanggal: besok })
    expect((await keti('GET', '/info')).data.map((i: any) => i.baru)).toEqual([true, false])
    expect((await budi('POST', '/info/dibaca', { sampai: 'kapan' })).status).toBe(400)
    /* hanya sampai info yang sudah dilihat */
    await budi('POST', '/info/dibaca', { sampai: b[1].dibuat })
    expect((await budi('GET', '/info')).data.map((i: any) => i.baru)).toEqual([true, false])
    await budi('POST', '/info/dibaca', { sampai: b[0].dibuat })
    expect((await budi('GET', '/info')).data.some((i: any) => i.baru)).toBe(false)
    expect((await citra('GET', '/info')).data.every((i: any) => i.baru)).toBe(true)
    /* info penting yang tanggalnya sudah lewat tidak lagi di atas */
    await adm('POST', '/info', { isi: 'Usang', penting: true, matkul: 'basis', tanggal: tambahHari(besok, -3) })
    await adm('POST', '/info', { isi: 'Terbaru', penting: false, matkul: null, tanggal: null })
    expect((await budi('GET', '/info')).data.map((i: any) => i.isi)).toEqual(['Biasa', 'Terbaru', 'Usang', 'Kelas pindah'])
    /* pengurus lain boleh memperbaiki, anggota biasa tidak */
    expect((await budi('PUT', '/info/' + b[1].id, isi)).status).toBe(403)
    expect((await budi('DELETE', '/info/' + b[1].id)).status).toBe(403)
    expect((await adm('PUT', '/info/' + b[1].id, { ...isi, isi: 'Diubah' })).status).toBe(200)
    expect((await sup('DELETE', '/info/' + b[1].id)).status).toBe(200)
    expect((await adm('PUT', '/info/' + b[1].id, isi)).status).toBe(404)
  })
})

describe('catatan', () => {
  it('ditulis pengurus, dibaca semua', async () => {
    expect((await budi('POST', '/catatan/basis', { isi: 'x' })).status).toBe(403)
    expect((await keti('POST', '/catatan/lain', { isi: 'x' })).status).toBe(404)
    expect((await keti('POST', '/catatan/basis', { isi: 'Bawa laptop' })).status).toBe(200)
    const [c] = (await budi('GET', '/catatan')).data
    expect(c).toMatchObject({ matkul: 'basis', isi: 'Bawa laptop', penulis: { nama: '001' } })
    expect((await budi('DELETE', '/catatan/' + c.id)).status).toBe(403)
    expect((await adm('PUT', '/catatan/' + c.id, { isi: 'Bawa charger' })).status).toBe(200)
    expect((await adm('DELETE', '/catatan/' + c.id)).status).toBe(200)
    expect((await budi('GET', '/catatan')).data).toEqual([])
  })
})

describe('tugas', () => {
  it('tugas sekelas dari pengurus muncul di semua, tanda selesai masing-masing', async () => {
    expect((await budi('POST', '/tugas', tugasBaru)).status).toBe(403)
    const { id } = (await keti('POST', '/tugas', tugasBaru)).data
    expect((await daftar(budi)).find((t) => t.id === id)).toMatchObject({ pribadi: false, selesai: false, batas: dariWita(besok, '23:59').toISOString(), penulis: { nama: '001' } })
    expect((await budi('PUT', `/tugas/${id}/selesai`, { selesai: true })).status).toBe(200)
    expect((await budi('PUT', `/tugas/${id}/selesai`, { selesai: true })).status).toBe(200)
    expect((await daftar(budi)).find((t) => t.id === id).selesai).toBe(true)
    expect((await daftar(citra)).find((t) => t.id === id).selesai).toBe(false)
    await budi('PUT', `/tugas/${id}/selesai`, { selesai: false })
    expect((await daftar(budi)).find((t) => t.id === id).selesai).toBe(false)
    expect((await budi('PUT', '/tugas/' + id, tugasBaru)).status).toBe(403)
    expect((await budi('DELETE', '/tugas/' + id)).status).toBe(403)
    expect((await adm('PUT', '/tugas/' + id, { ...tugasBaru, nama: 'Diubah admin', matkul: null })).status).toBe(200)
    expect((await adm('DELETE', '/tugas/' + id)).status).toBe(200)
    expect((await daftar(budi)).some((t) => t.id === id)).toBe(false)
  })
  it('tugas pribadi tidak terlihat siapa pun, termasuk super admin', async () => {
    const { id } = (await budi('POST', '/tugas', { ...tugasBaru, nama: 'Rahasia', pribadi: true })).data
    expect((await daftar(budi)).some((t) => t.id === id && t.pribadi)).toBe(true)
    for (const k of [sup, keti, adm, citra]) {
      expect((await daftar(k)).some((t) => t.id === id)).toBe(false)
      expect((await k('PUT', '/tugas/' + id, tugasBaru)).status).toBe(404)
      expect((await k('DELETE', '/tugas/' + id)).status).toBe(404)
      expect((await k('PUT', `/tugas/${id}/selesai`, { selesai: true })).status).toBe(404)
    }
    /* mengubah tidak bisa menjadikannya tugas sekelas */
    expect((await budi('PUT', '/tugas/' + id, { ...tugasBaru, nama: 'Masih rahasia' })).status).toBe(200)
    expect((await daftar(citra)).some((t) => t.id === id)).toBe(false)
  })
  it('isian yang salah ditolak', async () => {
    const coba = async (b: object) => (await keti('POST', '/tugas', { ...tugasBaru, ...b })).data.galat
    expect(await coba({ nama: ' ' })).toMatch(/nama tugas/)
    expect(await coba({ tanggal: '2026-02-30' })).toMatch(/tanggal/)
    expect(await coba({ jam: '25:00' })).toMatch(/jam/)
    expect(await coba({ tanggal: '2026-01-01' })).toMatch(/sudah lewat/)
  })
  it('lampiran mengikuti izin tugasnya dan ikut terhapus', async () => {
    const f = (await unggah(budi, 'catatan "a".pdf')).data
    /* di komputer sendiri tidak ada tautan langsung, jadi filenya lewat server */
    expect((await budi('POST', '/berkas/izin', { nama: 'a.pdf', ukuran: 5 })).data.kirimKe).toBeNull()
    expect((await citra('GET', '/berkas/' + f.id)).status).toBe(404)
    /* file orang lain tidak bisa dipasang ke tugas sendiri */
    expect((await citra('POST', '/tugas', { ...tugasBaru, pribadi: true, berkas: [f.id] })).data.galat).toMatch(/file yang hilang/)
    const { id } = (await budi('POST', '/tugas', { ...tugasBaru, pribadi: true, berkas: [f.id] })).data
    for (const k of [sup, citra]) expect((await k('GET', '/berkas/' + f.id)).status).toBe(404)
    const h = await budi('GET', '/berkas/' + f.id)
    expect(await h.r.text()).toBe('isi file')
    expect(h.r.headers.get('content-type')).toBe('application/pdf')
    /* halaman web tidak pernah dibuka di dalam aplikasi */
    const web = (await unggah(keti, 'jahat.html', '<script>1</script>')).data
    const { id: umum } = (await keti('POST', '/tugas', { ...tugasBaru, berkas: [web.id] })).data
    const w = await citra('GET', '/berkas/' + web.id)
    expect(w.r.headers.get('content-type')).toBe('application/octet-stream')
    expect(w.r.headers.get('content-disposition')).toMatch(/^attachment/)
    /* dilepas saat diubah, dan terhapus bersama tugasnya */
    expect((await adm('PUT', '/tugas/' + umum, tugasBaru)).status).toBe(200)
    expect((await citra('GET', '/berkas/' + web.id)).status).toBe(404)
    expect(await bacaBerkas(web.id)).toBeNull()
    await budi('DELETE', '/tugas/' + id)
    expect(await bacaBerkas(f.id)).toBeNull()
    expect(await db.select().from(berkas).where(eq(berkas.id, f.id))).toHaveLength(0)
  })
  it('file kosong dan terlalu besar ditolak', async () => {
    expect((await unggah(budi, 'a.txt', '')).status).toBe(400)
    expect((await unggah(budi, 'besar.zip', new Uint8Array(10 * 1024 * 1024 + 1))).status).toBe(413)
  })
})
