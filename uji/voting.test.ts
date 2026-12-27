import { beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { tambahHari, ultahBerikut, wita } from '../bersama/waktu.ts'
import { db, migrasi } from '../server/db.ts'
import { klien, masukBaru, orang, type Klien } from './alat.ts'

let sup: Klien, keti: Klien, budi: Klien, citra: Klien
beforeAll(async () => {
  await migrasi()
  await orang('superadmin', 'super_admin')
  await orang('40000001', 'keti')
  await orang('40000002')
  await orang('40000003')
  sup = await masukBaru('superadmin')
  keti = await masukBaru('40000001')
  budi = await masukBaru('40000002')
  citra = await masukBaru('40000003')
})
const v = { pertanyaan: 'Kapan?', pilihan: ['Senin', ' Rabu ', ''], banyak: false, rahasia: false, tanggal: tambahHari(wita().tanggal, 1), jam: '20:00' }
const lihat = async (k: Klien, id: string) => (await k('GET', '/voting')).data.find((x: any) => x.id === id)

describe('voting', () => {
  it('isiannya diperiksa', async () => {
    const salah = async (x: object) => (await budi('POST', '/voting', { ...v, ...x })).data.galat
    expect((await klien()('GET', '/voting')).status).toBe(401)
    expect(await salah({ pilihan: ['Senin', ''] })).toMatch(/dua pilihan/)
    expect(await salah({ pilihan: ['Senin', 'senin'] })).toMatch(/yang sama/)
    expect(await salah({ tanggal: tambahHari(wita().tanggal, -1) })).toMatch(/sudah lewat/)
    expect(await salah({ pertanyaan: ' ' })).toMatch(/pertanyaannya/)
  })
  it('hasil baru terlihat setelah memilih', async () => {
    const { id } = (await budi('POST', '/voting', v)).data
    expect(await lihat(citra, id)).toMatchObject({ pilihan: ['Senin', 'Rabu'], punyaku: false, jumlah: 0, hasil: null, pemilih: null })
    const pilih = (k: Klien, pilihan: number[]) => k('PUT', `/voting/${id}/suara`, { pilihan })
    expect((await pilih(budi, [1])).status).toBe(200)
    expect(await lihat(citra, id)).toMatchObject({ jumlah: 1, hasil: null, pemilih: null })
    expect(await lihat(budi, id)).toMatchObject({ punyaku: true, pilihanku: [1], hasil: [0, 1], pemilih: [[], ['40000002']] })
    expect((await pilih(budi, [0])).status).toBe(200)
    expect((await lihat(budi, id)).hasil).toEqual([1, 0])
    expect((await pilih(citra, [0, 1])).data.galat).toMatch(/satu/)
    expect((await pilih(citra, [2])).status).toBe(400)
    expect((await pilih(citra, [])).status).toBe(400)
    expect((await pilih(sup, [0])).status).toBe(403)
    /* hanya pembuat dan pengurus yang menutup atau menghapus */
    expect((await citra('POST', `/voting/${id}/tutup`)).status).toBe(403)
    expect((await citra('DELETE', '/voting/' + id)).status).toBe(403)
    expect((await budi('POST', `/voting/${id}/tutup`)).status).toBe(200)
    expect((await pilih(citra, [0])).status).toBe(409)
    expect(await lihat(citra, id)).toMatchObject({ ditutup: true, hasil: [1, 0] })
    expect((await keti('DELETE', '/voting/' + id)).status).toBe(200)
    expect(await lihat(citra, id)).toBeUndefined()
  })
  it('nama pemilih yang dirahasiakan tidak pernah dikirim', async () => {
    const { id } = (await citra('POST', '/voting', { ...v, banyak: true, rahasia: true })).data
    await budi('PUT', `/voting/${id}/suara`, { pilihan: [1, 0, 1] })
    for (const k of [sup, budi]) expect(await lihat(k, id)).toMatchObject({ hasil: [1, 1], pemilih: null })
    await db.execute(sql`update voting set tutup = now() - interval '1 minute' where id = ${id}`)
    expect(await lihat(keti, id)).toMatchObject({ hasil: [1, 1], pemilih: null })
    expect((await keti('PUT', `/voting/${id}/suara`, { pilihan: [0] })).status).toBe(409)
  })
})

it('ulang tahun berikutnya', () => {
  expect(ultahBerikut('04-06', '2027-04-06')).toBe('2027-04-06')
  expect(ultahBerikut('04-05', '2027-04-06')).toBe('2028-04-05')
  expect(ultahBerikut('02-29', '2027-01-01')).toBe('2027-02-28')
  expect(ultahBerikut('02-29', '2027-03-01')).toBe('2028-02-29')
})
