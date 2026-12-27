import { existsSync, readFileSync } from 'node:fs'
import { createECDH, createPublicKey, createVerify, randomBytes } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { alamatPengirim } from '../bersama/aturan.ts'
import { dariWita, hariKe, tambahHari, wita } from '../bersama/waktu.ts'
import { api } from '../server/api.ts'
import { db } from '../server/db.ts'
import { anggota, perangkat } from '../server/tabel.ts'
import { klien, masukBaru, orang, siapkan, type Klien } from './alat.ts'

/* tidak ada yang benar-benar dikirim ke luar */
const kiriman: { ke: string; judul: string; isi: string; buka: string }[] = []
const gagal = new Map<string, number>()
vi.mock('web-push', () => ({
  sendNotification: async (l: { endpoint: string }, isi: string) => {
    const status = gagal.get(l.endpoint)
    if (status) throw Object.assign(new Error('gagal'), { statusCode: status })
    const { judul, isi: teks, ke } = JSON.parse(isi)
    kiriman.push({ ke: l.endpoint.split('/').pop()!, judul, isi: teks, buka: ke })
  },
}))

const kunciBrowser = () => {
  const e = createECDH('prime256v1')
  return { p256dh: e.generateKeys().toString('base64url'), auth: randomBytes(16).toString('base64url') }
}
const alamat = (n: string) => `https://fcm.googleapis.com/fcm/send/${n}`
const daftar = (k: Klien, n: string) => k('PUT', '/notifikasi/perangkat', { endpoint: alamat(n), keys: kunciBrowser() })
const penerima = () => kiriman.map((x) => x.ke).sort()

let sup: Klien, keti: Klien, budi: Klien, citra: Klien
const hariIni = wita().tanggal
const besok = tambahHari(hariIni, 1)
beforeAll(async () => {
  await siapkan()
  await orang('superadmin', 'super_admin')
  await orang('50000001', 'keti')
  await orang('50000002')
  await orang('50000003')
  sup = await masukBaru('superadmin')
  keti = await masukBaru('50000001')
  budi = await masukBaru('50000002')
  citra = await masukBaru('50000003')
  for (const [k, n] of [[keti, 'keti'], [budi, 'budi'], [citra, 'citra']] as const) expect((await daftar(k, n)).status).toBe(200)
})
beforeEach(() => void (kiriman.length = 0))
afterAll(() => void vi.useRealTimers())

describe('perangkat', () => {
  it('hanya menerima alamat layanan notifikasi browser', () => {
    for (const a of [alamat('x'), 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-pn1p.notify.windows.com/w/?token=x']) expect(alamatPengirim(a)).toBe(true)
    for (const a of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.jahat.test/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'https://jahatnotify.windows.com/x', 'bukan alamat']) expect(alamatPengirim(a)).toBe(false)
  })
  it('perlu masuk, dan isiannya diperiksa', async () => {
    expect((await daftar(klien(), 'x')).status).toBe(401)
    expect((await budi('PUT', '/notifikasi/perangkat', { endpoint: 'https://localhost/x', keys: kunciBrowser() })).status).toBe(400)
    expect((await budi('GET', '/notifikasi')).data).toEqual({ kunci: 'uji', apk: true, mati: [], diSini: true })
    expect((await sup('GET', '/notifikasi')).data.diSini).toBe(false)
    expect((await sup('POST', '/notifikasi/coba')).status).toBe(409)
  })
  it('contoh hanya sampai ke perangkat sendiri', async () => {
    expect((await budi('POST', '/notifikasi/coba')).status).toBe(200)
    expect(penerima()).toEqual(['budi'])
  })
})

describe('aplikasi Android', () => {
  const fid = 'cUjiPemasangan_ABC-123'
  let kirim: { url: string; tanda: string | null; isi: any }[] = []
  let masuk = 0
  let jawab: () => Response = () => Response.json({ name: 'ok' })
  beforeAll(() => {
    vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
      if (url === 'https://oauth2.googleapis.com/token') {
        masuk++
        const [a, b, c] = new URLSearchParams(String(o.body)).get('assertion')!.split('.')
        const publik = createPublicKey(JSON.parse(process.env.FIREBASE_KUNCI!).private_key)
        expect(createVerify('RSA-SHA256').update(`${a}.${b}`).verify(publik, c!, 'base64url')).toBe(true)
        expect(JSON.parse(Buffer.from(b!, 'base64url').toString())).toMatchObject({ iss: 'pengirim@uji.test', scope: 'https://www.googleapis.com/auth/firebase.messaging' })
        return Response.json({ access_token: 'tanda-uji', expires_in: 3600 })
      }
      kirim.push({ url, tanda: new Headers(o.headers).get('authorization'), isi: JSON.parse(String(o.body)) })
      return jawab()
    })
  })
  afterAll(() => void vi.unstubAllGlobals())
  const alamatBudi = async () => (await db.select().from(perangkat)).map((p) => p.endpoint).filter((e) => e === 'fcm:' + fid || e === alamat('budi'))
  it('mendaftar menggantikan perangkat lama di sesi itu, dan isiannya diperiksa', async () => {
    expect((await klien()('PUT', '/notifikasi/hp', { fid })).status).toBe(401)
    for (const f of ['', 'pendek', 'ada spasi di dalam nomornya', '../' + fid]) expect((await budi('PUT', '/notifikasi/hp', { fid: f })).status).toBe(400)
    expect((await budi('PUT', '/notifikasi/hp', { fid })).status).toBe(200)
    expect(await alamatBudi()).toEqual(['fcm:' + fid])
    expect((await budi('GET', '/notifikasi')).data.diSini).toBe(true)
  })
  it('info sampai lewat Firebase, dan browser tetap lewat jalurnya', async () => {
    await keti('POST', '/info', { isi: 'Bawa laptop.', penting: false, matkul: null, tanggal: null })
    expect(penerima()).toEqual(['citra'])
    expect(kirim).toHaveLength(1)
    expect(kirim[0]).toMatchObject({
      url: 'https://fcm.googleapis.com/v1/projects/proyek-uji/messages:send', tanda: 'Bearer tanda-uji',
      isi: { message: { fid, data: { isi: 'Bawa laptop.', ke: '/info', gambar: '/aset/i-info.webp', warna: '#e07a3c' }, android: { priority: 'HIGH' } } },
    })
    expect(kirim[0]!.isi.message.notification).toBeUndefined()
    expect((await budi('POST', '/notifikasi/coba')).status).toBe(200)
    expect(kirim).toHaveLength(2)
    expect(masuk).toBe(1)
  })
  it('gambarnya mengikuti mata kuliahnya, dan semua gambarnya ada', async () => {
    await keti('POST', '/info', { isi: 'Bawa modul.', penting: false, matkul: 'basis', tanggal: null })
    expect(kirim.at(-1)!.isi.message.data).toMatchObject({ gambar: '/aset/matkul/basis.webp', warna: '#9eb0c0' })
    const semua = [...readFileSync('server/notifikasi.ts', 'utf8').matchAll(/\['(i-\w+|senang)', '#[0-9a-f]{6}'\]/g)].map((m) => m[1])
    expect(semua.length).toBeGreaterThan(8)
    for (const g of semua) expect(existsSync(`public/aset/${g}.webp`)).toBe(true)
  })
  it('gangguan tidak membuang perangkatnya, aplikasi yang sudah dihapus dibuang', async () => {
    const diam = vi.spyOn(console, 'error').mockImplementation(() => {})
    const galat = (code: number, errorCode: string) => () => Response.json({ error: { code, status: 'X', details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode }] } }, { status: code })
    for (const [k, n] of [[503, 'UNAVAILABLE'], [400, 'INVALID_ARGUMENT'], [404, 'UNREGISTERED']] as const) {
      expect(await alamatBudi()).toHaveLength(1)
      jawab = galat(k, n)
      expect((await budi('POST', '/notifikasi/coba')).status).toBe(409)
    }
    diam.mockRestore()
    expect(await alamatBudi()).toEqual([])
    await daftar(budi, 'budi')
  })
})

describe('kabar', () => {
  it('info sampai ke semua kecuali penulisnya dan yang mematikannya', async () => {
    await keti('POST', '/info', { isi: 'Kuliah pindah ke Ruang 305.', penting: true, matkul: 'basis', tanggal: null })
    expect(penerima()).toEqual(['budi', 'citra'])
    expect(kiriman[0]).toMatchObject({ judul: 'Info penting: Basis Data', isi: 'Kuliah pindah ke Ruang 305.', buka: '/info' })
    kiriman.length = 0
    expect((await citra('PUT', '/notifikasi', { mati: ['info'] })).status).toBe(200)
    await keti('POST', '/info', { isi: 'Satu lagi.', penting: false, matkul: null, tanggal: null })
    expect(penerima()).toEqual(['budi'])
    await citra('PUT', '/notifikasi', { mati: [] })
    expect((await citra('PUT', '/notifikasi', { mati: ['ngawur'] })).status).toBe(400)
  })
  it('tugas sekelas dikabarkan, tugas pribadi tidak', async () => {
    const t = { nama: 'Latihan graf', matkul: 'diskrit', deskripsi: '', tanggal: tambahHari(hariIni, 9), jam: '20:00', pribadi: false, berkas: [] }
    await budi('POST', '/tugas', { ...t, pribadi: true })
    expect(kiriman).toEqual([])
    const { id } = (await keti('POST', '/tugas', t)).data
    expect(penerima()).toEqual(['budi', 'citra'])
    expect(kiriman[0]!.judul).toBe('Tugas baru: Latihan graf')
    kiriman.length = 0
    await keti('PUT', '/tugas/' + id, { ...t, deskripsi: 'Nomor ganjil' })
    expect(kiriman).toEqual([])
    await keti('PUT', '/tugas/' + id, { ...t, jam: '22:00' })
    expect(kiriman[0]).toMatchObject({ judul: 'Batas kumpul berubah: Latihan graf' })
    expect(kiriman[0]!.isi).toMatch(/jam 22\.00$/)
  })
  it('kelompok hanya ke anggotanya, dengan nomor kelompoknya sendiri', async () => {
    const r = await keti('PUT', '/kelompok/baru', { nama: 'Makalah', matkul: 'basis', kelompok: [{ ketua: null, anggota: ['50000001'] }, { ketua: null, anggota: ['50000003'] }] })
    expect(r.status).toBe(200)
    expect(kiriman).toEqual([{ ke: 'citra', judul: 'Kelompok Makalah', isi: 'Kamu di kelompok 2', buka: `/kelompok/${r.data.id}` }])
  })
  it('kegagalan mengirim tidak membatalkan infonya, dan izin yang dicabut dibuang', async () => {
    gagal.set(alamat('budi'), 410).set(alamat('citra'), 500)
    const diam = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await keti('POST', '/info', { isi: 'Tetap tersimpan.', penting: false, matkul: null, tanggal: null })).status).toBe(200)
    diam.mockRestore()
    gagal.clear()
    expect((await db.select().from(perangkat)).map((p) => p.endpoint).sort()).toEqual([alamat('citra'), alamat('keti')])
    await daftar(budi, 'budi')
  })
})

describe('pengingat', () => {
  const panggil = async (kapan: string, rahasia = 'rahasia-penjadwal-uji') => {
    const r = await api.request(`http://uji.test/api/pengingat/${kapan}`, { headers: { authorization: `Bearer ${rahasia}` } })
    return { status: r.status, data: (await r.json()) as any }
  }
  it('hanya bisa dipanggil penjadwal', async () => {
    expect((await panggil('malam', 'salah')).status).toBe(404)
    expect((await panggil('siang')).status).toBe(404)
    expect((await budi('GET', '/pengingat/malam')).status).toBe(404)
  })
  it('malam: kuliah, tugas, dan video besok, sekali saja', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: dariWita(hariIni, '19:05') })
    const k = { hari: hariKe(besok), ruang: 'Lab 1', online: false, praktikum: false }
    await sup('PUT', '/jadwal/baru', { ...k, matkul: 'basis', mulai: 600, selesai: 700 })
    const t = { matkul: 'diskrit', deskripsi: '', tanggal: besok, jam: '20:00', berkas: [] }
    const { id } = (await keti('POST', '/tugas', { ...t, nama: 'Kuis graf', pribadi: false })).data
    await budi('POST', '/tugas', { ...t, nama: 'Fotokopi', pribadi: true })
    await citra('PUT', `/tugas/${id}/selesai`, { selesai: true })
    await keti('PUT', '/lab/baru', { matkul: 'basis', nomor: 1, judul: 'Relasi', jumlah: 3, tanggal: besok, jam: '23:59' })
    const modul = (await citra('GET', '/lab')).data[0].id
    for (const n of [1, 3]) await citra('PUT', `/lab/${modul}/${n}`, { status: 2 })
    kiriman.length = 0
    expect((await panggil('malam')).data).toEqual({ terkirim: 3 })
    const isi = Object.fromEntries(kiriman.map((x) => [x.ke, x]))
    expect(isi.budi).toMatchObject({ judul: 'Besok: 1 kuliah, 2 tugas', buka: '/tugas' })
    expect(isi.budi!.isi.split('\n').sort()).toEqual(['10.00 Basis Data di Lab 1', 'Fotokopi, dikumpul jam 20.00', 'Kuis graf, dikumpul jam 20.00'])
    expect(isi.keti!.isi).not.toContain('Fotokopi')
    expect(isi.citra).toMatchObject({ judul: 'Besok: 1 kuliah, video studi kasus', isi: '10.00 Basis Data di Lab 1\n2 video Basis Data modul 1, batas jam 23.59', buka: '/lab' })
    expect((await panggil('malam')).data).toEqual({ terkirim: null })
    expect(kiriman).toHaveLength(3)
    vi.useRealTimers()
  })
  it('kuliah tidak diingatkan selama libur, dan jalan lagi sesudahnya', async () => {
    const lusa = tambahHari(hariIni, 2)
    expect((await budi('GET', '/jadwal')).data.libur).toBe(false)
    for (const k of [budi, keti]) expect((await k('PUT', '/jadwal/libur', { libur: true })).status).toBe(403)
    expect((await sup('PUT', '/jadwal/libur', { libur: 'ya' })).status).toBe(400)
    expect((await sup('PUT', '/jadwal/libur', { libur: true })).status).toBe(200)
    expect((await budi('GET', '/jadwal')).data.libur).toBe(true)
    await sup('PUT', '/jadwal/baru', { hari: hariKe(lusa), matkul: 'aljabar', mulai: 600, selesai: 700, ruang: 'R', online: false, praktikum: false })
    kiriman.length = 0
    vi.useFakeTimers({ toFake: ['Date'], now: dariWita(besok, '19:05') })
    expect((await panggil('malam')).data).toEqual({ terkirim: 0 })
    await sup('PUT', '/jadwal/libur', { libur: false })
    vi.setSystemTime(dariWita(tambahHari(hariIni, 8), '19:05'))
    expect((await panggil('malam')).data).toEqual({ terkirim: 3 })
    expect(kiriman[0]).toMatchObject({ judul: 'Besok: 1 kuliah, 1 tugas', isi: expect.stringContaining('10.00 Aljabar Linier di R') })
    vi.useRealTimers()
    await sup('PUT', '/jadwal/libur', { libur: true })
  })
  it('ujian diingatkan malam sebelumnya dan pagi harinya', async () => {
    const h = tambahHari(hariIni, 5)
    await sup('PUT', '/ujian/baru', { matkul: 'orkom', jenis: 'uas', tanggal: h, mulai: 615, selesai: 735, ruang: 'U4_01' })
    await sup('PUT', '/ujian/baru', { matkul: 'basis', jenis: 'uas', tanggal: h, mulai: 480, selesai: 600, ruang: 'U3_04' })
    const isi = '08.00 UAS Basis Data di U3_04\n10.15 UAS Arsitektur Komputer di U4_01\nJangan lupa bawa kartu ujian.'
    kiriman.length = 0
    vi.useFakeTimers({ toFake: ['Date'], now: dariWita(tambahHari(hariIni, 4), '19:05') })
    expect((await panggil('malam')).data).toEqual({ terkirim: 3 })
    expect(kiriman[0]).toMatchObject({ judul: 'Besok: 2 ujian', isi, buka: '/jadwal' })
    kiriman.length = 0
    vi.setSystemTime(dariWita(h, '07:01'))
    expect((await panggil('pagi')).data).toEqual({ terkirim: 3 })
    expect(kiriman[0]).toMatchObject({ judul: 'Hari ini: 2 ujian', isi, buka: '/jadwal' })
    kiriman.length = 0
    vi.useRealTimers()
  })
  it('pagi: ulang tahun, dengan ucapan berbeda untuk orangnya', async () => {
    await db.update(anggota).set({ tanggalLahir: '2005' + hariIni.slice(4) }).where(eq(anggota.id, '50000003'))
    vi.useFakeTimers({ toFake: ['Date'], now: dariWita(hariIni, '07:01') })
    await panggil('pagi')
    vi.useRealTimers()
    expect(Object.fromEntries(kiriman.map((x) => [x.ke, x.judul]))).toEqual({ citra: 'Selamat ulang tahun, 003!', budi: '003 ulang tahun hari ini', keti: '003 ulang tahun hari ini' })
  })
})

describe('berhenti', () => {
  const kabarkan = async () => {
    kiriman.length = 0
    await keti('POST', '/info', { isi: 'Halo', penting: false, matkul: null, tanggal: null })
    return penerima()
  }
  it('saat dimatikan, keluar akun, sandi diatur ulang, atau dinonaktifkan', async () => {
    expect(await kabarkan()).toEqual(['budi', 'citra'])
    await citra('DELETE', '/notifikasi/perangkat')
    expect(await kabarkan()).toEqual(['budi'])
    await daftar(citra, 'citra')
    await budi('POST', '/keluar')
    expect(await kabarkan()).toEqual(['citra'])
    expect((await sup('PUT', '/akun/50000003', { nama: 'Uji', panggilan: '003', nim: '50000003', peran: 'anggota', aktif: false })).status).toBe(200)
    expect(await kabarkan()).toEqual([])
  })
})

it('isinya benar-benar bisa dikunci dengan pustaka aslinya', async () => {
  const w = await vi.importActual<typeof import('web-push')>('web-push')
  const k = w.generateVAPIDKeys()
  const r = w.generateRequestDetails({ endpoint: alamat('x'), keys: kunciBrowser() }, '{"judul":"rahasia"}', { vapidDetails: { subject: 'https://example.com', ...k }, TTL: 60, urgency: 'high' })
  expect(r.headers.Authorization).toMatch(/^vapid t=/)
  expect(Buffer.from(r.body!).toString('latin1')).not.toContain('rahasia')
})
