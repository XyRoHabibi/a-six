/* Percakapan Asix AI disimpan di HP ini saja, dan dihapus saat keluar akun. */
import type { Jawaban } from './asix.ts'

export type Obrolan = { q: string; r: Jawaban }[]
const KUNCI = 'a6-asix'
export function bacaObrolan(id: string): Obrolan {
  try {
    const x = JSON.parse(localStorage.getItem(KUNCI) ?? 'null') as { id?: string; isi?: Obrolan } | null
    return x?.id === id && Array.isArray(x.isi) ? x.isi.filter((o) => typeof o?.q === 'string' && typeof o.r?.teks === 'string') : []
  } catch {
    return []
  }
}
export function simpanObrolan(id: string, isi: Obrolan) {
  try {
    localStorage.setItem(KUNCI, JSON.stringify({ id, isi }))
  } catch { /* mode pribadi */ }
}
export function hapusObrolan() {
  try {
    localStorage.removeItem(KUNCI)
  } catch { /* mode pribadi */ }
}
