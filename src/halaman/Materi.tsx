import { useEffect, useState, type CSSProperties } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { KODE_MATKUL, gambarMatkul, MATKUL, pengurus } from '../../bersama/aturan.ts'
import { Ikon, Kepala, Kosong } from '../bagian/dasar.tsx'
import { useMatkul } from '../bagian/kuliah.tsx'
import { DaftarMateri, matkulMateri, TulisMateri } from '../bagian/materi.tsx'
import { kueri, qMateri, qSaya } from '../data.ts'
import { api, minta } from '../klien.ts'

export function Materi() {
  const ke = useNavigate()
  const { mk } = useSearch({ from: '/dalam/materi' })
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qMateri)
  const [cari, setCari] = useState('')
  const [tulis, setTulis] = useState(false)
  /* tanda "Baru" tetap terlihat selama halaman ini terbuka */
  const [baru, setBaru] = useState(() => new Set<string>())
  useEffect(() => {
    const b = semua.filter((m) => m.baru)
    if (!b.length || mk) return
    setBaru((l) => new Set([...l, ...b.map((m) => m.id)]))
    const sampai = b.map((m) => m.dibuat).sort().at(-1)!
    minta(api.materi.dibaca.$post({ json: { sampai } })).then(
      () => kueri.setQueryData(qMateri.queryKey, (l) => l?.map((m) => (m.dibuat <= sampai ? { ...m, baru: false } : m))),
      () => {},
    )
  }, [semua, mk])
  /* materi semester lalu tetap bisa dicari, di bawah mata kuliah semester ini */
  const { aktif } = useMatkul()
  const kode = [...aktif, ...KODE_MATKUL.filter((k) => !aktif.includes(k) && (k === mk || semua.some((m) => m.matkul === k)))]
  const c = cari.trim().toLowerCase()
  const tampil = semua.filter((m) => (!mk || m.matkul === mk) && (!c || [m.judul, m.catatan, matkulMateri(m.matkul), m.tautan, ...m.berkas.map((f) => f.nama)].join(' ').toLowerCase().includes(c)))
  return (
    <>
      <Kepala ke="/" judul={<h1>Materi <mark style={{ '--w': 'var(--ku)' } as CSSProperties}>kuliah</mark></h1>} />
      {pengurus(saya.peran) && <button className="rw ctn ksg tb" onClick={() => setTulis(true)}><span><h3>Tambah materi</h3></span><Ikon n="tambah" /></button>}
      {semua.length > 0 && (
        <>
          <div className="mc">
            <Ikon n="cari" />
            <label className="vh" htmlFor="cm">Cari materi</label>
            <input id="cm" type="search" autoComplete="off" maxLength={60} placeholder="Cari judul atau nama file" value={cari} onChange={(e) => setCari(e.target.value)} />
          </div>
          <div className="fr">
            {[undefined, ...kode].map((k) => (
              <button key={k ?? 'semua'} aria-pressed={mk === k} onClick={() => ke({ to: '/materi', search: k ? { mk: k } : {}, replace: true })}>{k ? MATKUL[k].pendek : 'Semua'}</button>
            ))}
          </div>
        </>
      )}
      {c && tampil.length > 0 ? (
        <div className="mg"><DaftarMateri materi={tampil} sebut baru={baru} /></div>
      ) : (
        [...kode, null].map((k) => {
          const L = tampil.filter((m) => m.matkul === k)
          return L.length > 0 && (
            <section key={k ?? 'umum'} className={`mg ${k ? MATKUL[k].gaya : 'umum'}`}>
              <header>
                <span className={`ad th ${k ? MATKUL[k].gaya : 'umum'}`}><img src={k ? gambarMatkul(k) : '/aset/i-materi.webp'} alt="" /></span>
                <div><h2>{matkulMateri(k)}</h2><p className="m s">{L.length} materi</p></div>
              </header>
              <DaftarMateri materi={L} baru={baru} />
            </section>
          )
        })
      )}
      {!tampil.length && (semua.length ? (
        <div className="ks"><h2>{c ? 'Tidak ketemu' : 'Belum ada materi'}</h2><p className="m">{c ? 'Coba kata lain, atau pilih Semua.' : `Belum ada yang dibagikan untuk ${MATKUL[mk!].pendek}.`}</p></div>
      ) : <Kosong gambar="tidur" judul="Belum ada materi"><p className="m">Yang dibagikan ketua tingkat dan admin muncul di sini.</p></Kosong>)}
      {tulis && <TulisMateri matkul={mk} tutup={() => setTulis(false)} />}
    </>
  )
}
