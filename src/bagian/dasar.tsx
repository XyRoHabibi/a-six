/* Bagian kecil yang dipakai di banyak halaman. */
import { useEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useBlocker, useRouter } from '@tanstack/react-router'
import { IKON, SIRKUIT } from './gambar.ts'
import { hapusPesan } from './pesan.ts'
import { jagaLembar, lepasPenjaga, pakaiPenjaga } from './riwayat.ts'

export const Ikon = ({ n }: { n: keyof typeof IKON }) => (
  <svg className="i" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IKON[n] }} />
)
/** Lambang A-SIX Infinity. */
export const Lambang = () => (
  <svg className="lg" viewBox="0 0 220 128" aria-hidden="true">
    <path d="M110 76C88 48 72 36 52 36a40 40 0 000 80c20 0 36-12 58-40s38-40 58-40a40 40 0 010 80c-20 0-36-12-58-40z" />
    <path className="t" d="M94 36l16-28 16 28" />
    <path className="t" d="M178 54c-14 6-24 14-24 26a14 14 0 1014-14c-6 0-11 4-13 9" />
  </svg>
)
export const Sirkuit = ({ n }: { n: keyof typeof SIRKUIT }) => (
  <svg className="jl" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SIRKUIT[n] }} />
)

/** Warna latar tiap gaya avatar, urut sesuai nomor gambarnya. */
const WARNA = 'bi ku un un hi bi ku pi bi un bi ku bi pi ku bi hi ku hi ku hi pi bi ku'.split(' ')
const warna = (avatar: number | null) => ({ '--c': avatar === null ? 'var(--g)' : `var(--${WARNA[avatar]})` }) as CSSProperties
const huruf = (nama?: string) => <span className="hrf">{nama?.trim()[0]?.toUpperCase()}</span>
/** Yang belum memilih avatar tampil sebagai huruf depan namanya. */
export const Avatar = ({ a, nama, besar }: { a: number | null; nama?: string; besar?: boolean }) => (
  <span className={besar ? 'avt bs' : 'avt'} style={warna(a)}>
    {a === null ? huruf(nama) : <img src={`/aset/avatar/${a}.webp`} alt="" />}
  </span>
)
const LATAR = ['struktur', 'basis', 'aljabar', 'diskrit', 'orkom'] as const
/** Avatar besar di atas halaman profil. */
export const PotretAvatar = ({ a, nama, children }: { a: number | null; nama: string; children?: ReactNode }) => (
  <div className="pa" style={warna(a)}>
    <Sirkuit n={LATAR[(a ?? 0) % LATAR.length]!} />
    {a === null ? huruf(nama) : <img src={`/aset/avatar/${a}.webp`} alt={`Avatar maskot ${nama}`} />}
    {children}
  </div>
)

export const Salah = ({ e }: { e: string | null | undefined }) => {
  const r = useRef<HTMLParagraphElement>(null)
  useEffect(() => void r.current?.scrollIntoView({ block: 'nearest' }), [e])
  return e ? <p className="err" role="alert" ref={r}>{e}</p> : null
}

/** Tombol kembali: ke halaman sebelumnya, atau ke `ke` kalau dibuka langsung. */
export function Kepala({ judul, ke }: { judul: ReactNode; ke: string }) {
  const router = useRouter()
  const kembali = () => (router.history.canGoBack() ? router.history.back() : void router.navigate({ to: ke, replace: true }))
  return (
    <div className="jd jb">
      <button className="bul" onClick={kembali} aria-label="Kembali"><Ikon n="kembali" /></button>
      {judul}
    </div>
  )
}

/* lembar yang sedang terbuka, yang paling atas di urutan terakhir */
const tumpukan: { bagian: HTMLElement; tutup: () => void }[] = []
/** Hanya lembar paling atas yang bisa disentuh. */
const aturInert = () => {
  document.getElementById('akar')!.inert = tumpukan.length > 0
  tumpukan.forEach((l, i) => { l.bagian.inert = i < tumpukan.length - 1 })
}

/** Lembar dari bawah layar, boleh dibuka di atas lembar lain. Tombol kembali di HP menutup lembarnya, bukan pindah halaman. */
export function Lembar({ judul, tutup, children }: { judul: string; tutup: () => void; children: ReactNode }) {
  const x = useRef<HTMLButtonElement>(null)
  const bagian = useRef<HTMLElement>(null)
  const riwayat = useRouter().history
  const tutupKini = useRef(tutup)
  tutupKini.current = tutup
  useBlocker({
    shouldBlockFn: ({ action }) => {
      const satu = tumpukan.length === 1
      tumpukan.at(-1)?.tutup()
      return !(satu && action === 'BACK' && pakaiPenjaga())
    },
    enableBeforeUnload: false,
  })
  useEffect(() => {
    const semula = document.activeElement as HTMLElement | null
    const ini = { bagian: bagian.current!, tutup: () => tutupKini.current() }
    tumpukan.push(ini)
    jagaLembar(riwayat)
    aturInert()
    hapusPesan()
    x.current?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && tumpukan.at(-1) === ini && ini.tutup()
    addEventListener('keydown', esc)
    return () => {
      tumpukan.splice(tumpukan.indexOf(ini), 1)
      aturInert()
      /* ditunda, karena lembar lain bisa langsung menggantikannya */
      setTimeout(() => { if (!tumpukan.length) lepasPenjaga(riwayat) })
      removeEventListener('keydown', esc)
      semula?.focus({ preventScroll: true })
    }
  }, [])
  return createPortal(
    <>
      <div className="tirai" onClick={tutup} />
      <section className="sheet" ref={bagian} role="dialog" aria-modal="true" aria-label={judul}>
        <header>
          <h2>{judul}</h2>
          <button className="x" ref={x} onClick={tutup} aria-label="Tutup">
            <svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </header>
        {children}
      </section>
    </>,
    document.getElementById('app')!,
  )
}

export function IsianSandi({ id, label, saatLihat, ...p }: { id: string; label: string; saatLihat?: (v: boolean) => void } & InputHTMLAttributes<HTMLInputElement>) {
  const [lihat, setLihat] = useState(false)
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className="sd">
        <input id={id} name={id} type={lihat ? 'text' : 'password'} autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={128} {...p} />
        <button type="button" onClick={() => { setLihat(!lihat); saatLihat?.(!lihat) }} aria-pressed={lihat} aria-label={`Lihat ${label.toLowerCase()}`}>
          {lihat ? 'Tutup' : 'Lihat'}
        </button>
      </div>
    </>
  )
}

/** Tombol hapus yang minta diketuk dua kali. */
export function Hapus({ children, jalan, sibuk, yakin: kata = 'Ketuk sekali lagi untuk menghapus' }: { children: string; jalan: () => void; sibuk: boolean; yakin?: string }) {
  const [yakin, setYakin] = useState(false)
  return (
    <button type="button" className="hps" disabled={sibuk} onClick={() => (yakin ? jalan() : setYakin(true))}>
      {yakin ? kata : children}
    </button>
  )
}
/** Angka dengan tombol kurang dan tambah. */
export const Hitung = ({ nilai, min, maks, ubah }: { nilai: number; min: number; maks: number; ubah: (n: number) => void }) => (
  <div className="stp">
    <button type="button" onClick={() => ubah(nilai - 1)} disabled={nilai <= min} aria-label="Kurangi"><Ikon n="kurang" /></button>
    <b className="n" aria-live="polite">{nilai}</b>
    <button type="button" onClick={() => ubah(nilai + 1)} disabled={nilai >= maks} aria-label="Tambah"><Ikon n="tambah" /></button>
  </div>
)
export const Sakelar = ({ nyala, ubah, children }: { nyala: boolean; ubah: (v: boolean) => void; children: ReactNode }) => (
  <button type="button" className="sk pt" role="switch" aria-checked={nyala} onClick={() => ubah(!nyala)}>
    <span>{children}</span><i />
  </button>
)
/** Teks biasa yang alamat webnya bisa diketuk. */
export const Teks = ({ t }: { t: string }) => (
  <>
    {t.split(/(https?:\/\/[^\s<]*[^\s<.,;:!?)\]'"])/g).map((p, i) => (i % 2 ? <a key={i} href={p} target="_blank" rel="noopener noreferrer">{p}</a> : p))}
  </>
)
export const Kosong = ({ gambar, judul, children }: { gambar: 'tidur' | 'senang'; judul: string; children?: ReactNode }) => (
  <div className="ks">
    <span className="ad"><Sirkuit n="aljabar" /><img src={`/aset/${gambar}.webp`} alt="" /></span>
    <h2>{judul}</h2>
    {children}
  </div>
)
