import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { FOKUS, INFO_TAUTAN, JENIS_TAUTAN, MAKS_FOKUS, MAKS_TAUTAN, MIN_SANDI, type JenisTautan } from '../../bersama/aturan.ts'
import { Ikon, IsianSandi, Lembar, Salah } from '../bagian/dasar.tsx'
import { Pilihan, PilihTanggal } from '../bagian/Pilih.tsx'
import { IsiProfil } from '../bagian/IsiProfil.tsx'
import { BarisNotif, putuskanNotif, sambungNotif } from '../bagian/notif.tsx'
import { hapusObrolan } from '../bagian/obrolan.ts'
import { pesan } from '../bagian/pesan.ts'
import { PilihanAvatar, usePakaiAvatar, usePemakai } from '../bagian/PilihanAvatar.tsx'
import { BarisVersi } from '../bagian/versi.tsx'
import { warnaBilah } from '../bagian/tema.ts'
import { kueri, qSaya, type Saya } from '../data.ts'
import { api, minta } from '../klien.ts'
import { KartuTeman } from './Beranda.tsx'

type Konsep = { lahir: string; tentang: string; fokus: string[]; lain: string; tautan: { jenis: JenisTautan; url: string }[] }
const konsepDari = (s: Saya): Konsep => ({
  lahir: s.tanggalLahir ?? '',
  tentang: s.tentang,
  fokus: s.fokus,
  lain: '',
  tautan: s.tautan.length ? s.tautan : [{ jenis: 'web', url: '' }],
})
const segarkan = () => Promise.all([kueri.invalidateQueries({ queryKey: ['saya'] }), kueri.invalidateQueries({ queryKey: ['anggota'] })])

export function Profil() {
  const { data: saya } = useSuspenseQuery(qSaya)
  const { ubah } = useSearch({ from: '/dalam/profil' })
  const [buka, setBuka] = useState<'ubah' | 'avatar' | null>(ubah ? 'ubah' : null)
  /* penandanya dilepas dari alamat, supaya isiannya tidak terbuka lagi saat kembali ke sini */
  useEffect(() => { if (ubah) history.replaceState(history.state, '', '/profil') }, [ubah])
  /* yang belum disimpan tidak hilang kalau lembarnya tidak sengaja tertutup */
  const [konsep, setKonsep] = useState<Konsep | null>(null)
  const tutup = () => setBuka(null)
  return (
    <>
      <IsiProfil
        p={{ ...saya, lahir: saya.tanggalLahir }}
        sendiri
        gantiAvatar={() => setBuka('avatar')}
        tombol={<button className="bt ubq" onClick={() => setBuka('ubah')}>Ubah profil</button>}
      />
      <KartuTeman />
      <Setelan />
      {buka === 'ubah' && (
        <UbahProfil k={konsep ?? konsepDari(saya)} setK={setKonsep} tutup={tutup} selesai={() => { setKonsep(null); tutup() }} />
      )}
      {buka === 'avatar' && <GantiAvatar saya={saya} tutup={tutup} />}
    </>
  )
}

/** Bagian bawah profil. Untuk akun pengelola, ini seluruh halamannya. */
export function Setelan() {
  const ke = useNavigate()
  const { data: saya } = useSuspenseQuery(qSaya)
  const [buka, setBuka] = useState<'sandi' | 'keluar' | null>(null)
  const [malam, setMalam] = useState(() => document.documentElement.classList.contains('gelap'))
  const tutup = () => setBuka(null)
  const gantiMalam = () => {
    const v = !malam
    setMalam(v)
    document.documentElement.classList.toggle('gelap', v)
    warnaBilah()
    try {
      localStorage.setItem('a6-malam', v ? '1' : '0')
    } catch {}
  }
  return (
    <div className="kelola-isi">
      {!saya.nim && <div className="jd"><h1>Setelan</h1></div>}
      {saya.nim && <div className="sb"><h2>Akun</h2></div>}
      {saya.nim && saya.peran === 'super_admin' && (
        <button className="rw" onClick={() => ke({ to: '/panel' })}>
          <span className="f1"><h3>Panel super admin</h3><span className="m s">Akun anggota, peran, dan kata sandi awal</span></span><Ikon n="kanan" />
        </button>
      )}
      <button className="rw" onClick={() => setBuka('sandi')}>
        <span className="f1"><h3>Ganti kata sandi</h3><span className="m s">Perangkat lain akan diminta masuk lagi</span></span><Ikon n="kanan" />
      </button>
      <BarisNotif />
      <BarisVersi />
      <button className="mm" role="switch" aria-checked={malam} onClick={gantiMalam}>
        <span className="av z"><img src="/aset/tidur.webp" alt="" /></span>
        <span><h3>Mode malam</h3><span className="s">{malam ? 'Sedang menyala' : 'Lebih nyaman di tempat gelap'}</span></span>
        <i className="tg0" />
      </button>
      <button className="hps" onClick={() => setBuka('keluar')}>Keluar dari akun</button>
      {buka === 'sandi' && <GantiSandi tutup={tutup} />}
      {buka === 'keluar' && <Keluar tutup={tutup} />}
    </div>
  )
}

function UbahProfil({ k, setK, tutup, selesai }: { k: Konsep; setK: (k: Konsep) => void; tutup: () => void; selesai: () => void }) {
  const [salah, setSalah] = useState('')
  const ubah = (b: Partial<Konsep>) => {
    setSalah('')
    m.reset()
    setK({ ...k, ...b })
  }
  const m = useMutation({
    mutationFn: (fokus: string[]) =>
      minta(api.saya.$put({ json: { tanggalLahir: k.lahir || null, tentang: k.tentang, fokus, tautan: k.tautan.filter((t) => t.url.trim()) } })),
    onSuccess: async () => {
      await segarkan()
      selesai()
      pesan('Profil disimpan')
    },
  })
  /* null berarti sudah penuh */
  const tambahLain = () => {
    const v = k.lain.trim()
    if (!v || k.fokus.some((f) => f.toLowerCase() === v.toLowerCase())) return k.fokus
    if (k.fokus.length >= MAKS_FOKUS) return null
    return [...k.fokus, FOKUS.find((f) => f.toLowerCase() === v.toLowerCase()) ?? v]
  }
  const PENUH = `Paling banyak ${MAKS_FOKUS} fokus. Lepas salah satu dulu.`
  const pilih = (f: string) =>
    k.fokus.includes(f) ? ubah({ fokus: k.fokus.filter((x) => x !== f) }) : k.fokus.length >= MAKS_FOKUS ? setSalah(PENUH) : ubah({ fokus: [...k.fokus, f] })
  const kirim = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (e.currentTarget.querySelector<HTMLInputElement>('#lahir')?.validity.badInput) return setSalah('Tanggal lahirnya belum lengkap.')
    const f = tambahLain()
    if (!f) return setSalah(PENUH)
    if (!m.isPending) m.mutate(f)
  }
  const ubahTautan = (i: number, b: Partial<Konsep['tautan'][number]>) => ubah({ tautan: k.tautan.map((t, j) => (j === i ? { ...t, ...b } : t)) })
  return (
    <Lembar judul="Ubah profil" tutup={tutup}>
      <form onSubmit={kirim} noValidate>
        <label htmlFor="tentang">Tentang</label>
        <textarea id="tentang" rows={3} maxLength={300} placeholder="Misalnya: suka bikin web, lagi belajar basis data" value={k.tentang} onChange={(e) => ubah({ tentang: e.target.value })} />
        <label htmlFor="lahir" className="la">Tanggal lahir</label>
        <PilihTanggal lahir bolehKosong id="lahir" judul="Tanggal lahir" min="1970-01-01" maks="2015-12-31" nilai={k.lahir} ubah={(lahir) => ubah({ lahir })} />
        <p className="m s" style={{ marginTop: 7 }}>Untuk fitur ulang tahun. Teman hanya melihat tanggal dan bulannya.</p>
        <p className="la">Fokus <span className="m">(paling banyak {MAKS_FOKUS})</span></p>
        <div className="cp">
          {[...FOKUS, ...k.fokus.filter((f) => !FOKUS.includes(f))].map((f) => (
            <button type="button" key={f} aria-pressed={k.fokus.includes(f)} onClick={() => pilih(f)}>{f}</button>
          ))}
        </div>
        <div className="bf">
          <label className="vh" htmlFor="lain">Fokus lain</label>
          <input id="lain" maxLength={24} autoComplete="off" placeholder="Fokus lain" value={k.lain} onChange={(e) => ubah({ lain: e.target.value })} />
          <button type="button" onClick={() => { const f = tambahLain(); if (f) ubah({ fokus: f, lain: '' }); else setSalah(PENUH) }}>Tambah</button>
        </div>
        <p className="la">Tautan & portofolio <span className="m">(boleh kosong)</span></p>
        {k.tautan.map((t, i) => (
          <div className="lt0" key={i}>
            <label className="vh" htmlFor={'jenis' + i}>Jenis tautan {i + 1}</label>
            <Pilihan id={'jenis' + i} judul={`Jenis tautan ${i + 1}`} nilai={t.jenis} ubah={(jenis) => ubahTautan(i, { jenis })} opsi={JENIS_TAUTAN.map((v) => ({ v, n: INFO_TAUTAN[v].nama, depan: <Ikon n={v} /> }))} />
            <button type="button" onClick={() => ubah({ tautan: k.tautan.filter((_, j) => j !== i) })} aria-label={`Hapus tautan ${i + 1}`}><Ikon n="hapus" /></button>
            <label className="vh" htmlFor={'url' + i}>Alamat {INFO_TAUTAN[t.jenis].nama}</label>
            <input id={'url' + i} inputMode="url" autoCapitalize="off" autoComplete="off" spellCheck={false} maxLength={200} placeholder={INFO_TAUTAN[t.jenis].contoh} value={t.url} onChange={(e) => ubahTautan(i, { url: e.target.value })} />
          </div>
        ))}
        {k.tautan.length < MAKS_TAUTAN && (
          <button type="button" className="lu" onClick={() => ubah({ tautan: [...k.tautan, { jenis: JENIS_TAUTAN.find((j) => !k.tautan.some((t) => t.jenis === j)) ?? 'lain', url: '' }] })}>
            <Ikon n="tambah" />Tambah tautan
          </button>
        )}
        <Salah e={salah || m.error?.message} />
        <button className="kirim" disabled={m.isPending}>{m.isPending ? 'Menyimpan...' : 'Simpan'}</button>
      </form>
    </Lembar>
  )
}

function GantiAvatar({ saya, tutup }: { saya: Saya; tutup: () => void }) {
  const m = usePakaiAvatar(() => {
    tutup()
    pesan('Avatar diganti')
  })
  return (
    <Lembar judul="Pilih avatar" tutup={tutup}>
      <p className="m" style={{ margin: '-4px 0 12px' }}>Satu gaya hanya untuk satu orang.</p>
      <Salah e={m.error?.message} />
      <PilihanAvatar pemakai={usePemakai()} dipilih={saya.avatar} tanda="Dipakai" kunci={m.isPending} pilih={(i) => m.mutate(i)} />
    </Lembar>
  )
}

function GantiSandi({ tutup }: { tutup: () => void }) {
  const { data: saya } = useSuspenseQuery(qSaya)
  const m = useMutation({
    mutationFn: (json: { lama: string; baru: string }) => minta(api.saya.sandi.$post({ json })),
    onSuccess: () => {
      tutup()
      void sambungNotif(saya.id)
      pesan('Kata sandi diganti')
    },
  })
  const kirim = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (!m.isPending) m.mutate({ lama: String(f.get('lama')), baru: String(f.get('baru')) })
  }
  return (
    <Lembar judul="Ganti kata sandi" tutup={tutup}>
      <form className="isi" onSubmit={kirim} noValidate>
        <IsianSandi id="lama" label="Kata sandi sekarang" autoComplete="current-password" />
        <IsianSandi id="baru" label="Kata sandi baru" autoComplete="new-password" placeholder={`Paling sedikit ${MIN_SANDI} karakter`} />
        <Salah e={m.error?.message} />
        <button className="kirim" disabled={m.isPending}>{m.isPending ? 'Menyimpan...' : 'Simpan'}</button>
      </form>
    </Lembar>
  )
}

function Keluar({ tutup }: { tutup: () => void }) {
  const m = useMutation({
    mutationFn: () => minta(api.keluar.$post()),
    /* dimuat ulang penuh supaya tidak ada data yang tertinggal di layar */
    onSuccess: async () => {
      hapusObrolan()
      await putuskanNotif()
      location.replace('/masuk?langsung=1')
    },
  })
  return (
    <Lembar judul="Keluar dari akun?" tutup={tutup}>
      <p className="m" style={{ margin: '-4px 0 14px' }}>Kamu perlu masuk lagi untuk melihat info dan tugas kelas.</p>
      <Salah e={m.error?.message} />
      <button className="kirim" disabled={m.isPending} onClick={() => m.mutate()}>Keluar</button>
      <button className="hps ubh" onClick={tutup}>Batal</button>
    </Lembar>
  )
}
