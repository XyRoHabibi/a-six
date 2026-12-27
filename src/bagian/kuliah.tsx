/* Jadwal: menghitung kuliah hari ini dan berikutnya, dan menampilkan info yang menempel ke satu kuliah. */
import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Pilihan, type Opsi } from './Pilih.tsx'
import { JENIS_UJIAN, gambarMatkul, MATKUL, matkulAktif, punyaLab, type Matkul } from '../../bersama/aturan.ts'
import { HARI, hariKe, namaBulan, selisihHari, tambahHari, tulisHari, tulisJam, wita } from '../../bersama/waktu.ts'
import { qJadwal, type Info, type Jadwal, type Kuliah, type Ujian } from '../data.ts'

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
export const opsiMatkul = (k: Matkul) => ({ v: k, n: MATKUL[k].pendek, depan: <span className={`ad th ${MATKUL[k].gaya}`}><img src={gambarMatkul(k)} alt="" /></span> })
/** Pilihan mata kuliah di formulir; yang sudah terpilih tetap ada walaupun dari semester lalu. `umum` menambah "Tanpa mata kuliah". */
export function PilihMatkul<T extends Matkul | 'umum' | ''>({ id, nilai, ubah, umum }: { id: string; nilai: T; ubah: (v: T) => void; umum?: boolean }) {
  const { aktif } = useMatkul()
  const k = nilai as Matkul | 'umum' | ''
  const lama = k && k !== 'umum' && !aktif.includes(k) ? [k] : []
  const opsi: Opsi<string>[] = [...aktif, ...lama].map(opsiMatkul)
  if (umum) opsi.push({ v: 'umum', n: 'Tanpa mata kuliah', depan: <span className="ad th umum"><img src="/aset/i-tugas.webp" alt="" /></span> })
  return <Pilihan id={id} judul="Mata kuliah" kosong="Pilih mata kuliah" nilai={nilai as string} ubah={(v) => ubah(v as T)} opsi={opsi} />
}

export const jam = (k: { mulai: number; selesai: number }) => `${tulisJam(k.mulai)}–${tulisJam(k.selesai)}`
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
/* ---------- ujian ---------- */
export const usaiUjian = (u: Ujian, kini: Kini) => u.tanggal < kini.tanggal || (u.tanggal === kini.tanggal && u.selesai <= kini.menit)
export const sisaUjian = (j: Jadwal, kini: Kini) => j.ujian.filter((u) => !usaiUjian(u, kini))
export const namaUjian = (u: Ujian) => `${JENIS_UJIAN[u.jenis]} ${MATKUL[u.matkul].pendek}`
/** "UAS", atau "ujian" kalau jenisnya campur. */
export const sebutUjian = (U: Ujian[]) => (new Set(U.map((u) => u.jenis)).size === 1 ? JENIS_UJIAN[U[0]!.jenis] : 'ujian')
/** Ujian menggantikan kuliah di Beranda mulai seminggu sebelumnya. */
export function ujianDekat(j: Jadwal, kini: Kini) {
  const u = sisaUjian(j, kini)[0]
  return u && (selisihHari(kini.tanggal, u.tanggal) <= 7 || !j.kuliah.length) ? u : undefined
}
/** "Hari ini", "Besok", atau "9 hari lagi" */
export const lagi = (tanggal: string, kini: Kini) => {
  const n = selisihHari(kini.tanggal, tanggal)
  return n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : `${n} hari lagi`
}
/** Kartu ringkas satu ujian, sama bentuknya dengan kartu di jadwal mingguan. */
export function KartuUjian({ u, kini, info, tanda = '' }: { u: Ujian; kini: Kini; info: Info[]; tanda?: string }) {
  const ke = useNavigate()
  const usai = usaiUjian(u, kini)
  const jalan = !usai && u.tanggal === kini.tanggal && u.mulai <= kini.menit
  const lencana = jalan ? 'Sedang berlangsung' : !usai && infoUntuk(info, u.matkul, u.tanggal, kini).length ? 'Ada info' : ''
  return (
    <button className={`kl mb ${MATKUL[u.matkul].gaya} ${usai ? 'lw' : ''}`} onClick={() => ke({ to: '/matkul/$kode', params: { kode: u.matkul } })}>
      <img src={gambarMatkul(u.matkul)} alt="" />
      <h2>{tanda}{MATKUL[u.matkul].pendek}</h2>
      <p>{jam(u)}<br />{usai ? 'Selesai' : u.ruang}</p>
      {lencana && <span className="lb p">{lencana}</span>}
    </button>
  )
}
/** Semua ujian semester ini, dikelompokkan per hari. */
export function DaftarUjian({ ujian, kini, info }: { ujian: Ujian[]; kini: Kini; info: Info[] }) {
  return (
    <div className="ujl">
      {[...new Set(ujian.map((u) => u.tanggal))].map((t) => (
        <section key={t} className={t === kini.tanggal ? 'kini' : ''} aria-label={tulisHari(t)}>
          <div className="hr1">{HARI[hariKe(t)]!.slice(0, 3)}<b>{Number(t.slice(8))}</b>{namaBulan(t).slice(0, 3)}</div>
          <div>
            {t >= kini.tanggal && <p className="m s">{lagi(t, kini)}</p>}
            {ujian.filter((u) => u.tanggal === t).map((u) => <KartuUjian key={u.id} u={u} kini={kini} info={info} />)}
          </div>
        </section>
      ))}
    </div>
  )
}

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
