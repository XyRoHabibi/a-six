import { beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { rapikanTautan, tanggalSah } from '../bersama/aturan.ts'
import { db, migrasi } from '../server/db.ts'
import { buatSandiAwal, pasangSandiKelas } from '../server/login.ts'
import { akun, anggota, sesi } from '../server/tabel.ts'
import { klien, masukBaru, orang } from './alat.ts'

beforeAll(async () => {
  await migrasi()
  await orang('superadmin', 'super_admin')
  await orang('20000001', 'keti', 0)
  await orang('20000002', 'admin', 1)
  await orang('20000003', 'anggota', 2)
  await orang('20000004', 'anggota', 3)
  await orang('20000005', 'anggota', 4)
})

describe('masuk pertama kali', () => {
  it('sandi awal wajib diganti sebelum bisa membuka data kelas', async () => {
    const awal = await buatSandiAwal('20000003')
    const k = klien()
    const h = await k('POST', '/masuk', { nim: '20000003', sandi: awal })
    expect(h.status).toBe(200)
    expect(h.cookie.join()).toMatch(/HttpOnly/i)
    expect((await k('GET', '/saya')).data).toMatchObject({ nim: '20000003', sandiAwal: true })
    expect((await k('GET', '/anggota')).status).toBe(403)
    expect((await k('PUT', '/saya/avatar', { avatar: 9 })).status).toBe(403)
    expect((await k('POST', '/saya/sandi', { lama: awal, baru: awal })).status).toBe(403)
    expect((await k('POST', '/saya/sandi-pertama', { baru: 'pendek' })).data.galat).toMatch(/8 karakter/)
    expect((await k('POST', '/saya/sandi-pertama', { baru: '20000003' })).data.galat).toMatch(/NIM/)
    expect((await k('POST', '/saya/sandi-pertama', { baru: awal })).data.galat).toMatch(/berbeda/)
    expect((await k('POST', '/saya/sandi-pertama', { baru: 'sandi-panjang-1' })).status).toBe(200)
    expect((await k('GET', '/saya')).data.sandiAwal).toBe(false)
    expect((await k('GET', '/anggota')).status).toBe(200)
    expect((await k('POST', '/saya/sandi-pertama', { baru: 'sandi-lain-99' })).status).toBe(409)
    expect((await klien()('POST', '/masuk', { nim: '20000003', sandi: awal })).status).toBe(401)
    expect((await klien()('POST', '/masuk', { nim: '20000003', sandi: 'sandi-panjang-1' })).status).toBe(200)
    const [a] = await db.select().from(akun).where(eq(akun.userId, '20000003'))
    expect(a!.password).not.toContain('sandi-panjang')
  })
  it('super admin yang memakai sandi awal juga harus menggantinya dulu', async () => {
    const k = klien()
    await k('POST', '/masuk', { nim: 'superadmin', sandi: await buatSandiAwal('superadmin') })
    expect((await k('GET', '/akun')).status).toBe(403)
  })
  it('sandi awal yang lewat waktu ditolak', async () => {
    const awal = await buatSandiAwal('20000004')
    await db.update(anggota).set({ sandiAwalSampai: new Date(Date.now() - 1000) }).where(eq(anggota.id, '20000004'))
    expect((await klien()('POST', '/masuk', { nim: '20000004', sandi: awal })).data.galat).toMatch(/tidak berlaku/)
  })
  it('jawaban untuk NIM yang tidak ada sama dengan sandi salah', async () => {
    const a = await klien()('POST', '/masuk', { nim: '99999999', sandi: 'salah-salah' })
    const b = await klien()('POST', '/masuk', { nim: '20000004', sandi: 'salah-salah' })
    expect([a.status, a.data]).toEqual([b.status, b.data])
  })
  it('sandi awal baru mengeluarkan semua perangkat dan mematikan sandi lama', async () => {
    const lama = await masukBaru('20000004')
    await buatSandiAwal('20000004')
    expect((await lama('GET', '/saya')).status).toBe(401)
    expect((await klien()('POST', '/masuk', { nim: '20000004', sandi: 'sandi-panjang-1' })).status).toBe(401)
  })
  it('membatasi tebakan', async () => {
    const k = klien()
    const s: number[] = []
    for (let i = 0; i < 10; i++) s.push((await k('POST', '/masuk', { nim: '20000005', sandi: 'salah' + i })).status)
    expect(s.slice(0, 8)).toEqual(Array(8).fill(401))
    expect(s.slice(8)).toEqual([429, 429])
  })
})

describe('izin', () => {
  it('tanpa masuk tidak ada data yang keluar', async () => {
    for (const j of ['/saya', '/anggota', '/akun']) expect((await klien()('GET', j)).status).toBe(401)
  })
  it('permintaan dari situs lain ditolak', async () => {
    for (const asal of ['http://jahat.test', null])
      expect((await klien(asal)('POST', '/masuk', { nim: '20000003', sandi: 'sandi-panjang-1' })).status).toBe(403)
  })
  it('hanya super admin yang bisa menyentuh akun', async () => {
    for (const nim of ['20000001', '20000002', '20000003']) {
      const k = await masukBaru(nim)
      expect((await k('GET', '/akun')).status).toBe(403)
      expect((await k('POST', '/akun', { nama: 'X', panggilan: 'X', nim: '30000001', peran: 'super_admin' })).status).toBe(403)
      expect((await k('PUT', '/akun/' + nim, { nama: 'X', panggilan: 'X', nim, peran: 'super_admin', aktif: true })).status).toBe(403)
      expect((await k('POST', '/akun/superadmin/sandi')).status).toBe(403)
    }
  })
  it('profil sendiri tidak bisa dipakai menaikkan peran', async () => {
    const k = await masukBaru('20000003')
    const h = await k('PUT', '/saya', { tanggalLahir: '2006-04-03', tentang: ' halo ', fokus: ['Web'], tautan: [{ jenis: 'github', url: '@nama' }], peran: 'super_admin' })
    expect(h.status).toBe(200)
    const s = (await k('GET', '/saya')).data
    expect(s).toMatchObject({ peran: 'anggota', tentang: 'halo', tanggalLahir: '2006-04-03', tautan: [{ jenis: 'github', url: 'https://github.com/nama' }] })
  })
  it('teman hanya melihat tanggal dan bulan lahir', async () => {
    const k = await masukBaru('20000002')
    const h = await k('GET', '/anggota')
    expect(h.data.find((a: any) => a.nim === '20000003').ultah).toBe('04-03')
    expect(JSON.stringify(h.data)).not.toContain('2006')
  })
  it('satu avatar hanya untuk satu orang', async () => {
    const k = await masukBaru('20000003')
    expect((await k('PUT', '/saya/avatar', { avatar: 1 })).status).toBe(409)
    expect((await k('PUT', '/saya/avatar', { avatar: 9 })).status).toBe(200)
    /* dua orang memilih gaya yang sama bersamaan: hanya satu yang dapat */
    const dua = await Promise.all([await masukBaru('20000004'), await masukBaru('20000001')].map((x) => x('PUT', '/saya/avatar', { avatar: 15 })))
    expect(dua.map((x) => x.status).sort()).toEqual([200, 409])
  })
  it('ganti sandi butuh sandi lama', async () => {
    const k = await masukBaru('20000003')
    expect((await k('POST', '/saya/sandi', { lama: 'keliru-keliru', baru: 'sandi-baru-77' })).status).toBe(400)
    expect((await k('POST', '/saya/sandi', { lama: 'sandi-panjang-1', baru: 'sandi-baru-77' })).status).toBe(200)
    expect((await k('GET', '/saya')).status).toBe(200)
    expect(await db.select().from(sesi).where(eq(sesi.userId, '20000003'))).toHaveLength(1)
  })
  it('keluar benar-benar mengakhiri sesi', async () => {
    const k = await masukBaru('20000003')
    await k('POST', '/keluar')
    expect((await k('GET', '/saya')).status).toBe(401)
    expect(await db.select().from(sesi).where(eq(sesi.userId, '20000003'))).toHaveLength(0)
  })
})

describe('super admin', () => {
  it('menambah anggota, membuat sandi awal, mengubah NIM, lalu menonaktifkan', async () => {
    const s = await masukBaru('superadmin')
    const baru = { nama: 'Orang Baru', panggilan: 'Baru', nim: '30000001', peran: 'anggota' }
    expect((await s('POST', '/akun/20000001/sandi')).data.galat).toMatch(/awal kelas dulu/)
    await pasangSandiKelas('awal-kelas-1')
    const { id } = (await s('POST', '/akun', baru)).data
    expect((await s('GET', '/akun')).data.find((x: any) => x.id === id).avatar).toBeNull()
    expect((await s('POST', '/akun', baru)).data.galat).toMatch(/NIM ini sudah dipakai/)
    const sandi = 'awal-kelas-1'
    const k = klien()
    expect((await k('POST', '/masuk', { nim: '30000001', sandi })).status).toBe(200)
    expect((await s('GET', '/akun')).data.find((x: any) => x.id === id).sudahMasuk).toBe(false)
    expect((await k('POST', '/saya/sandi-pertama', { baru: 'sandi-panjang-1' })).status).toBe(200)
    expect((await s('GET', '/akun')).data.find((x: any) => x.id === id).sudahMasuk).toBe(true)
    expect((await s('POST', '/akun/superadmin/sandi')).status).toBe(409)
    expect((await s('PUT', '/akun/' + id, { ...baru, nim: '30000002', peran: 'admin', aktif: true })).status).toBe(200)
    expect((await k('GET', '/saya')).data).toMatchObject({ nim: '30000002', peran: 'admin', surel: '30000002@student.umi.ac.id' })
    expect((await klien()('POST', '/masuk', { nim: '30000002', sandi: 'sandi-panjang-1' })).status).toBe(200)
    expect((await k('PUT', '/saya/avatar', { avatar: 20 })).status).toBe(200)
    expect((await s('PUT', '/akun/' + id, { ...baru, nim: '30000002', aktif: false })).status).toBe(200)
    expect((await (await masukBaru('20000002'))('PUT', '/saya/avatar', { avatar: 20 })).status).toBe(200)
    expect((await s('PUT', '/saya/avatar', { avatar: 21 })).status).toBe(403)
    expect((await k('GET', '/saya')).status).toBe(401)
    expect((await klien()('POST', '/masuk', { nim: '30000002', sandi: 'sandi-panjang-1' })).data.galat).toMatch(/dinonaktifkan/)
  })
  it('satu sandi awal untuk semua anggota, kecuali yang sudah punya sandi sendiri', async () => {
    const s = await masukBaru('superadmin')
    for (const nim of ['40000001', '40000002', '40000003', '40000004']) await orang(nim)
    await buatSandiAwal('40000002')
    const sudah = await masukBaru('40000003')
    await db.update(anggota).set({ aktif: false }).where(eq(anggota.id, '40000004'))
    expect((await sudah('PUT', '/akun/sandi-awal', { sandi: 'kelas-a6-2026' })).status).toBe(403)
    expect((await sudah('GET', '/akun/sandi-awal')).status).toBe(403)
    expect((await s('PUT', '/akun/sandi-awal', { sandi: 'pendek' })).status).toBe(400)
    expect((await s('PUT', '/akun/sandi-awal', { sandi: 'kelas-a6-2026' })).data.jumlah).toBeGreaterThanOrEqual(2)
    expect((await s('GET', '/akun/sandi-awal')).data.sandi).toBe('kelas-a6-2026')
    expect((await s('GET', '/saya')).data.sandiAwal).toBe(false)
    expect((await sudah('GET', '/saya')).data.sandiAwal).toBe(false)
    for (const nim of ['40000003', '40000004', 'superadmin']) expect((await klien()('POST', '/masuk', { nim, sandi: 'kelas-a6-2026' })).status).toBe(401)
    const k = klien()
    for (const nim of ['40000002', '40000001']) expect((await k('POST', '/masuk', { nim, sandi: 'kelas-a6-2026' })).status).toBe(200)
    expect((await k('GET', '/anggota')).status).toBe(403)
    expect((await k('POST', '/saya/sandi-pertama', { baru: 'kelas-a6-2026' })).data.galat).toMatch(/berbeda/)
    const jadiSuper = { nama: 'X', panggilan: 'X', nim: '40000001', peran: 'super_admin', aktif: true }
    expect((await s('PUT', '/akun/40000001', jadiSuper)).data.galat).toMatch(/sendiri dulu/)
    expect((await k('POST', '/saya/sandi-pertama', { baru: 'punya-saya-1' })).status).toBe(200)
    expect((await k('POST', '/saya/sandi', { lama: 'punya-saya-1', baru: 'kelas-a6-2026' })).data.galat).toMatch(/awal kelas/)
    /* lupa kata sandi: kembali ke sandi awal kelas */
    expect((await s('POST', '/akun/40000001/sandi')).data.sandi).toBe('kelas-a6-2026')
    expect((await k('GET', '/saya')).status).toBe(401)
    expect((await klien()('POST', '/masuk', { nim: '40000001', sandi: 'kelas-a6-2026' })).status).toBe(200)
  })
  it('super admin terakhir tidak bisa hilang', async () => {
    const s = await masukBaru('superadmin')
    const d = { nama: 'Super admin', panggilan: 'Super', aktif: true }
    expect((await s('PUT', '/akun/superadmin', { ...d, peran: 'anggota' })).status).toBe(409)
    expect((await s('PUT', '/akun/superadmin', { ...d, peran: 'super_admin', aktif: false })).status).toBe(409)
    expect((await s('PUT', '/akun/superadmin', { ...d, peran: 'super_admin' })).status).toBe(200)
  })
})

describe('aturan isian', () => {
  it('tautan', () => {
    expect(rapikanTautan('web', 'javascript:alert(1)')).toBeNull()
    expect(rapikanTautan('github', 'https://github.com.jahat.test/x')).toBeNull()
    expect(rapikanTautan('instagram', '@asix_infinity26')).toBe('https://www.instagram.com/asix_infinity26')
    expect(rapikanTautan('web', 'contoh.com')).toBe('https://contoh.com/')
  })
  it('tanggal', () => {
    expect(tanggalSah('2006-02-30')).toBe(false)
    expect(tanggalSah('2024-02-29')).toBe(false)
    expect(tanggalSah('2004-02-29')).toBe(true)
  })
})
