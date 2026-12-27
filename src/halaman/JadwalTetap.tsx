/* Semester kelas ini, dan jadwal tiap mata kuliahnya yang berulang tiap minggu. Hanya super admin. */
import { useState, type CSSProperties, type ReactNode } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { isianKuliah, isianMasa, isianUjian, JENIS_UJIAN, jumlahSks, kodeSemester, gambarMatkul, MATKUL, punyaLab, SEMESTER, type JenisUjian, type Matkul } from '../../bersama/aturan.ts'
import { bacaJam, HARI, tulisHari, tulisJam } from '../../bersama/waktu.ts'
import { Hapus, Ikon, Kepala, Lembar, Sakelar, Salah, Sirkuit } from '../bagian/dasar.tsx'
import { TulisInfo } from '../bagian/info.tsx'
import { jam, namaUjian, OpsiMatkul, tempat, useMatkul } from '../bagian/kuliah.tsx'
import { pesan } from '../bagian/pesan.ts'
import { kueri, qJadwal, qLab, qSaya, type Kuliah, type Ujian } from '../data.ts'
import { api, minta } from '../klien.ts'

const sks = (k: Matkul) => `${MATKUL[k].sks} SKS${punyaLab(k) ? ', ada lab' : ''}`
const segarkan = async (tutup: () => void, kata: string) => {
  await Promise.all([qJadwal, qLab].map((q) => kueri.invalidateQueries({ queryKey: q.queryKey })))
  tutup()
  pesan(kata)
}

export function JadwalTetap() {
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const { semester, aktif } = useMatkul()
  const [buka, setBuka] = useState<{ matkul: Matkul; k?: Kuliah } | null>(null)
  const [tulis, setTulis] = useState(false)
  const [uji, setUji] = useState<Ujian | 'baru' | null>(null)
  const [masa, setMasa] = useState(false)
  const [ganti, setGanti] = useState(false)
  const belum = kodeSemester(semester).filter((k) => !jadwal.kuliah.some((x) => x.matkul === k))
  const wajib = belum.filter((k) => !MATKUL[k].pilihan)
  const pilihan = belum.filter((k) => MATKUL[k].pilihan)
  const judul = <h1>Jadwal <mark style={{ '--w': 'var(--ku)' } as CSSProperties}>tetap</mark></h1>
  const kosong = (k: Matkul) => (
    <Baris key={k} kode={k} ikon="tambah" buka={() => setBuka({ matkul: k })}>
      <span className="m s">{sks(k)}{jadwal.dosen[k] && `, ${jadwal.dosen[k]}`}</span>
    </Baris>
  )
  return (
    <>
      {saya.nim ? <Kepala ke="/jadwal" judul={judul} /> : <div className="jd">{judul}</div>}
      <section className="ls ok">
        <Sirkuit n="orkom" />
        <div><h2>Semester {semester}</h2><p>{aktif.length ? `${aktif.length} mata kuliah, ${jumlahSks(aktif)} SKS` : 'Pilih mata kuliahnya di bawah'}</p></div>
        <button className="bt" onClick={() => setGanti(true)}>Ganti semester</button>
        <img src="/aset/asix.webp" alt="" />
      </section>
      <div className="jt">
        <div>
          {wajib.length > 0 && (
            <section>
              <div className="sb"><h2>Belum diatur</h2><span className="m">{wajib.length} mata kuliah</span></div>
              {wajib.map(kosong)}
            </section>
          )}
          {jadwal.kuliah.length > 0 && (
            <section>
              <div className="sb"><h2>Sudah diatur</h2></div>
              {jadwal.kuliah.map((k) => (
                <Baris key={k.id} kode={k.matkul} ikon="kanan" buka={() => setBuka({ matkul: k.matkul, k })}>
                  <span className="s jw">{HARI[k.hari]}, {jam(k)}</span>
                  <span className="m s">{tempat(k)}{k.praktikum && ', praktikum'}</span>
                  <span className="m s">{jadwal.dosen[k.matkul] ?? 'Nama dosen belum diisi'}</span>
                </Baris>
              ))}
            </section>
          )}
          {pilihan.length > 0 && (
            <section>
              <div className="sb"><h2>Mata kuliah pilihan</h2></div>
              <p className="m at1">Atur jadwalnya hanya untuk yang diambil kelas ini. Yang lain tidak muncul di anggota.</p>
              {pilihan.map(kosong)}
            </section>
          )}
        </div>
        <section>
          <div className="sb"><h2>Jadwal ujian</h2></div>
          {jadwal.ujian.map((u) => (
            <Baris key={u.id} kode={u.matkul} nama={namaUjian(u)} ikon="kanan" buka={() => setUji(u)}>
              <span className="s jw">{tulisHari(u.tanggal)}</span>
              <span className="m s">{jam(u)}, {u.ruang}</span>
            </Baris>
          ))}
          <button className="lu tgh" onClick={() => setUji('baru')}><Ikon n="tambah" />Tambah ujian</button>
          <div className="sb"><h2>Masa kuliah</h2></div>
          <button className="rw" onClick={() => setMasa(true)}>
            <span className="f1"><h3>{jadwal.masa ? `${tulisHari(jadwal.masa.mulai)} sampai ${tulisHari(jadwal.masa.selesai)}` : 'Belum diisi'}</h3><span className="m s">{jadwal.masa ? 'Pengingat kuliah hanya dikirim di antara tanggal ini' : 'Isi supaya pengingat kuliah mulai dikirim'}</span></span>
          </button>
          <div className="sb"><h2>Pindah sementara</h2></div>
          <p className="m at1">Kalau ruangan atau jamnya hanya berubah sebentar, jadwalnya tidak usah diubah. Cukup umumkan.</p>
          <button className="lu tgh" onClick={() => setTulis(true)}>Umumkan perubahan</button>
        </section>
      </div>
      {buka && <UbahKuliah key={buka.k?.id ?? 'baru'} matkul={buka.matkul} awal={buka.k} dosen={jadwal.dosen[buka.matkul] ?? ''} lagi={() => setBuka({ matkul: buka.matkul })} tutup={() => setBuka(null)} />}
      {uji && <UbahUjian awal={uji === 'baru' ? undefined : uji} tutup={() => setUji(null)} />}
      {ganti && <GantiSemester kini={semester} tutup={() => setGanti(false)} />}
      {masa && <UbahMasa awal={jadwal.masa} tutup={() => setMasa(false)} />}
      {tulis && <TulisInfo tutup={() => setTulis(false)} />}
    </>
  )
}

function Baris({ kode, nama, ikon, buka, children }: { kode: Matkul; nama?: string; ikon: 'tambah' | 'kanan'; buka: () => void; children: ReactNode }) {
  const m = MATKUL[kode]
  return (
    <button className="rw mkb" onClick={buka}>
      <span className={`ad th ${m.gaya}`}><img src={gambarMatkul(kode)} alt="" /></span>
      <span className="f1"><h3>{nama ?? m.pendek}</h3>{children}</span>
      <Ikon n={ikon} />
    </button>
  )
}

function GantiSemester({ kini, tutup }: { kini: number; tutup: () => void }) {
  const [s, setS] = useState(kini)
  const kode = kodeSemester(s)
  const wajib = kode.filter((k) => !MATKUL[k].pilihan)
  const pilihan = kode.filter((k) => MATKUL[k].pilihan)
  const m = useMutation({
    mutationFn: () => minta(api.jadwal.semester.$put({ json: { semester: s } })),
    onSuccess: () => segarkan(tutup, `Sekarang semester ${s}`),
  })
  return (
    <Lembar judul="Ganti semester" tutup={tutup}>
      <div className="smt" role="group" aria-label="Semester">
        {SEMESTER.map((x) => <button key={x} aria-pressed={x === s} aria-label={`Semester ${x}`} onClick={() => { setS(x); m.reset() }}>{x}</button>)}
      </div>
      <div className="smt-isi">
        {wajib.length > 0 && <><h3>{wajib.length} mata kuliah, {jumlahSks(wajib)} SKS</h3><ul>{wajib.map((k) => <li key={k}><span>{MATKUL[k].nama}</span><span className="m">{sks(k)}</span></li>)}</ul></>}
        {pilihan.length > 0 && <><h3>{pilihan.length} pilihan</h3><ul>{pilihan.map((k) => <li key={k}><span>{MATKUL[k].nama}</span><span className="m">{sks(k)}</span></li>)}</ul></>}
      </div>
      {s !== kini && <p className="ntp">Berlaku untuk sekelas. Jadwal semester {kini} tetap tersimpan dan muncul lagi kalau semesternya dikembalikan.</p>}
      <Salah e={m.error?.message} />
      <button className="kirim" disabled={m.isPending} onClick={() => (s === kini ? tutup() : m.mutate())}>{m.isPending ? 'Menyimpan...' : s === kini ? 'Tetap di semester ini' : `Pakai semester ${s}`}</button>
    </Lembar>
  )
}

function UbahKuliah({ matkul, awal, dosen, lagi, tutup }: { matkul: Matkul; awal?: Kuliah; dosen: string; lagi: () => void; tutup: () => void }) {
  const [s, setS] = useState({
    hari: awal ? String(awal.hari) : '', mulai: awal ? tulisJam(awal.mulai, ':') : '', selesai: awal ? tulisJam(awal.selesai, ':') : '',
    ruang: awal?.ruang ?? '', online: awal?.online ?? false, praktikum: awal?.praktikum ?? punyaLab(matkul), dosen,
  })
  const ganti = (b: Partial<typeof s>) => { setS({ ...s, ...b }); simpan.reset() }
  const simpan = useMutation({
    mutationFn: () => {
      if (!s.hari) throw new Error('Pilih harinya.')
      const h = isianKuliah.safeParse({ ...s, matkul, hari: Number(s.hari), mulai: bacaJam(s.mulai), selesai: bacaJam(s.selesai) })
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return minta(api.jadwal[':id'].$put({ param: { id: awal?.id ?? 'baru' }, json: h.data }))
    },
    onSuccess: () => segarkan(tutup, awal ? 'Jadwal tetap diubah' : `${MATKUL[matkul].pendek} masuk jadwal`),
  })
  const buang = useMutation({
    mutationFn: () => minta(api.jadwal[':id'].$delete({ param: { id: awal!.id } })),
    onSuccess: () => segarkan(tutup, 'Kuliah dihapus dari jadwal'),
  })
  const sibuk = simpan.isPending || buang.isPending
  return (
    <Lembar judul={MATKUL[matkul].pendek} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); simpan.mutate() }}>
        <label htmlFor="jh">Hari</label>
        <select id="jh" value={s.hari} onChange={(e) => ganti({ hari: e.target.value })}>
          <option value="">Pilih hari</option>
          {HARI.map((h, i) => <option key={h} value={i}>{h}</option>)}
        </select>
        <div className="wk w2">
          <div><label htmlFor="ja">Mulai</label><input id="ja" type="time" value={s.mulai} onChange={(e) => ganti({ mulai: e.target.value })} /></div>
          <div><label htmlFor="jb">Selesai</label><input id="jb" type="time" value={s.selesai} onChange={(e) => ganti({ selesai: e.target.value })} /></div>
        </div>
        {!s.online && (
          <>
            <label htmlFor="jr" className="la">Ruangan</label>
            <input id="jr" maxLength={30} autoComplete="off" placeholder="Misalnya: Ruang 204" value={s.ruang} onChange={(e) => ganti({ ruang: e.target.value })} />
          </>
        )}
        <label htmlFor="jd" className="la">Dosen <span className="m">(boleh kosong)</span></label>
        <input id="jd" maxLength={80} autoComplete="off" placeholder="Lengkap dengan gelarnya" value={s.dosen} onChange={(e) => ganti({ dosen: e.target.value })} />
        <Sakelar nyala={s.online} ubah={(online) => ganti({ online })}>Selalu online</Sakelar>
        {punyaLab(matkul) && <Sakelar nyala={s.praktikum} ubah={(praktikum) => ganti({ praktikum })}>Pertemuan ini praktikum</Sakelar>}
        <Salah e={(simpan.error ?? buang.error)?.message} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : 'Simpan'}</button>
        {awal && <button type="button" className="lu tgh" disabled={sibuk} onClick={lagi}>Tambah pertemuan lain</button>}
        {awal && <Hapus sibuk={sibuk} jalan={() => buang.mutate()}>Hapus dari jadwal</Hapus>}
      </form>
    </Lembar>
  )
}

function UbahUjian({ awal, tutup }: { awal?: Ujian; tutup: () => void }) {
  const [s, setS] = useState({
    matkul: awal?.matkul ?? ('' as Matkul | ''), jenis: awal?.jenis ?? ('uas' as JenisUjian), tanggal: awal?.tanggal ?? '',
    mulai: awal ? tulisJam(awal.mulai, ':') : '', selesai: awal ? tulisJam(awal.selesai, ':') : '', ruang: awal?.ruang ?? '',
  })
  const ganti = (b: Partial<typeof s>) => { setS({ ...s, ...b }); simpan.reset() }
  const simpan = useMutation({
    mutationFn: () => {
      const h = isianUjian.safeParse({ ...s, mulai: bacaJam(s.mulai), selesai: bacaJam(s.selesai) })
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return minta(api.ujian[':id'].$put({ param: { id: awal?.id ?? 'baru' }, json: h.data }))
    },
    onSuccess: () => segarkan(tutup, awal ? 'Jadwal ujian diubah' : 'Ujian masuk jadwal'),
  })
  const buang = useMutation({ mutationFn: () => minta(api.ujian[':id'].$delete({ param: { id: awal!.id } })), onSuccess: () => segarkan(tutup, 'Ujian dihapus dari jadwal') })
  const sibuk = simpan.isPending || buang.isPending
  return (
    <Lembar judul={awal ? 'Ubah ujian' : 'Ujian baru'} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); simpan.mutate() }}>
        <div className="pj pjs" role="group" aria-label="Jenis ujian">
          {(Object.keys(JENIS_UJIAN) as JenisUjian[]).map((j) => <button key={j} type="button" aria-pressed={s.jenis === j} onClick={() => ganti({ jenis: j })}>{JENIS_UJIAN[j]}</button>)}
        </div>
        <label htmlFor="um">Mata kuliah</label>
        <select id="um" value={s.matkul} onChange={(e) => ganti({ matkul: e.target.value as Matkul })}>
          <option value="">Pilih mata kuliah</option>
          <OpsiMatkul terpilih={s.matkul} />
        </select>
        <label htmlFor="ut" className="la">Tanggal</label>
        <input id="ut" type="date" value={s.tanggal} onChange={(e) => ganti({ tanggal: e.target.value })} />
        <div className="wk w2">
          <div><label htmlFor="ua">Mulai</label><input id="ua" type="time" value={s.mulai} onChange={(e) => ganti({ mulai: e.target.value })} /></div>
          <div><label htmlFor="ub">Selesai</label><input id="ub" type="time" value={s.selesai} onChange={(e) => ganti({ selesai: e.target.value })} /></div>
        </div>
        <label htmlFor="ur" className="la">Ruangan</label>
        <input id="ur" maxLength={40} autoComplete="off" placeholder="Misalnya: U3_04" value={s.ruang} onChange={(e) => ganti({ ruang: e.target.value })} />
        <Salah e={(simpan.error ?? buang.error)?.message} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : 'Simpan'}</button>
        {awal && <Hapus sibuk={sibuk} jalan={() => buang.mutate()}>Hapus dari jadwal</Hapus>}
      </form>
    </Lembar>
  )
}

function UbahMasa({ awal, tutup }: { awal: { mulai: string; selesai: string } | null; tutup: () => void }) {
  const [s, setS] = useState(awal ?? { mulai: '', selesai: '' })
  const m = useMutation({
    mutationFn: () => {
      const h = isianMasa.safeParse(s)
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return minta(api.jadwal.masa.$put({ json: h.data }))
    },
    onSuccess: () => segarkan(tutup, 'Masa kuliah disimpan'),
  })
  const ganti = (b: Partial<typeof s>) => { setS({ ...s, ...b }); m.reset() }
  return (
    <Lembar judul="Masa kuliah" tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); m.mutate() }}>
        <p className="ntp">Pengingat kuliah tidak dikirim saat libur semester. Kalau semesternya ganti, ubah tanggalnya di sini.</p>
        <label htmlFor="km">Kuliah pertama</label>
        <input id="km" type="date" value={s.mulai} onChange={(e) => ganti({ mulai: e.target.value })} />
        <label htmlFor="ks0">Kuliah terakhir</label>
        <input id="ks0" type="date" value={s.selesai} onChange={(e) => ganti({ selesai: e.target.value })} />
        <Salah e={m.error?.message} />
        <button className="kirim" disabled={m.isPending}>{m.isPending ? 'Menyimpan...' : 'Simpan'}</button>
      </form>
    </Lembar>
  )
}
