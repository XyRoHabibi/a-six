/* Jadwal: menghitung kuliah hari ini dan berikutnya, dan menampilkan info yang menempel ke satu kuliah. */
import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { MATKUL, matkulAktif, punyaLab, type Matkul } from '../../bersama/aturan.ts'
import { hariKe, tambahHari, tulisJam, wita } from '../../bersama/waktu.ts'
import { qJadwal, type Info, type Jadwal, type Kuliah } from '../data.ts'

export type Kini = ReturnType<typeof wita>
/** Tanggal dan jam sekarang di WITA; berganti sendiri tiap menit. */
export function useKini(): Kini {
  const [kini, setKini] = useState(() => wita())
  useEffect(() => {
    const cek = () => setKini((l) => {
      const b = wita()
      return b.menit === l.menit && b.tanggal === l.tanggal ? l : b
    })
    const i = setInterval(cek, 5000)
    document.addEventListener('visibilitychange', cek)
    return () => {
      clearInterval(i)
      document.removeEventListener('visibilitychange', cek)
    }
  }, [])
  return kini
}

/** Mata kuliah semester ini, dan yang mana saja yang punya lab. */
export const matkulDi = (j: Jadwal) => {
  const aktif = matkulAktif(j.semester, j.kuliah)
  return { semester: j.semester, aktif, lab: aktif.filter(punyaLab) }
}
export const useMatkul = () => matkulDi(useSuspenseQuery(qJadwal).data)
/** Isi pilihan mata kuliah di formulir; yang sudah terpilih tetap ada walaupun dari semester lalu. */
export function OpsiMatkul({ terpilih }: { terpilih: Matkul | 'umum' | '' }) {
  const { aktif } = useMatkul()
  const lama = terpilih && terpilih !== 'umum' && !aktif.includes(terpilih) ? [terpilih] : []
  return [...aktif, ...lama].map((k) => <option key={k} value={k}>{MATKUL[k].pendek}</option>)
}

export const jam = (k: Kuliah) => `${tulisJam(k.mulai)}–${tulisJam(k.selesai)}`
export const tempat = (k: Kuliah) => (k.online ? 'Online' : k.ruang)
export const diHari = (j: Jadwal, tanggal: string) => j.kuliah.filter((k) => k.hari === hariKe(tanggal))
/** Kuliah yang sedang berlangsung, atau yang paling dekat sesudahnya. */
export function berikutnya(j: Jadwal, kini: Kini): { k: Kuliah; tanggal: string; hari: number } | null {
  for (let hari = 0; hari <= 7; hari++) {
    const tanggal = tambahHari(kini.tanggal, hari)
    const k = diHari(j, tanggal).find((k) => hari > 0 || k.selesai > kini.menit)
    if (k) return { k, tanggal, hari }
  }
  return null
}
/** Info yang ditampilkan besar di Beranda: yang paling atas, kecuali kuliahnya sudah lewat. */
export const infoTeratas = (info: Info[], kini: Kini) => info.find((i) => !i.tanggal || i.tanggal >= kini.tanggal)
export const infoUntuk = (info: Info[], matkul: Matkul, tanggal: string, kini: Kini) =>
  tanggal < kini.tanggal ? [] : info.filter((i) => i.matkul === matkul && i.tanggal === tanggal)

/** Info yang ditulis untuk satu kuliah di satu tanggal, misalnya pindah ruang. */
export function InfoKuliah({ info }: { info: Info[] }) {
  const ke = useNavigate()
  return info.map((i) => (
    <button key={i.id} className="ij" onClick={() => ke({ to: '/info' })}>
      <img src="/aset/i-info.webp" alt="" />
      <span>{i.isi}</span>
    </button>
  ))
}
