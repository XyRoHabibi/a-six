/* Ringkasan studi kasus lab yang masih perlu video, tampil di Beranda dan Tugas. */
import { useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { MATKUL } from '../../bersama/aturan.ts'
import { tulisHari, tulisJam, wita } from '../../bersama/waktu.ts'
import { qLab, type Modul } from '../data.ts'
import { Ikon } from './dasar.tsx'

/** Nomor studi kasus yang ditandai perlu video. */
export const perluVideo = (m: Modul) => m.tanda.flatMap((s, i) => (s === 2 ? [i + 1] : []))
export const jumlahVideo = (semua: Modul[]) => semua.reduce((n, m) => n + perluVideo(m).length, 0)
export const gabung = (a: (string | number)[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} dan ${a.at(-1)}`)
export const batasVideo = (m: Modul) => {
  if (!m.batasVideo) return 'Batas video belum ada'
  const b = wita(new Date(m.batasVideo))
  return `Batas video ${tulisHari(b.tanggal)}, ${tulisJam(b.menit)}`
}

export function VideoPerlu({ judul }: { judul: string }) {
  const ke = useNavigate()
  const { data } = useSuspenseQuery(qLab)
  const L = data.filter((m) => perluVideo(m).length).sort((a, b) => (a.batasVideo ?? '9').localeCompare(b.batasVideo ?? '9'))
  if (!L.length) return null
  return (
    <>
      <div className="sb"><h2>{judul}</h2><button onClick={() => ke({ to: '/lab' })}>Buka lab</button></div>
      {L.map((m) => (
        <article key={m.id} className={`tg ${MATKUL[m.matkul].gaya}`}>
          <span className={`ad th ${MATKUL[m.matkul].gaya}`}><img src={`/aset/${MATKUL[m.matkul].gambar}.webp`} alt="" /></span>
          <div>
            <button className="ed" onClick={() => ke({ to: '/lab' })}>
              <h3>Studi kasus {gabung(perluVideo(m))}</h3>
              <p className="m s">{MATKUL[m.matkul].pendek}, modul {m.nomor}: {m.judul}</p>
              <p className="s" style={{ fontWeight: 600 }}>{batasVideo(m)}</p>
            </button>
          </div>
          <Ikon n="kanan" />
        </article>
      ))}
    </>
  )
}
