import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSuspenseQueries } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { jawab, type Jawaban } from '../bagian/asix.ts'
import { Ikon, Kepala, Lembar, Sirkuit } from '../bagian/dasar.tsx'
import { useKini } from '../bagian/kuliah.tsx'
import { bacaObrolan, simpanObrolan, type Obrolan } from '../bagian/obrolan.ts'
import { pesan } from '../bagian/pesan.ts'
import { qAbsen, qAnggota, qInfo, qJadwal, qKelompok, qLab, qMateri, qSaya, qTugas, qVoting } from '../data.ts'

const SARAN = ['Besok kuliah jam berapa?', 'Tugas apa yang paling dekat?', 'Sisa jatah absenku berapa?', 'Aku kelompok berapa?', 'Video apa yang belum aku kirim?', 'Ada info baru apa?', 'Siapa yang ulang tahun berikutnya?']
const MAKS = 40

export function Asix() {
  const router = useRouter()
  const kini = useKini()
  const [saya, anggota, jadwal, info, tugas, lab, absen, materi, kelompok, voting] = useSuspenseQueries({
    queries: [qSaya, qAnggota, qJadwal, qInfo, qTugas, qLab, qAbsen, qMateri, qKelompok, qVoting],
    combine: (r) => [r[0].data, r[1].data, r[2].data, r[3].data, r[4].data, r[5].data, r[6].data, r[7].data, r[8].data, r[9].data] as const,
  })
  const [obrolan, setObrolan] = useState<Obrolan>(() => bacaObrolan(saya.id))
  const [tulis, setTulis] = useState('')
  const [menunggu, setMenunggu] = useState<string | null>(null)
  const [hapus, setHapus] = useState(false)
  const log = useRef<HTMLDivElement>(null)
  const tunda = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(tunda.current), [])
  /* pertanyaan terakhir ditaruh di atas supaya jawabannya terbaca dari awal */
  useLayoutEffect(() => {
    const e = log.current
    const akhir = e?.querySelector<HTMLElement>('[data-akhir]')
    if (e && akhir) e.scrollTop = Math.max(0, akhir.offsetTop - 14)
  }, [obrolan, menunggu])
  const tanya = (t: string) => {
    const q = t.trim().slice(0, 200)
    if (!q || menunggu) return
    setMenunggu(q)
    setTulis('')
    tunda.current = setTimeout(() => {
      const r = jawab(q, { kini, saya, anggota, jadwal, info, tugas, lab, absen, materi, kelompok, voting }, obrolan.at(-1)?.r.topik)
      const baru = [...obrolan, { q, r }].slice(-MAKS)
      setObrolan(baru)
      simpanObrolan(saya.id, baru)
      setMenunggu(null)
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500)
  }
  const kosong = !obrolan.length && !menunggu
  const baruSaja = obrolan.slice(-4).map((x) => x.q)
  return (
    <>
      <Kepala
        ke="/"
        judul={<><h1>Asix <mark>AI</mark></h1>{obrolan.length > 0 && <button className="bul xh" onClick={() => setHapus(true)} aria-label="Hapus percakapan"><Ikon n="sampah" /></button>}</>}
      />
      <div id="al" ref={log} role="log" aria-live="polite" tabIndex={0} aria-label="Percakapan">
        {kosong && (
          <div className="x0">
            <span className="ad orkom"><Sirkuit n="orkom" /><img src="/aset/asix.webp" alt="" /></span>
            <h2>Mau tanya apa, {saya.panggilan}?</h2>
            <div>{SARAN.slice(0, 4).map((s) => <button key={s} onClick={() => tanya(s)}>{s}<Ikon n="kanan" /></button>)}</div>
          </div>
        )}
        {obrolan.map((x, i) => (
          <div key={i} data-akhir={!menunggu && i === obrolan.length - 1 ? '' : undefined}>
            <div className="xq"><p>{x.q}</p></div>
            <div className="xr"><span className="xa"><img src="/aset/asix.webp" alt="" /></span><Isi r={x.r} buka={(u) => router.history.push(u)} /></div>
          </div>
        ))}
        {menunggu && (
          <div data-akhir="">
            <div className="xq"><p>{menunggu}</p></div>
            <div className="xr"><span className="xa"><img src="/aset/asix.webp" alt="" /></span><div className="xt" role="status" aria-label="Asix AI sedang mencari"><i /><i /><i /></div></div>
          </div>
        )}
      </div>
      <div id="as">{!kosong && SARAN.filter((s) => !baruSaja.includes(s) && s !== menunggu).slice(0, 5).map((s) => <button key={s} onClick={() => tanya(s)}>{s}</button>)}</div>
      <form className="xi" onSubmit={(e) => { e.preventDefault(); tanya(tulis) }}>
        <label className="vh" htmlFor="ax">Pertanyaan</label>
        <input id="ax" maxLength={200} autoComplete="off" enterKeyHint="send" placeholder="Tanya soal kelas" value={tulis} onChange={(e) => setTulis(e.target.value)} />
        <button className="axk" aria-label="Kirim pertanyaan" disabled={!tulis.trim() || !!menunggu}><Ikon n="naik" /></button>
      </form>
      <p className="m xn">Versi awal, menjawab dari data di aplikasi ini.</p>
      {hapus && (
        <Lembar judul="Hapus percakapan?" tutup={() => setHapus(false)}>
          <p className="m" style={{ margin: '-4px 0 14px' }}>Semua pertanyaan dan jawabanmu di Asix AI akan hilang.</p>
          <button className="kirim" onClick={() => { setObrolan([]); simpanObrolan(saya.id, []); setHapus(false); pesan('Percakapan dihapus') }}>Hapus percakapan</button>
          <button className="hps ubh" onClick={() => setHapus(false)}>Batal</button>
        </Lembar>
      )}
    </>
  )
}

function Isi({ r, buka }: { r: Jawaban; buka: (u: string) => void }) {
  return (
    <div>
      <p>{r.teks}</p>
      {!!r.daftar?.length && <ul>{r.daftar.map(([a, b], i) => <li key={i}><b>{a}</b>{b && <span className="m s">{b}</span>}</li>)}</ul>}
      {!!r.buka?.length && <div className="xs">{r.buka.map(([a, u]) => <button key={u} onClick={() => buka(u)}>Buka {a}<Ikon n="kanan" /></button>)}</div>}
    </div>
  )
}
