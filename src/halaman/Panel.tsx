/* Halaman pertama super admin: keadaan akun sekelas, kata sandi awal, dan pengurus. */
import { useState } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { NAMA_PERAN, type Peran } from '../../bersama/aturan.ts'
import { Avatar, Ikon, Kepala, Lembar, Salah, Sirkuit } from '../bagian/dasar.tsx'
import { sudahTutup } from '../bagian/voting.ts'
import { pesan } from '../bagian/pesan.ts'
import { qAkun, qInfo, qJadwal, qKelompok, qLab, qMateri, qSandiKelas, qSaya, qTugas, qVoting, type Akun } from '../data.ts'
import { api, minta } from '../klien.ts'
import { DataAkun, SandiKelas, segarkan } from './Akun.tsx'

export function Panel() {
  const ke = useNavigate()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qAkun)
  const { data: sandi } = useSuspenseQuery(qSandiKelas)
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const { data: info } = useSuspenseQuery(qInfo)
  const { data: tugas } = useSuspenseQuery(qTugas)
  const { data: lab } = useSuspenseQuery(qLab)
  const { data: materi } = useSuspenseQuery(qMateri)
  const { data: kelompok } = useSuspenseQuery(qKelompok)
  const { data: voting } = useSuspenseQuery(qVoting)
  const votingJalan = voting.filter((v) => !sudahTutup(v)).length
  const tugasKelas = tugas.filter((t) => !t.pribadi && Date.parse(t.batas) > Date.now()).length
  const [buka, setBuka] = useState<string | null>(null)
  const [tunjuk, setTunjuk] = useState<'keti' | 'admin' | null>(null)
  const kelas = semua.filter((a) => a.aktif && a.nim).sort((a, b) => a.panggilan.localeCompare(b.panggilan))
  const sudah = kelas.filter((a) => a.sudahMasuk).length
  const keti = kelas.filter((a) => a.peran === 'keti')
  const pengurus = [...keti, ...kelas.filter((a) => a.peran === 'admin')]
  const dipilih = semua.find((a) => a.id === buka)
  const judul = <h1>Panel <mark>super admin</mark></h1>
  return (
    <>
      {saya.nim ? <Kepala ke="/" judul={judul} /> : <div className="jd">{judul}</div>}
      <div className="pnl">
        <section className="ls ok">
          <Sirkuit n="orkom" />
          <div>
            <h2>{sudah} dari {kelas.length} sudah masuk</h2>
            <p>{sudah === kelas.length ? 'Semua anggota sudah memakai aplikasinya' : sandi.sandi ? `${kelas.length - sudah} orang lagi belum masuk` : 'Pasang kata sandi awal dulu supaya mereka bisa masuk'}</p>
          </div>
          <button className="bt" onClick={() => ke({ to: '/akun', search: sudah < kelas.length ? { saring: 'belum' } : {} })}>{sudah < kelas.length ? 'Lihat yang belum' : 'Lihat anggota'}</button>
          <img src="/aset/matkul/orkom.webp" alt="" />
        </section>
        <section className="pnl-isi">
          <div className="sb"><h2>Isi aplikasi</h2></div>
          {([
            ['/jadwal-tetap', 'i-jadwal', 'Jadwal tetap', `Semester ${jadwal.semester}, ${jadwal.kuliah.length ? `${jadwal.kuliah.length} kuliah seminggu` : 'belum diisi'}`],
            ['/info', 'i-info', 'Info kelas', info.length ? `${info.length} info` : 'Belum ada info'],
            ['/tugas', 'i-tugas', 'Tugas kelas', tugasKelas ? `${tugasKelas} belum lewat batasnya` : 'Tidak ada yang berjalan'],
            ['/lab', 'i-lab', 'Modul lab', lab.length ? `${lab.length} modul` : 'Belum ada modul'],
            ['/materi', 'i-materi', 'Materi kuliah', materi.length ? `${materi.length} materi` : 'Belum ada materi'],
            ['/kelompok', 'i-kelompok', 'Kelompok', kelompok.length ? `${kelompok.length} pembagian` : 'Belum ada pembagian'],
            ['/voting', 'i-voting', 'Voting', votingJalan ? `${votingJalan} sedang berjalan` : 'Tidak ada yang berjalan'],
          ] as const).map(([to, gambar, nama, ket]) => (
            <button key={to} className="rw ig" onClick={() => ke({ to })}><img src={`/aset/${gambar}.webp`} alt="" /><span className="f1"><h3>{nama}</h3><span className="m s">{ket}</span></span><Ikon n="kanan" /></button>
          ))}
        </section>
        <section className="pnl-kelas">
          <div className="sb"><h2>Anggota kelas</h2><button onClick={() => ke({ to: '/akun' })}>Kelola</button></div>
          <div className="kt og">
            {kelas.map((a) => (
              <button key={a.id} className={a.sudahMasuk ? undefined : 'belum'} onClick={() => setBuka(a.id)}>
                <Avatar a={a.avatar} nama={a.panggilan} />
                <b>{a.panggilan}</b>
                <span className="m">{a.sudahMasuk ? 'Sudah' : 'Belum'}<span className="vh"> masuk</span></span>
              </button>
            ))}
          </div>
        </section>
        <section className="pnl-sandi">
          <div className="sb"><h2>Kata sandi awal</h2></div>
          <SandiKelas semua={kelas} />
        </section>
        <section className="pnl-urus">
          <div className="sb"><h2>Pengurus</h2></div>
          {!keti.length && (
            <button className="rw" onClick={() => setTunjuk('keti')}>
              <span className="f1"><h3>Ketua tingkat belum ditentukan</h3><span className="m s">Pilih dari anggota kelas</span></span><Ikon n="kanan" />
            </button>
          )}
          {pengurus.map((a) => (
            <button key={a.id} className="rw" onClick={() => setBuka(a.id)}>
              <Avatar a={a.avatar} nama={a.panggilan} />
              <span className="f1"><h3>{a.panggilan}</h3><span className="m s">{NAMA_PERAN[a.peran]}</span></span><Ikon n="kanan" />
            </button>
          ))}
          <button className="lu tgh" onClick={() => setTunjuk('admin')}><Ikon n="tambah" />Tambah admin</button>
          <p className="m s">Ketua tingkat dan admin yang bisa menulis tugas, info, materi, modul lab, dan kelompok untuk sekelas.</p>
        </section>
      </div>
      {dipilih && <DataAkun key={dipilih.id} a={dipilih} tutup={() => setBuka(null)} />}
      {tunjuk && <Tunjuk peran={tunjuk} calon={kelas.filter((a) => a.peran === 'anggota' || (tunjuk === 'keti' && a.peran === 'admin'))} tutup={() => setTunjuk(null)} />}
    </>
  )
}

function Tunjuk({ peran, calon, tutup }: { peran: Peran; calon: Akun[]; tutup: () => void }) {
  const m = useMutation({
    mutationFn: (a: Akun) => minta(api.akun[':id'].$put({ param: { id: a.id }, json: { nama: a.nama, panggilan: a.panggilan, nim: a.nim ?? undefined, aktif: a.aktif, peran } })),
    onSuccess: async (_, a) => {
      await segarkan()
      tutup()
      pesan(`${a.panggilan} sekarang ${NAMA_PERAN[peran].toLowerCase()}`)
    },
  })
  return (
    <Lembar judul={peran === 'keti' ? 'Pilih ketua tingkat' : 'Tambah admin'} tutup={tutup}>
      <Salah e={m.error?.message} />
      {calon.map((a) => (
        <button key={a.id} className="rw" disabled={m.isPending} onClick={() => m.mutate(a)}>
          <Avatar a={a.avatar} nama={a.panggilan} />
          <span className="f1"><h3>{a.nama}</h3><span className="m s">{a.panggilan}, {NAMA_PERAN[a.peran].toLowerCase()}</span></span>
        </button>
      ))}
    </Lembar>
  )
}
