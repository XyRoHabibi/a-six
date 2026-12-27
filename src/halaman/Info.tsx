import { useEffect, useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { pengurus } from '../../bersama/aturan.ts'
import { Ikon, Kepala, Kosong, Teks } from '../bagian/dasar.tsx'
import { keteranganTulis, namaPenulis, tentangInfo, TulisInfo, waInfo } from '../bagian/info.tsx'
import { useKini } from '../bagian/kuliah.tsx'
import { kueri, qInfo, qSaya } from '../data.ts'
import { api, minta } from '../klien.ts'

export function InfoKelas() {
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: info } = useSuspenseQuery(qInfo)
  const [tulis, setTulis] = useState<string | null>(null)
  /* tanda "Baru" tetap terlihat selama halaman ini terbuka, walaupun sudah dicatat sebagai dibaca */
  const [baru, setBaru] = useState(() => new Set<string>())
  useEffect(() => {
    const b = info.filter((i) => i.baru)
    if (!b.length) return
    setBaru((l) => new Set([...l, ...b.map((i) => i.id)]))
    const sampai = b.map((i) => i.dibuat).sort().at(-1)!
    minta(api.info.dibaca.$post({ json: { sampai } })).then(
      () => kueri.setQueryData(qInfo.queryKey, (l) => l?.map((i) => (i.dibuat <= sampai ? { ...i, baru: false } : i))),
      () => {},
    )
  }, [info])
  const urus = pengurus(saya.peran)
  const diubah = info.find((i) => i.id === tulis)
  return (
    <>
      <Kepala ke="/" judul={<h1>Info <mark style={{ '--w': 'var(--ku)' } as React.CSSProperties}>kelas</mark></h1>} />
      {urus && <button className="rw ctn ksg tb" onClick={() => setTulis('baru')}><span><h3>Tulis info</h3></span><Ikon n="tambah" /></button>}
      {info.map((i) => (
        <article key={i.id} className={i.penting ? 'nf ct' : 'nf'}>
          <header>
            <div><h3>{namaPenulis(i.penulis)}</h3><p className={i.penting ? 's' : 's m'}>{keteranganTulis(i.penulis, i.dibuat, kini)}</p></div>
            {(i.baru || baru.has(i.id)) && <span className="pb br">Baru</span>}
            {i.penting && <span className="pb">Penting</span>}
          </header>
          <p className="nt"><Teks t={i.isi} /></p>
          {tentangInfo(i) && <p className={i.penting ? 's utk' : 's m utk'}><Ikon n="jadwal" />{tentangInfo(i)}</p>}
          <footer>
            <a className="wa" href={waInfo(i)} target="_blank" rel="noopener noreferrer">Kirim ke WhatsApp</a>
            {urus && <button onClick={() => setTulis(i.id)} aria-label={`Ubah info dari ${namaPenulis(i.penulis)}`}>Ubah</button>}
          </footer>
        </article>
      ))}
      {!info.length && <Kosong gambar="tidur" judul="Belum ada info"><p className="m">Info dari ketua tingkat dan admin muncul di sini.</p></Kosong>}
      {tulis && (diubah || tulis === 'baru') && <TulisInfo key={tulis} i={diubah} tutup={() => setTulis(null)} />}
    </>
  )
}
