import { useState, type CSSProperties } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate, useParams, useRouter } from '@tanstack/react-router'
import { isianCatatan, JENIS_UJIAN, gambarMatkul, MATKUL, pengurus, punyaLab, type Matkul as Kode } from '../../bersama/aturan.ts'
import { HARI, hariKe, tambahHari, tulisHari } from '../../bersama/waktu.ts'
import { Hapus, Ikon, Lembar, Salah, Sirkuit, Teks } from '../bagian/dasar.tsx'
import { draf } from '../bagian/draf.ts'
import { keteranganTulis, Lonceng, namaPenulis } from '../bagian/info.tsx'
import { InfoKuliah, infoUntuk, jam, lagi, tempat, useKini, usaiUjian } from '../bagian/kuliah.tsx'
import { hitungAbsen } from '../bagian/absen.ts'
import { batasVideo, jumlahVideo } from '../bagian/lab.tsx'
import { DaftarMateri, TulisMateri } from '../bagian/materi.tsx'
import { pesan } from '../bagian/pesan.ts'
import { DaftarTugas, pilahTugas } from '../bagian/tugas.tsx'
import { kueri, qAbsen, qCatatan, qInfo, qJadwal, qLab, qMateri, qSaya, qTugas, type Catatan } from '../data.ts'
import { api, minta } from '../klien.ts'

export function Matkul() {
  const kode = useParams({ from: '/dalam/matkul/$kode' }).kode as Kode
  const router = useRouter()
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const { data: info } = useSuspenseQuery(qInfo)
  const { data: tugas } = useSuspenseQuery(qTugas)
  const { data: semuaCatatan } = useSuspenseQuery(qCatatan)
  const { data: absen } = useSuspenseQuery(qAbsen)
  const { data: lab } = useSuspenseQuery(qLab)
  const { data: semuaMateri } = useSuspenseQuery(qMateri)
  const ke = useNavigate()
  const [buka, setBuka] = useState<string | null>(null)
  const [tambah, setTambah] = useState(false)
  const modul = lab.filter((x) => x.matkul === kode)
  const materi = semuaMateri.filter((x) => x.matkul === kode)
  const { sisa, pakai } = hitungAbsen(absen, kode)
  const m = MATKUL[kode]
  const urus = pengurus(saya.peran)
  const kuliah = jadwal.kuliah.filter((k) => k.matkul === kode)
  const ujian = jadwal.ujian.filter((u) => u.matkul === kode)
  const catatan = semuaCatatan.filter((c) => c.matkul === kode)
  const { belum } = pilahTugas(tugas.filter((t) => t.matkul === kode), kini)
  const dibuka = catatan.find((c) => c.id === buka)
  const kembali = () => (router.history.canGoBack() ? router.history.back() : void router.navigate({ to: '/jadwal', replace: true }))
  return (
    <>
      <div className={`ad dt ${m.gaya}`}>
        <div className="at"><button className="bul" onClick={kembali} aria-label="Kembali"><Ikon n="kembali" /></button><Lonceng /></div>
        <Sirkuit n={m.gaya} />
        <img src={gambarMatkul(kode)} alt="" />
      </div>
      <div className={`lm ${m.gaya}`}>
        <h1>{m.nama}</h1>
        {jadwal.dosen[kode] && <p className="lm-d">{jadwal.dosen[kode]}</p>}
        <p className="m">Semester {m.semester}, {m.sks} SKS</p>
        {saya.nim && (
          <div className={punyaLab(kode) ? 'b3' : 'b3 b2k'}>
            <button style={{ '--c': 'var(--hi)' } as CSSProperties} onClick={() => ke({ to: '/absen' })}><b className="n">{sisa === null ? pakai : Math.max(0, sisa)}</b><span>{sisa === null ? 'kali tidak hadir' : 'sisa jatah absen'}</span></button>
            <button style={{ '--c': 'var(--ku)' } as CSSProperties} onClick={() => ke({ to: '/tugas' })}><b className="n">{belum.length}</b><span>tugas belum</span></button>
            {punyaLab(kode) && <button style={{ '--c': 'var(--pi)' } as CSSProperties} onClick={() => ke({ to: '/lab' })}><b className="n">{jumlahVideo(modul)}</b><span>perlu video</span></button>}
          </div>
        )}
        <div className="sb"><h2>Jadwal</h2></div>
        {ujian.map((u) => (
          <div key={u.id}>
            <div className="rw"><span><h3>{JENIS_UJIAN[u.jenis]}: {tulisHari(u.tanggal)}</h3><span className="m s">{jam(u)}, {u.ruang}{usaiUjian(u, kini) ? ', selesai' : `, ${lagi(u.tanggal, kini).toLowerCase()}`}</span></span></div>
            <InfoKuliah info={infoUntuk(info, kode, u.tanggal, kini)} />
          </div>
        ))}
        {kuliah.map((k) => {
          const terdekat = tambahHari(kini.tanggal, (k.hari - hariKe(kini.tanggal) + 7) % 7)
          return (
            <div key={k.id}>
              <div className="rw"><span><h3>{HARI[k.hari]}, {jam(k)}</h3><span className="m s">{tempat(k)}{k.praktikum && ', praktikum'}</span></span></div>
              <InfoKuliah info={infoUntuk(info, kode, terdekat, kini)} />
            </div>
          )
        })}
        {!kuliah.length && !ujian.length && <p className="rw m">Jadwalnya belum diisi.</p>}

        {(materi.length > 0 || urus) && (
          <>
            <div className="sb"><h2>Materi</h2>{materi.length > 0 && <button onClick={() => ke({ to: '/materi', search: { mk: kode } })}>Lihat semua</button>}</div>
            {materi.length > 0 && <div className="mg mg0"><DaftarMateri materi={materi.slice(0, 3)} /></div>}
            {urus && <button className="lu tgh" onClick={() => setTambah(true)}><Ikon n="tambah" />Tambah materi</button>}
          </>
        )}

        <div className="sb"><h2>Catatan</h2>{urus && catatan.length > 0 && <button onClick={() => setBuka('baru')}>Tambah</button>}</div>
        {catatan.map((c) => (
          <button key={c.id} className="rw ctn" onClick={() => setBuka(c.id)}>
            <span><span className="ist">{c.isi}</span><span className="m s">{namaPenulis(c.penulis)}, {keteranganTulis(null, c.dibuat, kini).toLowerCase()}</span></span>
          </button>
        ))}
        {!catatan.length &&
          (urus ? (
            <button className="rw ctn ksg" onClick={() => setBuka('baru')}>
              <span><h3>Tulis catatan</h3><span className="m s">Pesan dosen, materi ujian, atau yang harus dibawa.</span></span><Ikon n="tambah" />
            </button>
          ) : <p className="ko1">Belum ada catatan</p>)}

        <div className="sb"><h2>Tugas</h2></div>
        <DaftarTugas tugas={belum} />
        {!belum.length && <p className="ko1">Tidak ada tugas</p>}

        {modul.length > 0 && (
          <>
            <div className="sb"><h2>Modul lab</h2></div>
            {modul.map((x) => (
              <button key={x.id} className="rw" onClick={() => ke({ to: '/lab' })}><span className="f1"><h3>Modul {x.nomor}: {x.judul}</h3><span className="m s">{batasVideo(x)}</span></span><Ikon n="kanan" /></button>
            ))}
          </>
        )}
      </div>
      {tambah && <TulisMateri matkul={kode} tutup={() => setTambah(false)} />}
      {buka && (dibuka || buka === 'baru') &&
        (dibuka && !urus ? (
          <Lembar judul="Catatan" tutup={() => setBuka(null)}>
            <p className="bc"><Teks t={dibuka.isi} /></p>
            <p className="m s">{namaPenulis(dibuka.penulis)}, {keteranganTulis(null, dibuka.dibuat, kini).toLowerCase()}</p>
          </Lembar>
        ) : <TulisCatatan key={buka} kode={kode} c={dibuka} tutup={() => setBuka(null)} />)}
    </>
  )
}

function TulisCatatan({ kode, c, tutup }: { kode: Kode; c?: Catatan; tutup: () => void }) {
  const [isi, setIsi] = useState(c?.isi ?? draf.catatan[kode] ?? '')
  const beres = async (kata: string) => {
    if (!c) delete draf.catatan[kode]
    await kueri.invalidateQueries({ queryKey: qCatatan.queryKey })
    tutup()
    pesan(kata)
  }
  const simpan = useMutation({
    mutationFn: () => {
      const h = isianCatatan.safeParse({ isi })
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return c ? minta(api.catatan[':id'].$put({ param: { id: c.id }, json: h.data })) : minta(api.catatan[':matkul'].$post({ param: { matkul: kode }, json: h.data }))
    },
    onSuccess: () => beres('Catatan tersimpan'),
  })
  const buang = useMutation({ mutationFn: () => minta(api.catatan[':id'].$delete({ param: { id: c!.id } })), onSuccess: () => beres('Catatan dihapus') })
  const sibuk = simpan.isPending || buang.isPending
  return (
    <Lembar judul={c ? 'Ubah catatan' : 'Catatan baru'} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); simpan.mutate() }}>
        <label htmlFor="isi-catatan">{MATKUL[kode].pendek}</label>
        <textarea id="isi-catatan" rows={6} maxLength={1000} placeholder="Misalnya: bawa laptop minggu depan" value={isi} onChange={(e) => { setIsi(e.target.value); if (!c) draf.catatan[kode] = e.target.value }} />
        <Salah e={(simpan.error ?? buang.error)?.message} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : 'Simpan'}</button>
        {c && <Hapus sibuk={sibuk} jalan={() => buang.mutate()}>Hapus catatan</Hapus>}
      </form>
    </Lembar>
  )
}
