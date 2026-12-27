import { useState, type CSSProperties } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { namaBulan, tulisHari } from '../../bersama/waktu.ts'
import { daftarUltah, tanggalUltah, tulisLagi } from '../bagian/asix.ts'
import { Avatar, Ikon, Kepala, Kosong } from '../bagian/dasar.tsx'
import { useKini } from '../bagian/kuliah.tsx'
import { gabung } from '../bagian/lab.tsx'
import { Ucapan } from '../bagian/ucapan.tsx'
import { qAnggota, qSaya } from '../data.ts'

const KERTAS: [number, number, number, string][] = [[24, 40, 20, '#fff'], [62, 92, -30, '#22272c'], [40, 150, 50, '#ffd07a'], [108, 26, 70, '#ffd07a'], [150, 58, -20, '#fff'], [206, 24, 15, '#22272c'], [246, 62, 60, '#fff'], [292, 30, -45, '#ffd07a'], [334, 78, 25, '#fff'], [318, 128, -15, '#22272c'], [18, 104, 10, '#fff'], [270, 104, 40, '#ffd07a']]

export function Ultah() {
  const ke = useNavigate()
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: anggota } = useSuspenseQuery(qAnggota)
  const [ucap, setUcap] = useState<string | null>(null)
  const semua = daftarUltah(anggota, kini)
  const hariIni = semua.filter((x) => !x.lagi)
  const dekat = semua.filter((x) => x.lagi).slice(0, 3)
  const kosong = anggota.filter((a) => a.nim && !a.ultah)
  const aku = kosong.some((a) => a.id === saya.id)
  const bulanIni = Number(kini.tanggal.slice(5, 7)) - 1
  const buka = (id: string) => (id === saya.id ? ke({ to: '/profil' }) : ke({ to: '/teman/$id', params: { id } }))
  const penerima = anggota.find((a) => a.id === ucap)
  return (
    <>
      <Kepala ke="/" judul={<h1>Ulang <mark style={{ '--w': 'var(--pi)' } as CSSProperties}>tahun</mark></h1>} />
      {hariIni.map(({ o }) => (
        <section key={o.id} className="uh">
          <div className="uhg">
            <svg className="cf" viewBox="0 0 360 200" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
              {KERTAS.map(([x, y, r, c], i) => (i % 3 === 2 ? <circle key={i} cx={x} cy={y} r={5} fill={c} /> : <rect key={i} x={x} y={y} width={7} height={17} rx={3.5} fill={c} transform={`rotate(${r} ${x} ${y})`} />))}
            </svg>
            {o.avatar === null ? <span className="uhf" aria-hidden="true">{o.panggilan[0]}</span> : <img className="ua" src={`/aset/avatar/${o.avatar}.webp`} alt="" />}
            <img src="/aset/i-ultah.webp" alt="" />
          </div>
          <p className="s">Hari ini, {tanggalUltah(o.ultah!)}</p>
          {o.id === saya.id ? <><h2>Selamat ulang tahun, {o.panggilan}!</h2><p>Semoga harimu menyenangkan. Dari teman-teman A-SIX.</p></>
            : <><h2>{o.panggilan} ulang tahun</h2><button className="bt" onClick={() => setUcap(o.id)}>Kirim ucapan</button></>}
        </section>
      ))}
      {aku && (
        <button className="rw ctn ksg tb" onClick={() => ke({ to: '/profil', search: { ubah: true } })}>
          <span><h3>Isi tanggal lahirmu</h3><span className="m s">Supaya teman-teman tahu hari ulang tahunmu</span></span><Ikon n="tambah" />
        </button>
      )}
      {dekat.length > 0 && <div className="sb"><h2>{hariIni.length ? 'Berikutnya' : 'Terdekat'}</h2></div>}
      {dekat.map(({ o, tanggal, lagi }) => (
        <button key={o.id} className="rw" onClick={() => buka(o.id)}>
          <Avatar a={o.avatar} nama={o.panggilan} /><span className="f1"><h3>{o.panggilan}</h3><span className="m s">{tulisHari(tanggal)}</span></span><b className="ud">{tulisLagi(lagi)}</b>
        </button>
      ))}
      {semua.length > 0 ? (
        <>
          <div className="sb"><h2>Sepanjang tahun</h2></div>
          <div className="kt ub0">
            {Array.from({ length: 12 }, (_, i) => String(((bulanIni + i) % 12) + 1).padStart(2, '0')).map((b) => {
              const L = semua.filter((x) => x.o.ultah!.startsWith(b)).sort((x, y) => x.o.ultah!.localeCompare(y.o.ultah!))
              return L.length > 0 && (
                <section key={b}>
                  <h3>{namaBulan(`2000-${b}-01`)}</h3>
                  <div>
                    {L.map(({ o, lagi }) => (
                      <button key={o.id} onClick={() => buka(o.id)} aria-label={`${o.panggilan}, ${tanggalUltah(o.ultah!)}`}><Avatar a={o.avatar} nama={o.panggilan} /><b>{o.panggilan}</b><span className="m">{lagi ? `Tgl ${Number(o.ultah!.slice(3))}` : 'Hari ini'}</span></button>
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        </>
      ) : <Kosong gambar="tidur" judul="Belum ada tanggal lahir"><p className="m">Muncul di sini setelah teman-teman mengisi profilnya.</p></Kosong>}
      {semua.length > 0 && kosong.length > 0 && <p className="m s ktu">Belum mengisi tanggal lahir: {gabung(kosong.map((a) => (a.id === saya.id ? 'kamu' : a.panggilan)))}.</p>}
      {penerima && <Ucapan o={penerima} tutup={() => setUcap(null)} />}
    </>
  )
}
