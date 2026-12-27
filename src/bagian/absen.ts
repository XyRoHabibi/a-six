import { ALASAN, NAMA_ALASAN, type Alasan, type Matkul } from '../../bersama/aturan.ts'
import type { Absen } from '../data.ts'
import { gabung } from './lab.tsx'

export type Aturan = { jatah: number; dihitung: Alasan[]; catatan: string }
/** Aturan yang berlaku untukku: punyaku sendiri kalau ada, selain itu yang sekelas. */
export const aturanUntuk = (a: Absen, k: Matkul): Aturan | null => a.sendiri[k] ?? a.sekelas[k] ?? null
/** Selama aturannya belum diisi, semua ketidakhadiran dihitung dan sisanya belum diketahui. */
export function hitungAbsen(a: Absen, k: Matkul) {
  const r = aturanUntuk(a, k)
  const pakai = a.catatan.filter((c) => c.matkul === k && (!r || r.dihitung.includes(c.alasan))).length
  return { aturan: r, pakai, sisa: r ? r.jatah - pakai : null }
}
export const tulisSisa = (n: number) => (n > 0 ? `Sisa ${n} kali` : n === 0 ? 'Jatah habis' : `Lewat ${-n} kali`)
export function tulisAturan(r: Aturan): string {
  const bebas = ALASAN.filter((x) => !r.dihitung.includes(x)).map((x) => NAMA_ALASAN[x].toLowerCase())
  const b = gabung(bebas)
  return `Boleh tidak hadir ${r.jatah} kali. ${!r.dihitung.length ? 'Belum ada alasan yang mengurangi jatah.' : b ? `${b[0]!.toUpperCase()}${b.slice(1)} tidak mengurangi jatah.` : 'Semua alasan mengurangi jatah.'}`
}
