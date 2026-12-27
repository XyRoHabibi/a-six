import { useState } from 'react'
import type { Teman } from '../data.ts'
import { Lembar, Salah } from './dasar.tsx'

const UCAPAN = [
  (n: string) => `Selamat ulang tahun, ${n}! Semoga sehat selalu dan kuliahnya lancar.`,
  (n: string) => `Selamat ulang tahun, ${n}! Semoga semua yang kamu usahakan tahun ini tercapai.`,
  (n: string) => `Selamat ulang tahun, ${n}! Semoga kodenya selalu jalan di percobaan pertama.`,
]
/** Menulis ucapan ulang tahun, lalu membukanya di WhatsApp. */
export function Ucapan({ o, tutup }: { o: Teman; tutup: () => void }) {
  const [ke, setKe] = useState(0)
  const [isi, setIsi] = useState(() => UCAPAN[0]!(o.panggilan))
  const [salah, setSalah] = useState('')
  return (
    <Lembar judul={`Ucapan untuk ${o.panggilan}`} tutup={tutup}>
      <div className="isi">
        <label htmlFor="uc">Isi ucapan</label>
        <textarea id="uc" rows={4} maxLength={500} value={isi} onChange={(e) => { setIsi(e.target.value); setSalah('') }} />
        <Salah e={salah} />
        <button className="lu" onClick={() => { const n = (ke + 1) % UCAPAN.length; setKe(n); setIsi(UCAPAN[n]!(o.panggilan)); setSalah('') }}>Ganti ucapan</button>
        <a className="kirim kra" href={`https://wa.me/?text=${encodeURIComponent(isi.trim())}`} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (isi.trim()) return void setTimeout(tutup, 100); e.preventDefault(); setSalah('Tulis dulu ucapannya.') }}>Kirim lewat WhatsApp</a>
        <p className="m s ktu">Pilih grup kelas atau chat orangnya di WhatsApp.</p>
      </div>
    </Lembar>
  )
}
