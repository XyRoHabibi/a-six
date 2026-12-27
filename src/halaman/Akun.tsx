import { useState, type FormEvent } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { useSearch } from '@tanstack/react-router'
import { NAMA_PERAN, PERAN, type Peran } from '../../bersama/aturan.ts'
import { Avatar, Ikon, Kepala, Lembar, Salah } from '../bagian/dasar.tsx'
import { Pilihan } from '../bagian/Pilih.tsx'
import { pesan } from '../bagian/pesan.ts'
import { kueri, qAkun, qSandiKelas, qSaya, type Akun as A } from '../data.ts'
import { api, minta } from '../klien.ts'

export const segarkan = () => Promise.all(['akun', 'anggota', 'saya'].map((k) => kueri.invalidateQueries({ queryKey: [k] })))
const keadaan = (a: A) => (!a.aktif ? 'Nonaktif' : a.sudahMasuk ? 'Sudah masuk' : a.sandiAwalSampai ? (new Date(a.sandiAwalSampai) < new Date() ? 'Sandi habis' : 'Belum masuk') : 'Belum ada sandi')

const SARING = {
  semua: { nama: 'Semua', cocok: () => true },
  belum: { nama: 'Belum masuk', cocok: (a: A) => a.aktif && !a.sudahMasuk },
  urus: { nama: 'Pengurus', cocok: (a: A) => a.aktif && a.peran !== 'anggota' },
} as const

export function Akun() {
  const { data: semua } = useSuspenseQuery(qAkun)
  const { data: saya } = useSuspenseQuery(qSaya)
  const { saring: awal } = useSearch({ strict: false })
  const [saring, setSaring] = useState<keyof typeof SARING>(awal ?? 'semua')
  const [cari, setCari] = useState('')
  const [buka, setBuka] = useState<string | null>(null)
  /* akun pengelola diatur lewat Setelan, jadi tidak ikut di daftar ini */
  const orang = semua.filter((a) => a.nim)
  const kata = cari.trim().toLowerCase()
  const tampil = orang.filter((a) => SARING[saring].cocok(a) && [a.nama, a.panggilan, a.nim].some((x) => x?.toLowerCase().includes(kata)))
  const judul = <h1>Akun <mark>anggota</mark></h1>
  const dipilih = semua.find((a) => a.id === buka)
  const tutup = () => setBuka(null)
  return (
    <>
      {saya.nim ? <Kepala ke="/panel" judul={judul} /> : <div className="jd">{judul}</div>}
      <label className="vh" htmlFor="cari">Cari anggota</label>
      <input id="cari" type="search" className="cari" placeholder="Cari nama atau NIM" autoComplete="off" value={cari} onChange={(e) => setCari(e.target.value)} />
      <div className="cp srg">
        {(Object.keys(SARING) as (keyof typeof SARING)[]).map((s) => (
          <button key={s} aria-pressed={saring === s} onClick={() => setSaring(s)}>{SARING[s].nama} {orang.filter(SARING[s].cocok).length}</button>
        ))}
      </div>
      <div className="daftar">
      {tampil.map((a) => (
        <button key={a.id} className={a.aktif ? 'rw' : 'rw mati'} onClick={() => setBuka(a.id)}>
          <Avatar a={a.avatar} nama={a.panggilan} />
          <span className="f1">
            <h3>{a.nama}</h3>
            <span className="m s">{a.panggilan}, {NAMA_PERAN[a.peran].toLowerCase()}</span>
          </span>
          <span className={a.aktif && a.sudahMasuk ? 'pb siap' : 'pb'}>{keadaan(a)}</span>
        </button>
      ))}
      </div>
      {!tampil.length && <p className="m" style={{ textAlign: 'center', margin: '26px 0' }}>{kata ? `Tidak ada yang cocok dengan "${cari.trim()}".` : 'Tidak ada anggota di sini.'}</p>}
      <button className="lu tgh" onClick={() => setBuka('baru')}><Ikon n="tambah" />Tambah anggota</button>
      {dipilih && <DataAkun key={dipilih.id} a={dipilih} tutup={tutup} />}
      {buka === 'baru' && <DataAkun tutup={tutup} dibuat={setBuka} />}
    </>
  )
}

export function DataAkun({ a, tutup, dibuat }: { a?: A; tutup: () => void; dibuat?: (id: string) => void }) {
  const { data: saya } = useSuspenseQuery(qSaya)
  const [aktif, setAktif] = useState(a?.aktif ?? true)
  const [peran, setPeran] = useState<Peran>(a?.peran ?? 'anggota')
  const m = useMutation({
    mutationFn: async (d: { nama: string; panggilan: string; nim: string; peran: Peran }) => {
      if (!a) return (await minta(api.akun.$post({ json: d }))).id
      await minta(api.akun[':id'].$put({ param: { id: a.id }, json: { ...d, nim: a.nim || d.nim ? d.nim : undefined, aktif } }))
      return null
    },
    onSuccess: async (id, d) => {
      await segarkan()
      pesan(id ? `${d.panggilan} ditambahkan` : `Data ${d.panggilan} disimpan`)
      /* anggota baru langsung dibuka lagi supaya kata sandi awalnya bisa dikirim */
      if (id) dibuat?.(id)
      else tutup()
    },
  })
  const kirim = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '')
    if (!m.isPending) m.mutate({ nama: v('nama'), panggilan: v('panggilan'), nim: v('nim'), peran })
  }
  return (
    <Lembar judul={a?.nama ?? 'Tambah anggota'} tutup={tutup}>
      {a?.aktif && a.id !== saya.id && <SandiAwal a={a} />}
      <form className="isi" onSubmit={kirim} noValidate style={{ marginTop: a?.aktif && a.id !== saya.id ? 20 : 0 }}>
        <label htmlFor="nama">Nama lengkap</label>
        <input id="nama" name="nama" maxLength={60} autoComplete="off" defaultValue={a?.nama} />
        <label htmlFor="panggilan">Nama panggilan</label>
        <input id="panggilan" name="panggilan" maxLength={14} autoComplete="off" defaultValue={a?.panggilan} />
        {(!a || a.nim) && (
          <>
            <label htmlFor="nim">NIM</label>
            <input id="nim" name="nim" inputMode="numeric" maxLength={15} autoComplete="off" defaultValue={a?.nim ?? ''} />
          </>
        )}
        <label htmlFor="peran">Peran</label>
        <Pilihan id="peran" judul="Peran" nilai={peran} ubah={setPeran} opsi={[...PERAN].reverse().map((v) => ({ v, n: NAMA_PERAN[v] }))} />
        {a && (
          <button type="button" className="sk" role="switch" aria-checked={aktif} onClick={() => setAktif(!aktif)} style={{ marginTop: 8 }}>
            Akun aktif<i />
          </button>
        )}
        {a && !aktif && <p className="m s">Setelah disimpan, {a.panggilan} dikeluarkan dari semua perangkat dan tidak tampil di daftar teman. Avatarnya bisa dipilih orang lain, data lainnya tidak dihapus.</p>}
        <Salah e={m.error?.message} />
        <button className="kirim" disabled={m.isPending}>{m.isPending ? 'Menyimpan...' : 'Simpan'}</button>
      </form>
    </Lembar>
  )
}

function SandiAwal({ a }: { a: A }) {
  const m = useMutation({
    mutationFn: () => minta(api.akun[':id'].sandi.$post({ param: { id: a.id } })),
    onSuccess: () => kueri.invalidateQueries({ queryKey: ['akun'] }),
  })
  if (!m.data)
    return (
      <div className="kd" style={{ marginTop: 0 }}>
        <p>{a.sudahMasuk ? `${a.panggilan} sudah punya kata sandi sendiri. Kalau lupa, kembalikan ke kata sandi awal. Kata sandi buatannya langsung tidak berlaku.` : a.sandiAwalSampai ? `${a.panggilan} memakai kata sandi awal dan belum menggantinya.` : `${a.panggilan} belum punya kata sandi untuk masuk.`}</p>
        <Salah e={m.error?.message} />
        <button className="bt" style={{ marginTop: 12 }} disabled={m.isPending} onClick={() => m.mutate()}>{m.isPending ? 'Sebentar...' : a.sudahMasuk ? 'Kembalikan ke kata sandi awal' : 'Tampilkan pesan untuk dikirim'}</button>
      </div>
    )
  const nim = a.nim ?? 'superadmin'
  const teks = `Halo ${a.panggilan}, ini akun aplikasi A-SIX kamu.\n\nBuka: ${location.origin}\nNIM: ${nim}\nKata sandi: ${m.data.sandi}\n\nSetelah masuk, kamu akan diminta membuat kata sandi baru. Kata sandi awal ini berlaku ${m.data.hari} hari.`
  const salin = () =>
    navigator.clipboard.writeText(teks).then(
      () => pesan('Pesan disalin'),
      () => pesan('Gagal menyalin. Tekan lama kata sandinya.'),
    )
  return (
    <div className="kd" style={{ marginTop: 0 }} role="status">
      <span className="m s">Kata sandi awal {a.panggilan}</span>
      <b className="n">{m.data.sandi}</b>
      <p className="m s">Berlaku {m.data.hari} hari dan wajib diganti saat pertama masuk.</p>
      <div className="dua">
        <a className="bt" href={`https://wa.me/?text=${encodeURIComponent(teks)}`} target="_blank" rel="noopener noreferrer">Kirim ke WA</a>
        <button className="bt muda" onClick={salin}>Salin pesan</button>
      </div>
    </div>
  )
}

/** Satu kata sandi awal untuk sekelas; masing-masing menggantinya sendiri saat pertama masuk. */
export function SandiKelas({ semua }: { semua: A[] }) {
  const { data: k } = useSuspenseQuery(qSandiKelas)
  const [ubah, setUbah] = useState(false)
  const m = useMutation({
    mutationFn: (sandi: string) => minta(api.akun['sandi-awal'].$put({ json: { sandi } })),
    onSuccess: async ({ jumlah }) => {
      await segarkan()
      setUbah(false)
      pesan(`Terpasang untuk ${jumlah} orang`)
    },
  })
  const sasaran = semua.filter((a) => a.peran !== 'super_admin' && !a.sudahMasuk)
  const habis = sasaran.some((a) => !a.sandiAwalSampai || new Date(a.sandiAwalSampai) < new Date())
  if (!k.sandi || ubah)
    return (
      <form className="kd pth isi" noValidate onSubmit={(e) => { e.preventDefault(); if (!m.isPending) m.mutate(String(new FormData(e.currentTarget).get('kelas'))) }}>
        <label htmlFor="kelas">Kata sandi untuk semua anggota</label>
        <p className="m s">Masing-masing diminta menggantinya saat pertama masuk. Yang sudah punya kata sandi sendiri tidak berubah.</p>
        <input id="kelas" name="kelas" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={40} placeholder="Paling sedikit 8 karakter" defaultValue={k.sandi ?? ''} />
        <Salah e={m.error?.message} />
        <button className="bt" disabled={m.isPending}>{m.isPending ? 'Memasang...' : `Pasang untuk ${sasaran.length} orang`}</button>
        {ubah && <button type="button" className="hps ubh" onClick={() => { m.reset(); setUbah(false) }}>Batal</button>}
      </form>
    )
  const lokal = ['localhost', '127.0.0.1'].includes(location.hostname)
  const teks = `Halo teman-teman, aplikasi kelas A-SIX sudah bisa dipakai.\n\nBuka: ${location.origin}\nNIM: NIM kamu masing-masing\nKata sandi: ${k.sandi}\n\nSegera masuk dan ganti dengan kata sandimu sendiri. Kata sandi awal ini berlaku ${k.hari} hari.`
  return (
    <div className="kd pth">
      <span className="m s">Sama untuk semua anggota</span>
      <b className="n">{k.sandi}</b>
      <p className="m s">
        {!sasaran.length ? 'Semua anggota sudah punya kata sandi sendiri.' : habis ? 'Ada yang kata sandi awalnya sudah habis. Pasang lagi supaya mereka bisa masuk.' : `Dipakai ${sasaran.length} orang yang belum menggantinya, berlaku ${k.hari} hari.`}
        {lokal && ' Aplikasinya belum online, jadi pesannya jangan dikirim dulu.'}
      </p>
      <Salah e={m.error?.message} />
      <div className="dua">
        {habis ? <button className="bt" disabled={m.isPending} onClick={() => m.mutate(k.sandi!)}>{m.isPending ? 'Memasang...' : 'Pasang lagi'}</button> : <a className="bt" href={`https://wa.me/?text=${encodeURIComponent(teks)}`} target="_blank" rel="noopener noreferrer">Kirim ke WA</a>}
        <button className="bt muda" onClick={() => setUbah(true)}>Ganti</button>
      </div>
    </div>
  )
}
