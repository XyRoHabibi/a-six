import { useState } from 'react'
import { flushSync } from 'react-dom'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { JENIS_UJIAN, MATKUL, pengurus } from '../../bersama/aturan.ts'
import { HARI, hariKe, selisihHari, tulisHari, tulisJam } from '../../bersama/waktu.ts'
import { daftarUltah } from '../bagian/asix.ts'
import { AjakNotif } from '../bagian/notif.tsx'
import { Ucapan } from '../bagian/ucapan.tsx'
import { belumDipilih } from '../bagian/voting.ts'
import { Avatar, Ikon, Kosong, Lambang, Lembar, Sirkuit } from '../bagian/dasar.tsx'
import { keteranganTulis, Lonceng, namaPenulis, TulisInfo } from '../bagian/info.tsx'
import { VideoPerlu } from '../bagian/lab.tsx'
import { berikutnya, diHari, InfoKuliah, infoTeratas, infoUntuk, jam, KartuUjian, lagi, sebutUjian, sisaUjian, tempat, ujianDekat, useKini, type Kini } from '../bagian/kuliah.tsx'
import { DaftarTugas, pilahTugas } from '../bagian/tugas.tsx'
import { qAkun, qAnggota, qInfo, qJadwal, qMateri, qSaya, qTugas, qVoting } from '../data.ts'

/* tiga yang pertama tampil di Beranda, sisanya di lembar "Lainnya" */
const FITUR = [
  { ke: '/info', nama: 'Info kelas', gambar: 'i-info' },
  { ke: '/absen', nama: 'Absen', gambar: 'i-absen' },
  { ke: '/voting', nama: 'Voting', gambar: 'i-voting' },
  { ke: '/kelompok', nama: 'Kelompok', gambar: 'i-kelompok' },
  { ke: '/materi', nama: 'Materi', gambar: 'i-materi' },
  { ke: '/galeri', nama: 'Galeri', gambar: 'i-galeri' },
  { ke: '/ultah', nama: 'Ulang tahun', gambar: 'i-ultah' },
  { ke: '/asix', nama: 'Asix AI', gambar: 'i-ai' },
] as const

/** Menu fitur dengan angka hal baru di tiap fiturnya. */
function MenuFitur({ ultah }: { ultah: number }) {
  const ke = useNavigate()
  const { data: info } = useSuspenseQuery(qInfo)
  const { data: materi } = useSuspenseQuery(qMateri)
  const { data: voting } = useSuspenseQuery(qVoting)
  const [lain, setLain] = useState(false)
  const baru: Partial<Record<string, number>> = { '/info': info.filter((i) => i.baru).length, '/materi': materi.filter((m) => m.baru).length, '/voting': belumDipilih(voting).length, '/ultah': ultah }
  const angka = (n = 0) => n > 0 && <u>{n}<span className="vh"> baru</span></u>
  /* lembarnya ditutup dulu, supaya pindah halamannya tidak tertahan */
  const buka = (f: (typeof FITUR)[number]) => { flushSync(() => setLain(false)); void ke({ to: f.ke }) }
  const tombol = (f: (typeof FITUR)[number]) => <button key={f.ke} onClick={() => buka(f)}><img src={`/aset/${f.gambar}.webp`} alt="" />{f.nama}{angka(baru[f.ke])}</button>
  return (
    <>
      <div className="ft">
        {FITUR.slice(0, 3).map(tombol)}
        <button aria-haspopup="dialog" onClick={() => setLain(true)}><img src="/aset/i-lain.webp" alt="" />Lainnya{angka(FITUR.slice(3).reduce((n, f) => n + (baru[f.ke] ?? 0), 0))}</button>
      </div>
      {lain && <Lembar judul="Fitur lainnya" tutup={() => setLain(false)}><div className="ft fl">{FITUR.slice(3).map(tombol)}</div></Lembar>}
    </>
  )
}

const sapaan = (menit: number) => {
  const j = menit / 60
  return j < 4 ? 'Malam' : j < 11 ? 'Pagi' : j < 15 ? 'Siang' : j < 18 ? 'Sore' : 'Malam'
}

export function KartuTeman() {
  const ke = useNavigate()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qAnggota)
  const kelas = semua.filter((a) => a.nim)
  return (
    <button className="kt tms" onClick={() => ke({ to: '/teman' })}>
      <span className="tmp">{kelas.filter((a) => a.id !== saya.id).sort((a, b) => Number(a.avatar === null) - Number(b.avatar === null)).slice(0, 5).map((a) => <Avatar key={a.id} a={a.avatar} nama={a.panggilan} />)}</span>
      <span className="tmt">
        <span><h3>Teman sekelas</h3><span className="m s">Lihat profil {kelas.length} orang</span></span>
        <Ikon n="kanan" />
      </span>
    </button>
  )
}

/** Pengingat ujian atau kuliah yang sedang berlangsung, atau yang berikutnya. */
function KuliahBerikut({ kini }: { kini: Kini }) {
  const ke = useNavigate()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const { data: info } = useSuspenseQuery(qInfo)
  const u = ujianDekat(jadwal, kini)
  const b = u ? { k: u, tanggal: u.tanggal, hari: selisihHari(kini.tanggal, u.tanggal) } : berikutnya(jadwal, kini)
  if (!b)
    return (
      <Kosong gambar="tidur" judul="Jadwal belum diisi">
        {saya.peran === 'super_admin' ? <button className="bt" onClick={() => ke({ to: '/jadwal-tetap' })}>Isi jadwal</button> : <p className="m">Muncul di sini setelah super admin mengisinya.</p>}
      </Kosong>
    )
  const { k, hari, tanggal } = b
  const jalan = hari === 0 && k.mulai <= kini.menit
  const sisa = k.mulai - kini.menit
  const letak = 'jenis' in k ? k.ruang : tempat(k)
  const besar = hari > 7 ? <><span className="n">{hari}</span> hari lagi</>
    : hari ? <span className="n">{tulisJam(k.mulai)}</span>
    : jalan ? <>Sampai jam<br /><span className="n">{tulisJam(k.selesai)}</span></>
    : sisa < 100 ? <><span className="n">{sisa}</span> menit lagi</>
    : <><span className="n">{Math.floor(sisa / 60)}</span> jam{sisa % 60 ? ` ${sisa % 60} menit` : ''} lagi</>
  const pengumuman = infoUntuk(info, k.matkul, tanggal, kini).filter((i) => i.id !== infoTeratas(info, kini)?.id)
  return (
    <>
      <div className={`hr0 ${MATKUL[k.matkul].gaya}`}>
        <button className="at0" style={{ width: '100%' }} onClick={() => ke({ to: '/matkul/$kode', params: { kode: k.matkul } })}>
          <Sirkuit n={MATKUL[k.matkul].gaya} />
          <img src={`/aset/${MATKUL[k.matkul].gambar}.webp`} alt="" />
          <span className="ki">
            <b>{u && `${JENIS_UJIAN[u.jenis]} `}{(jalan ? 'Sekarang' : hari === 0 ? `Jam ${k.mulai % 60 ? tulisJam(k.mulai) : k.mulai / 60} nanti` : hari === 1 ? 'Besok' : HARI[hariKe(tanggal)] + (hari >= 7 ? ' depan' : '')).replace(/^./, (h) => (u ? h.toLowerCase() : h))}</b>
            <h2>{MATKUL[k.matkul].pendek}</h2>
            {u ? <span className="dh">Bawa kartu ujian</span> : jadwal.dosen[k.matkul] && <span className="dh">{jadwal.dosen[k.matkul]}</span>}
            <span className="rg">{besar}<br />{letak}, {jam(k)}</span>
          </span>
        </button>
      </div>
      <InfoKuliah info={pengumuman} />
    </>
  )
}

/** Ujian sesudah yang tampil di kartu besar. */
function UjianNanti({ kini }: { kini: Kini }) {
  const ke = useNavigate()
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const { data: info } = useSuspenseQuery(qInfo)
  const sisa = sisaUjian(jadwal, kini)
  if (sisa.length < 2 || !ujianDekat(jadwal, kini)) return null
  return (
    <>
      <div className="sb"><h2>{sebutUjian(sisa).replace(/^u/, 'U')} berikutnya</h2><button onClick={() => ke({ to: '/jadwal' })}>Lihat semua</button></div>
      <div className="ujh">{sisa.slice(1, 4).map((u) => <KartuUjian key={u.id} u={u} kini={kini} info={info} tanda={`${lagi(u.tanggal, kini)}: `} />)}</div>
    </>
  )
}

function KuliahHariIni({ kini }: { kini: Kini }) {
  const ke = useNavigate()
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const { data: info } = useSuspenseQuery(qInfo)
  if (!jadwal.kuliah.length) return null
  const semua = diHari(jadwal, kini.tanggal)
  const urut = [...semua.filter((k) => k.selesai > kini.menit), ...semua.filter((k) => k.selesai <= kini.menit)]
  return (
    <>
      <div className="sb"><h2>Kuliah hari ini</h2><button onClick={() => ke({ to: '/jadwal' })}>Lihat jadwal</button></div>
      {urut.length > 0 && (
        <div className="gs">
          {urut.map((k) => {
            const usai = k.selesai <= kini.menit
            const ada = !usai && infoUntuk(info, k.matkul, kini.tanggal, kini).length > 0
            return (
              <button key={k.id} className="sp" onClick={() => ke({ to: '/matkul/$kode', params: { kode: k.matkul } })}>
                <span className={`ad ${MATKUL[k.matkul].gaya}`}>
                  <Sirkuit n={MATKUL[k.matkul].gaya} /><img src={`/aset/${MATKUL[k.matkul].gambar}.webp`} alt="" />
                  <span className={ada ? 'lb p' : 'lb'}>{usai ? 'Selesai' : ada ? 'Ada info' : k.mulai <= kini.menit ? 'Sekarang' : tulisJam(k.mulai)}</span>
                </span>
                <h3>{MATKUL[k.matkul].pendek}</h3>
                <span className="m s">{jadwal.dosen[k.matkul] && <>{jadwal.dosen[k.matkul]}<br /></>}{tulisJam(k.mulai)}, {tempat(k)}</span>
              </button>
            )
          })}
        </div>
      )}
      {!urut.length && <p className="rw m">Tidak ada kuliah hari ini.</p>}
    </>
  )
}

export function Beranda() {
  const ke = useNavigate()
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: info } = useSuspenseQuery(qInfo)
  const { data: tugas } = useSuspenseQuery(qTugas)
  const { data: anggota } = useSuspenseQuery(qAnggota)
  const [ucap, setUcap] = useState<string | null>(null)
  const ultah = daftarUltah(anggota, kini).filter((x) => !x.lagi)
  const penerima = anggota.find((a) => a.id === ucap)
  const [tulis, setTulis] = useState(false)
  const { belum } = pilahTugas(tugas, kini)
  const teratas = infoTeratas(info, kini)
  const pengelola = saya.peran === 'super_admin'
  const { data: akun } = useQuery({ ...qAkun, enabled: pengelola })
  const kelas = akun?.filter((a) => a.aktif && a.nim)
  const kurang = saya.nim && (!saya.tanggalLahir || !saya.tentang)
  return (
    <>
      <div className="hd">
        <button className="sp0 hk" onClick={() => ke({ to: '/profil' })} aria-label={`${sapaan(kini.menit)}, ${saya.panggilan}. Buka profil`}>
          <Avatar a={saya.avatar} nama={saya.panggilan} />
          <span><span className="m s">A-SIX, {tulisHari(kini.tanggal).replace(',', '')}</span><h1>{sapaan(kini.menit)}, <mark>{saya.panggilan}</mark></h1></span>
        </button>
        <Lonceng />
      </div>
      <div className="brd">
      <div>
        <KuliahBerikut kini={kini} />
        <MenuFitur ultah={ultah.length} />
        <UjianNanti kini={kini} />
        {ultah.map(({ o }) => (
          <button key={o.id} className="rw ulr" onClick={() => (o.id === saya.id ? ke({ to: '/ultah' }) : setUcap(o.id))}>
            <Avatar a={o.avatar} nama={o.panggilan} />
            <span className="f1"><h3>{o.id === saya.id ? `Selamat ulang tahun, ${o.panggilan}!` : `${o.panggilan} ulang tahun hari ini`}</h3><span className="m s">{o.id === saya.id ? 'Dari teman-teman A-SIX' : 'Kirim ucapan'}</span></span><Ikon n="kanan" />
          </button>
        ))}
        <AjakNotif />
      </div>
      <div>
        {teratas && (
          <section className="ct">
            <header>
              <span className="av ifo"><img src="/aset/i-info.webp" alt="" /></span>
              <div><h3>{namaPenulis(teratas.penulis)}</h3><p className="s">{keteranganTulis(teratas.penulis, teratas.dibuat, kini)}</p></div>
            </header>
            <p className="is">{teratas.isi}</p>
            <button className="bt" onClick={() => ke({ to: '/info' })}>Lihat semua info</button>
          </section>
        )}
        {!info.length && pengurus(saya.peran) && (
          <button className="rw ctn ksg tb" onClick={() => setTulis(true)}><span><h3>Tulis info</h3><span className="m s">Muncul di sini untuk sekelas</span></span><Ikon n="tambah" /></button>
        )}
        <div className="sb"><h2>Tugas</h2><button onClick={() => ke({ to: '/tugas' })}>Lihat semua</button></div>
        <DaftarTugas tugas={belum.slice(0, 3)} />
        {!belum.length && (
          <article className="tg aljabar">
            <span className="ad th aljabar"><img src="/aset/senang.webp" alt="" /></span>
            <div><h3>{tugas.length ? 'Semua tugas selesai' : 'Belum ada tugas'}</h3><p className="m s">Tidak ada yang perlu dikumpul.</p></div>
          </article>
        )}
        <VideoPerlu judul="Video studi kasus" />
      </div>
      <div className="brd-bawah">
      <KuliahHariIni kini={kini} />
      {pengelola && (
        <section className="ls ok">
          <Sirkuit n="orkom" />
          <div>
            <h2>Panel super admin</h2>
            <p>{kelas ? `${kelas.filter((a) => a.sudahMasuk).length} dari ${kelas.length} orang sudah punya kata sandi` : 'Memuat...'}</p>
          </div>
          <button className="bt" onClick={() => ke({ to: '/panel' })}>Buka panel</button>
          <img src="/aset/orkom.webp" alt="" />
        </section>
      )}
      {kurang && (
        <section className="ls">
          <Sirkuit n="diskrit" />
          <div>
            <h2>Lengkapi profilmu</h2>
            <p>{saya.tanggalLahir ? 'Ceritakan sedikit tentang kamu ke teman sekelas' : 'Isi tanggal lahir, supaya ulang tahunmu tidak terlewat'}</p>
          </div>
          <button className="bt" onClick={() => ke({ to: '/profil', search: { ubah: true } })}>Isi sekarang</button>
          <img src="/aset/senang.webp" alt="" />
        </section>
      )}
      <KartuTeman />
      </div>
      </div>
      {penerima && <Ucapan o={penerima} tutup={() => setUcap(null)} />}
      <div className="tl">
        <Sirkuit n="orkom" />
        <Lambang />
        <p>Defined by Code, United by Soul<span>A-SIX Infinity</span></p>
      </div>
      {tulis && <TulisInfo tutup={() => setTulis(false)} />}
    </>
  )
}
