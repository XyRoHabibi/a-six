/* Semua waktu memakai WITA (UTC+8, tanpa musim), di mana pun HP atau servernya berada. */
const GESER = 8 * 36e5
const HARI_MS = 864e5
export const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** Tanggal ("2026-12-27") dan menit sejak tengah malam di WITA. */
export function wita(d: Date = new Date()): { tanggal: string; menit: number } {
  const x = new Date(+d + GESER)
  return { tanggal: x.toISOString().slice(0, 10), menit: x.getUTCHours() * 60 + x.getUTCMinutes() }
}
export const dariWita = (tanggal: string, jam: string) => new Date(`${tanggal}T${jam}:00+08:00`)
export const tambahHari = (tanggal: string, n: number) => new Date(Date.parse(tanggal) + n * HARI_MS).toISOString().slice(0, 10)
export const selisihHari = (dari: string, ke: string) => Math.round((Date.parse(ke) - Date.parse(dari)) / HARI_MS)
/** 0 = Senin sampai 6 = Minggu. */
export const hariKe = (tanggal: string) => (new Date(tanggal).getUTCDay() + 6) % 7
export const seninDari = (tanggal: string) => tambahHari(tanggal, -hariKe(tanggal))
export function tanggalAda(v: string): boolean {
  if (!/^\d{4}-\d\d-\d\d$/.test(v)) return false
  const d = new Date(v)
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === v
}

const tgl = (t: string) => Number(t.slice(8))
export const namaBulan = (t: string) => BULAN[Number(t.slice(5, 7)) - 1]!
/** "Selasa, 6 April" */
export const tulisHari = (t: string) => `${HARI[hariKe(t)]}, ${tgl(t)} ${namaBulan(t)}`
/** "hari ini", "besok", atau "Selasa, 6 April" */
export const sebutHari = (t: string, kini: string) => {
  const n = selisihHari(kini, t)
  return n === 0 ? 'hari ini' : n === 1 ? 'besok' : n === -1 ? 'kemarin' : tulisHari(t)
}
/** "21–27 Desember" atau "28 Desember – 3 Januari" */
export function rentang(a: string, b: string): string {
  return a.slice(0, 7) === b.slice(0, 7) ? `${tgl(a)}–${tgl(b)} ${namaBulan(b)}` : `${tgl(a)} ${namaBulan(a)} – ${tgl(b)} ${namaBulan(b)}`
}
/** 525 menjadi "08.45" (atau dengan titik dua untuk isian jam). */
export const tulisJam = (menit: number, pisah = '.') => `${String(Math.floor(menit / 60)).padStart(2, '0')}${pisah}${String(menit % 60).padStart(2, '0')}`
export const bacaJam = (jam: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(jam) ? Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3)) : null)

/** Tanggal ulang tahun berikutnya (termasuk hari ini) dari "MM-DD". 29 Februari dirayakan 28 Februari di tahun biasa. */
export function ultahBerikut(ultah: string, kini: string): string {
  const di = (tahun: number) => {
    const t = `${tahun}-${ultah}`
    return tanggalAda(t) ? t : `${tahun}-02-28`
  }
  const tahun = Number(kini.slice(0, 4))
  return di(tahun) >= kini ? di(tahun) : di(tahun + 1)
}
