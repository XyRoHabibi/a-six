import type { ReactNode } from 'react'
import { INFO_TAUTAN, NAMA_PERAN, tulisTanggal, type Peran, type Tautan } from '../../bersama/aturan.ts'
import { Ikon, PotretAvatar } from './dasar.tsx'

type P = {
  nama: string; panggilan: string; peran: Peran; avatar: number | null; nim: string | null; surel: string | null
  tentang: string; fokus: string[]; tautan: Tautan[]
  /** profil sendiri: lengkap dengan tahun; teman: "MM-DD" */
  lahir: string | null
}

/** Isi profil, dipakai untuk profil sendiri dan profil teman. */
export function IsiProfil({ p, sendiri, gantiAvatar, tombol }: { p: P; sendiri?: boolean; gantiAvatar?: () => void; tombol?: ReactNode }) {
  const [depan, belakang] = p.surel?.split('@') ?? []
  const surel = <>{depan}<wbr />@{belakang}</>
  const kosong = (milikku: string) => <p className="kt tt0 m">{sendiri ? milikku : 'Belum diisi.'}</p>
  return (
    <>
      <section className="pr0">
        {p.nim && (
          <PotretAvatar a={p.avatar} nama={p.panggilan}>
            {gantiAvatar && <button className="ga" onClick={gantiAvatar}>Ganti avatar</button>}
          </PotretAvatar>
        )}
        <div className="pd">
          <h1>{p.nama}</h1>
          <p className="pj0"><b>{p.panggilan}</b><span className="pb">{NAMA_PERAN[p.peran]}</span></p>
          {tombol}
        </div>
      </section>
      {p.nim && (
        <dl className="kt id">
          <div><dt>NIM</dt><dd>{p.nim}</dd></div>
          <div><dt>Email student</dt><dd>{sendiri ? surel : <a href={`mailto:${p.surel}`}>{surel}</a>}</dd></div>
          <div><dt>{sendiri ? 'Tanggal lahir' : 'Ulang tahun'}</dt><dd className={p.lahir ? undefined : 'm'}>{tulisTanggal(p.lahir) || 'Belum diisi'}</dd></div>
        </dl>
      )}
      <div className="sb"><h2>Tentang</h2></div>
      {p.tentang ? <p className="kt tt0">{p.tentang}</p> : kosong('Ceritakan sedikit tentang kamu.')}
      <div className="sb"><h2>Fokus</h2></div>
      {p.fokus.length ? <ul className="fk">{p.fokus.map((f) => <li key={f}>{f}</li>)}</ul> : kosong('Pilih bidang yang kamu tekuni.')}
      <div className="sb"><h2>Tautan & portofolio</h2></div>
      {p.tautan.length
        ? p.tautan.map((t, i) => (
            <a key={i} className="rw ln" href={t.url} target="_blank" rel="noopener noreferrer">
              <Ikon n={t.jenis} />
              <span><h3>{INFO_TAUTAN[t.jenis].nama}</h3><span className="m s">{t.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</span></span>
              <Ikon n="kanan" />
            </a>
          ))
        : kosong('Tambahkan portofolio, GitHub, LinkedIn, atau Instagram.')}
    </>
  )
}
