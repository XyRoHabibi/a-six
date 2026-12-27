import { useState, type CSSProperties } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { pengurus } from '../../bersama/aturan.ts'
import { Ikon, Kepala, Kosong } from '../bagian/dasar.tsx'
import { Lonceng } from '../bagian/info.tsx'
import { VideoPerlu } from '../bagian/lab.tsx'
import { useKini } from '../bagian/kuliah.tsx'
import { DaftarTugas, pilahTugas, TulisTugas } from '../bagian/tugas.tsx'
import { qSaya, qTugas } from '../data.ts'

export function Tugas() {
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qTugas)
  const [tulis, setTulis] = useState(false)
  const { belum, lewat, selesai } = pilahTugas(semua, kini)
  const kelola = !saya.nim
  const warna = { '--w': 'var(--pi)' } as CSSProperties
  return (
    <>
      {kelola ? <Kepala ke="/panel" judul={<h1>Tugas <mark style={warna}>kelas</mark></h1>} /> : (
        <div className="jd"><h1>Tugas <mark style={warna}>{belum.length ? `${belum.length} lagi` : 'beres'}</mark></h1><Lonceng /></div>
      )}
      <button className="rw ctn ksg tb" onClick={() => setTulis(true)}><span><h3>{pengurus(saya.peran) ? 'Tambah tugas' : 'Tambah tugas pribadi'}</h3></span><Ikon n="tambah" /></button>
      <DaftarTugas tugas={belum} />
      {!belum.length &&
        (kelola ? <Kosong gambar="tidur" judul="Belum ada tugas"><p className="m">Tugas yang kamu tambahkan muncul di semua anggota.</p></Kosong>
          : <Kosong gambar="senang" judul={semua.length ? 'Semua tugas selesai' : 'Belum ada tugas'}><p className="m">Tidak ada yang perlu dikumpul.</p></Kosong>)}
      {!kelola && <VideoPerlu judul="Video studi kasus" />}
      {selesai.length > 0 && <><div className="sb"><h2>Sudah selesai</h2></div><DaftarTugas tugas={selesai} /></>}
      {lewat.length > 0 && <><div className="sb"><h2>Sudah lama lewat</h2></div><DaftarTugas tugas={lewat} /></>}
      {tulis && <TulisTugas tutup={() => setTulis(false)} />}
    </>
  )
}
