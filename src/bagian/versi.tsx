/* Ajakan memperbarui aplikasi Android. File APK dan keterangannya ada di public/unduh, dibuat oleh apk/rilis.mjs. */
import { useEffect, useState, type CSSProperties } from 'react'
import { queryOptions, useMutation, useQuery } from '@tanstack/react-query'
import { Ikon, Lembar, Salah } from './dasar.tsx'
import { APK, bisaPerbarui, perbaruiHp, versi } from './hp.ts'

type Rilis = { kode: number; nama: string; ukuran: number; isi: string[] }
const qRilis = queryOptions({
  queryKey: ['rilis'],
  queryFn: async (): Promise<Rilis> => {
    const r = await fetch('/unduh/versi.json', { cache: 'no-store' })
    if (!r.ok) throw new Error('Keterangan versi terbaru gagal dimuat.')
    return r.json() as Promise<Rilis>
  },
  enabled: APK,
  staleTime: 10 * 60_000,
  /* aplikasinya bisa berhari-hari di latar, jadi diperiksa lagi tiap kali dibuka */
  refetchOnWindowFocus: true,
  retry: false,
})
const MB = (b: number) => `${(b / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`
/* yang memilih nanti diingatkan lagi saat aplikasinya dibuka ulang, atau setelah sekian lama di latar */
const INGATKAN = 6 * 3_600_000

export function AjakPerbarui() {
  const { data } = useQuery(qRilis)
  const [ditunda, setDitunda] = useState(0)
  const [, cek] = useState(0)
  useEffect(() => {
    if (!APK) return
    const f = () => { if (!document.hidden) cek((n) => n + 1) }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  if (!data || data.kode <= versi || (ditunda && Date.now() - ditunda < INGATKAN)) return null
  return <LembarPerbarui r={data} tutup={() => setDitunda(Date.now())} />
}

export function BarisVersi() {
  const { data } = useQuery(qRilis)
  const [buka, setBuka] = useState(false)
  if (!data) return null
  if (data.kode <= versi) return <div className="rw"><span className="f1"><h3>Versi aplikasi</h3><span className="m s">{data.kode === versi ? `${data.nama}, sudah yang terbaru` : 'Sudah yang terbaru'}</span></span></div>
  return (
    <>
      <button className="rw" onClick={() => setBuka(true)}>
        <span className="f1"><h3>Perbarui aplikasi</h3><span className="m s">Versi {data.nama} sudah ada</span></span><Ikon n="kanan" />
      </button>
      {buka && <LembarPerbarui r={data} tutup={() => setBuka(false)} />}
    </>
  )
}

function LembarPerbarui({ r, tutup }: { r: Rilis; tutup: () => void }) {
  const [persen, setPersen] = useState(0)
  const m = useMutation({
    mutationFn: async () => {
      setPersen(0)
      if (bisaPerbarui) await perbaruiHp(r.kode, setPersen)
      /* alamat http dianggap APK lama sebagai situs luar, jadi dibuka di browser HP; servernya sendiri mengalihkan ke https */
      else location.href = `http://${location.host}/unduh/A-SIX.apk?v=${r.kode}`
    },
  })
  return (
    <Lembar judul="Perbarui aplikasi" tutup={tutup}>
      <div className="prb"><img src="/aset/senang.webp" alt="" /><span><b>Versi {r.nama} sudah ada</b><span className="m s">Unduhannya {MB(r.ukuran)}. Data dan akunmu tidak hilang.</span></span></div>
      <h3>Yang baru</h3>
      <ul className="prl">{r.isi.map((t) => <li key={t}>{t}</li>)}</ul>
      <button className={m.isPending ? 'kirim mju' : 'kirim'} disabled={m.isPending} style={{ '--maju': persen / 100 } as CSSProperties} onClick={() => m.mutate()}>
        {m.isPending ? <><i /><span>{persen < 100 ? `Mengunduh ${persen}%` : 'Menyiapkan pemasangan...'}</span></> : m.isSuccess ? 'Buka pemasangannya lagi' : 'Perbarui sekarang'}
      </button>
      <Salah e={m.error?.message} />
      <p className="m s ktu" role={m.isSuccess ? 'status' : undefined}>
        {bisaPerbarui
          ? 'Kalau HP bertanya soal aplikasi dari sumber ini, izinkan A-SIX, lalu pilih Update atau Pasang.'
          : 'Filenya diunduh lewat browser HP. Setelah selesai, buka filenya, lalu pilih Update atau Pasang.'}
      </p>
      <button className="hps ubh" onClick={tutup}>Nanti saja</button>
    </Lembar>
  )
}
