/* Jadwal yang berulang tiap minggu dan nama dosennya. Hanya super admin. */
import { useState, type CSSProperties } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { isianDosen, isianKuliah, isianMasa, KODE_MATKUL, MATKUL, type Matkul } from '../../bersama/aturan.ts'
import { bacaJam, HARI, tulisHari, tulisJam } from '../../bersama/waktu.ts'
import { Hapus, Ikon, Kepala, Lembar, Sakelar, Salah } from '../bagian/dasar.tsx'
import { TulisInfo } from '../bagian/info.tsx'
import { tempat } from '../bagian/kuliah.tsx'
import { pesan } from '../bagian/pesan.ts'
import { kueri, qJadwal, qSaya, type Kuliah } from '../data.ts'
import { api, minta } from '../klien.ts'

const segarkan = async (tutup: () => void, kata: string) => {
  await kueri.invalidateQueries({ queryKey: qJadwal.queryKey })
  tutup()
  pesan(kata)
}

export function JadwalTetap() {
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const [buka, setBuka] = useState<{ hari: number; k?: Kuliah } | null>(null)
  const [dosen, setDosen] = useState<Matkul | null>(null)
  const [tulis, setTulis] = useState(false)
  const [masa, setMasa] = useState(false)
  const judul = <h1>Jadwal <mark style={{ '--w': 'var(--ku)' } as CSSProperties}>tetap</mark></h1>
  return (
    <>
      {saya.nim ? <Kepala ke="/jadwal" judul={judul} /> : <div className="jd">{judul}</div>}
      <p className="m at1">Perubahan di sini berlaku seterusnya. Kalau hanya sementara, jangan ubah jadwalnya, cukup umumkan.</p>
      <button className="lu tgh" onClick={() => setTulis(true)}>Umumkan perubahan sementara</button>
      <div className="jt">
        <div className="jt-hari">
          {HARI.map((h, i) => {
            const daftar = jadwal.kuliah.filter((k) => k.hari === i)
            return (
              <section key={h}>
                <div className="sb"><h2>{h}</h2><button onClick={() => setBuka({ hari: i })} aria-label={`Tambah kuliah hari ${h}`}>Tambah</button></div>
                {daftar.map((k) => (
                  <button key={k.id} className={`rw jtk ${k.matkul}`} onClick={() => setBuka({ hari: i, k })}>
                    <b>{tulisJam(k.mulai)}<br />{tulisJam(k.selesai)}</b>
                    <span className="f1"><h3>{MATKUL[k.matkul].pendek}</h3><span className="m s">{tempat(k)}{k.praktikum && ', praktikum'}</span></span>
                    <Ikon n="kanan" />
                  </button>
                ))}
                {!daftar.length && <p className="ko1">Tidak ada kuliah</p>}
              </section>
            )
          })}
        </div>
        <section>
          <div className="sb"><h2>Masa kuliah</h2></div>
          <button className="rw" onClick={() => setMasa(true)}>
            <span className="f1"><h3>{jadwal.masa ? `${tulisHari(jadwal.masa.mulai)} sampai ${tulisHari(jadwal.masa.selesai)}` : 'Belum diisi'}</h3><span className="m s">{jadwal.masa ? 'Pengingat kuliah hanya dikirim di antara tanggal ini' : 'Isi supaya pengingat kuliah mulai dikirim'}</span></span><Ikon n="kanan" />
          </button>
          <div className="sb"><h2>Dosen</h2></div>
          {KODE_MATKUL.map((k) => (
            <button key={k} className="rw" onClick={() => setDosen(k)}>
              <span className="f1"><h3>{MATKUL[k].pendek}</h3><span className="m s">{jadwal.dosen[k] ?? 'Nama dosen belum diisi'}</span></span><Ikon n="kanan" />
            </button>
          ))}
        </section>
      </div>
      {buka && <UbahKuliah awal={buka.k} hari={buka.hari} tutup={() => setBuka(null)} />}
      {dosen && <UbahDosen kode={dosen} awal={jadwal.dosen[dosen] ?? ''} tutup={() => setDosen(null)} />}
      {masa && <UbahMasa awal={jadwal.masa} tutup={() => setMasa(false)} />}
      {tulis && <TulisInfo tutup={() => setTulis(false)} />}
    </>
  )
}

function UbahKuliah({ awal, hari, tutup }: { awal?: Kuliah; hari: number; tutup: () => void }) {
  const [s, setS] = useState({
    matkul: awal?.matkul ?? '', hari, mulai: awal ? tulisJam(awal.mulai, ':') : '', selesai: awal ? tulisJam(awal.selesai, ':') : '',
    ruang: awal?.ruang ?? '', online: awal?.online ?? false, praktikum: awal?.praktikum ?? false,
  })
  const ganti = (b: Partial<typeof s>) => setS({ ...s, ...b })
  const simpan = useMutation({
    mutationFn: () => {
      const h = isianKuliah.safeParse({ ...s, mulai: bacaJam(s.mulai), selesai: bacaJam(s.selesai) })
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return minta(api.jadwal[':id'].$put({ param: { id: awal?.id ?? 'baru' }, json: h.data }))
    },
    onSuccess: () => segarkan(tutup, awal ? 'Jadwal tetap diubah' : 'Kuliah ditambahkan'),
  })
  const buang = useMutation({
    mutationFn: () => minta(api.jadwal[':id'].$delete({ param: { id: awal!.id } })),
    onSuccess: () => segarkan(tutup, 'Kuliah dihapus dari jadwal'),
  })
  const sibuk = simpan.isPending || buang.isPending
  return (
    <Lembar judul={awal ? 'Ubah jadwal tetap' : 'Tambah kuliah'} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); simpan.mutate() }}>
        <label htmlFor="jk">Mata kuliah</label>
        <select id="jk" value={s.matkul} onChange={(e) => ganti({ matkul: e.target.value as Matkul })}>
          <option value="">Pilih mata kuliah</option>
          {KODE_MATKUL.map((k) => <option key={k} value={k}>{MATKUL[k].pendek}</option>)}
        </select>
        <label htmlFor="jh">Hari</label>
        <select id="jh" value={s.hari} onChange={(e) => ganti({ hari: Number(e.target.value) })}>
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
        <Sakelar nyala={s.online} ubah={(online) => ganti({ online })}>Selalu online</Sakelar>
        <Sakelar nyala={s.praktikum} ubah={(praktikum) => ganti({ praktikum })}>Praktikum</Sakelar>
        <Salah e={(simpan.error ?? buang.error)?.message} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : 'Simpan untuk seterusnya'}</button>
        {awal && <Hapus sibuk={sibuk} jalan={() => buang.mutate()}>Hapus dari jadwal</Hapus>}
      </form>
    </Lembar>
  )
}

function UbahDosen({ kode, awal, tutup }: { kode: Matkul; awal: string; tutup: () => void }) {
  const [nama, setNama] = useState(awal)
  const m = useMutation({
    mutationFn: () => {
      const h = isianDosen.safeParse({ dosen: nama })
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return minta(api.jadwal.dosen[':matkul'].$put({ param: { matkul: kode }, json: h.data }))
    },
    onSuccess: () => segarkan(tutup, 'Nama dosen disimpan'),
  })
  return (
    <Lembar judul={MATKUL[kode].pendek} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); m.mutate() }}>
        <label htmlFor="nama-dosen">Nama dosen</label>
        <input id="nama-dosen" autoComplete="off" maxLength={80} placeholder="Lengkap dengan gelarnya" value={nama} onChange={(e) => setNama(e.target.value)} />
        <Salah e={m.error?.message} />
        <button className="kirim" disabled={m.isPending}>{m.isPending ? 'Menyimpan...' : 'Simpan'}</button>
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
