import { useState, type CSSProperties } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { JENIS_UJIAN, MATKUL, pengurus } from '../../bersama/aturan.ts'
import { HARI, hariKe, rentang, seninDari, tambahHari, tulisHari, tulisJam } from '../../bersama/waktu.ts'
import { Ikon, Kosong, Sirkuit } from '../bagian/dasar.tsx'
import { Lonceng, TulisInfo } from '../bagian/info.tsx'
import { DaftarUjian, diHari, InfoKuliah, KartuUjian, infoUntuk, jam, sebutUjian, sisaUjian, tempat, useKini } from '../bagian/kuliah.tsx'
import { qInfo, qJadwal, qSaya } from '../data.ts'

const besar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const SIMPAN = 'a6-jadwal'
const bacaMingguan = () => { try { return localStorage.getItem(SIMPAN) === '1' } catch { return false } }
/* hari yang sedang dilihat, supaya tetap sama saat kembali dari halaman mata kuliah */
let terakhir: { hari: string; saat: string } | null = null
let lihatUjian: boolean | null = null

export function Jadwal() {
  const ke = useNavigate()
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const { data: info } = useSuspenseQuery(qInfo)
  const [mingguan, setMingguan] = useState(bacaMingguan)
  /* selama masih ada ujian, itu yang dibuka lebih dulu */
  const [mauUjian, setMauUjian] = useState(() => lihatUjian ?? sisaUjian(jadwal, kini).length > 0)
  const ujian = mauUjian && jadwal.ujian.length > 0
  const [pilih, setPilih] = useState(() => (terakhir?.saat === kini.tanggal ? terakhir.hari : kini.tanggal))
  const [tulis, setTulis] = useState(false)
  const lihat = (tanggal: string) => {
    terakhir = { hari: tanggal, saat: kini.tanggal }
    setPilih(tanggal)
  }
  const bukaUjian = (v: boolean) => { lihatUjian = v; setMauUjian(v) }
  const gantiTampilan = (v: boolean) => {
    bukaUjian(false)
    setMingguan(v)
    try { localStorage.setItem(SIMPAN, v ? '1' : '0') } catch { /* mode pribadi */ }
  }
  const senin = seninDari(pilih)
  const depan = senin > kini.tanggal
  const minggu = HARI.map((_, i) => tambahHari(senin, i))
  const hari = HARI[hariKe(pilih)]!
  const daftar = diHari(jadwal, pilih)
  const ujianIni = jadwal.ujian.filter((u) => u.tanggal === pilih)
  const iniHari = pilih === kini.tanggal
  const buka = (kode: string) => ke({ to: '/matkul/$kode', params: { kode } })
  const urus = pengurus(saya.peran)
  return (
    <>
      <div className="jd">
        <h1>Jadwal <mark style={{ '--w': 'var(--ku)' } as CSSProperties}>{ujian ? sebutUjian(jadwal.ujian) : mingguan ? (depan ? 'minggu depan' : 'minggu ini') : hari}</mark></h1>
        <Lonceng />
      </div>
      <div className={jadwal.ujian.length ? 'pj pj3' : 'pj'} role="group" aria-label="Tampilan jadwal">
        {[false, true].map((v) => <button key={String(v)} aria-pressed={!ujian && mingguan === v} onClick={() => gantiTampilan(v)}>{v ? 'Mingguan' : 'Harian'}</button>)}
        {jadwal.ujian.length > 0 && <button aria-pressed={ujian} onClick={() => bukaUjian(true)}>{besar(sebutUjian(jadwal.ujian))}</button>}
      </div>
      {ujian ? (
        <>
          <p className="ntp">Kartu ujian wajib dibawa selama ujian.</p>
          <DaftarUjian ujian={jadwal.ujian} kini={kini} info={info} />
        </>
      ) : <div className="mgp">
        <span>{rentang(minggu[0]!, minggu[6]!)}</span>
        <button onClick={() => lihat(depan ? kini.tanggal : tambahHari(senin, 7))}>{depan ? 'Minggu ini' : 'Minggu depan'}</button>
      </div>}
      {ujian ? null : mingguan ? (
        <div className="mgu">
          {minggu.map((t, i) => (
            <section key={t} className={t === kini.tanggal ? 'kini' : ''}>
              <button className="hr1" onClick={() => { lihat(t); gantiTampilan(false) }} aria-label={`${tulisHari(t)}${t === kini.tanggal ? ', hari ini' : ''}. Lihat harian`}>{HARI[i]!.slice(0, 3)}<b>{Number(t.slice(8))}</b></button>
              <div>
                {jadwal.ujian.filter((u) => u.tanggal === t).map((u) => <KartuUjian key={u.id} u={u} kini={kini} info={info} tanda={`${JENIS_UJIAN[u.jenis]} `} />)}
                {diHari(jadwal, t).map((k) => {
                  const usai = t === kini.tanggal && k.selesai <= kini.menit
                  return (
                    <button key={k.id} className={`kl mb ${MATKUL[k.matkul].gaya} ${usai ? 'lw' : ''}`} onClick={() => buka(k.matkul)}>
                      <img src={`/aset/${MATKUL[k.matkul].gambar}.webp`} alt="" />
                      <h2>{MATKUL[k.matkul].pendek}</h2>
                      {jadwal.dosen[k.matkul] && <p className="ds">{jadwal.dosen[k.matkul]}</p>}
                      <p>{jam(k)}, <span>{usai ? 'selesai' : tempat(k)}</span></p>
                      {!usai && infoUntuk(info, k.matkul, t, kini).length > 0 && <span className="lb p">Ada info</span>}
                    </button>
                  )
                })}
                {!diHari(jadwal, t).length && !jadwal.ujian.some((u) => u.tanggal === t) && <p className="ko1">Tidak ada kuliah</p>}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <>
          <div className="dn">
            {minggu.map((t, i) => (
              <button key={t} className={diHari(jadwal, t).length || jadwal.ujian.some((u) => u.tanggal === t) ? '' : 'ko'} aria-pressed={t === pilih} aria-label={`${tulisHari(t)}${t === kini.tanggal ? ', hari ini' : ''}`} onClick={() => lihat(t)}>
                {HARI[i]!.slice(0, 3)}<b>{Number(t.slice(8))}</b><i />
              </button>
            ))}
          </div>
          {ujianIni.length > 0 && <div className="ujh">{ujianIni.map((u) => <KartuUjian key={u.id} u={u} kini={kini} info={info} tanda={`${JENIS_UJIAN[u.jenis]} `} />)}</div>}
          {daftar.map((k, i) => {
            const usai = iniHari && k.selesai <= kini.menit
            const jalan = iniHari && !usai && k.mulai <= kini.menit
            const lagi = k.mulai - kini.menit
            return (
              <article key={k.id}>
                {iniHari && lagi > 0 && (!i || daftar[i - 1]!.mulai <= kini.menit) && <p className="sk0">Sekarang {tulisJam(kini.menit)}<i /></p>}
                <button className={`kl ${MATKUL[k.matkul].gaya} ${usai ? 'lw' : ''}`} onClick={() => buka(k.matkul)}>
                  <Sirkuit n={MATKUL[k.matkul].gaya} />
                  <img src={`/aset/${MATKUL[k.matkul].gambar}.webp`} alt="" />
                  <span className="j">{jam(k)}</span>
                  <h2>{MATKUL[k.matkul].pendek}</h2>
                  {jadwal.dosen[k.matkul] && <p className="ds">{jadwal.dosen[k.matkul]}</p>}
                  <p>{tempat(k)}{k.praktikum && ', praktikum'}</p>
                  {usai ? <span className="lb">Selesai</span> : jalan ? <span className="lb p">Sedang berlangsung</span> : iniHari && lagi < 120 && <span className="lb">{lagi} menit lagi</span>}
                </button>
                <InfoKuliah info={infoUntuk(info, k.matkul, pilih, kini)} />
              </article>
            )
          })}
          {!daftar.length && !ujianIni.length &&
            (jadwal.kuliah.length ? (
              <Kosong gambar="tidur" judul="Tidak ada kuliah"><p className="m">Hari {hari} kosong, boleh istirahat.</p></Kosong>
            ) : (
              <Kosong gambar="tidur" judul="Jadwal belum diisi"><p className="m">Muncul di sini setelah super admin mengisinya.</p></Kosong>
            ))}
        </>
      )}
      <div className="aksi">
        {urus && (
          <button className="rw ctn ksg tb" onClick={() => setTulis(true)}>
            <span><h3>Umumkan perubahan</h3><span className="m s">Untuk pindah ruang atau jam sementara</span></span><Ikon n="kanan" />
          </button>
        )}
        {saya.peran === 'super_admin' && (
          <button className="rw ctn ksg tb" onClick={() => ke({ to: '/jadwal-tetap' })}>
            <span><h3>Ubah jadwal tetap</h3><span className="m s">Kuliah, dosen, dan ujian</span></span><Ikon n="kanan" />
          </button>
        )}
      </div>
      {tulis && <TulisInfo tutup={() => setTulis(false)} />}
    </>
  )
}
