import { expect } from 'vitest'
import type { Peran } from '../bersama/aturan.ts'
import { api } from '../server/api.ts'
import { db, migrasi } from '../server/db.ts'
import { buatSandiAwal } from '../server/login.ts'
import { anggota, pengaturan, pengguna, ujian } from '../server/tabel.ts'

/* semua data di sini karangan */
export type Klien = ReturnType<typeof klien>
let nomorIp = 0
export function klien(asal: string | null = 'http://uji.test') {
  let kue = ''
  const ip = `10.0.0.${++nomorIp}`
  return async (metode: string, jalur: string, isi?: unknown) => {
    const r = await api.request(`http://uji.test/api${jalur}`, {
      method: metode,
      headers: { host: 'uji.test', cookie: kue, 'x-real-ip': ip, ...(isi instanceof FormData ? {} : { 'content-type': 'application/json' }), ...(asal ? { origin: asal } : {}) },
      ...(isi === undefined ? {} : { body: isi instanceof FormData ? isi : JSON.stringify(isi) }),
    })
    for (const k of r.headers.getSetCookie()) {
      const [pas] = k.split(';')
      const nama = pas!.split('=')[0]
      kue = [...kue.split('; ').filter((x) => x && !x.startsWith(nama + '=')), ...(/Max-Age=0/i.test(k) ? [] : [pas])].join('; ')
    }
    return { status: r.status, cookie: r.headers.getSetCookie(), data: (await r.clone().json().catch(() => null)) as any, r }
  }
}
/** Tabel kosong di semester 2, tanpa jadwal UAS yang ikut dari migrasi. */
export async function siapkan() {
  await migrasi()
  await db.update(pengaturan).set({ semester: 2 })
  await db.delete(ujian)
}
export async function orang(nim: string, peran: Peran = 'anggota', avatar?: number) {
  await db.insert(pengguna).values({ id: nim, name: 'Uji ' + nim, email: nim + '@uji.test', username: nim })
  await db.insert(anggota).values({ id: nim, panggilan: nim.slice(-3), peran, avatar })
}
export async function masukBaru(nim: string, sandi = 'sandi-panjang-1'): Promise<Klien> {
  const k = klien()
  expect((await k('POST', '/masuk', { nim, sandi: await buatSandiAwal(nim) })).status).toBe(200)
  expect((await k('POST', '/saya/sandi-pertama', { baru: sandi })).status).toBe(200)
  return k
}
