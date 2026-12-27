import { useState, type CSSProperties } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { ALASAN, isianAbsen, isianAturanAbsen, MATKUL, NAMA_ALASAN, pengurus, type Alasan, type Matkul } from '../../bersama/aturan.ts'
import { HARI, hariKe, tambahHari, tulisHari } from '../../bersama/waktu.ts'
import { aturanUntuk, hitungAbsen, tulisAturan, tulisSisa } from '../bagian/absen.ts'
import { Hapus, Hitung, Ikon, Kepala, Lembar, Salah } from '../bagian/dasar.tsx'
import { OpsiMatkul, useKini, useMatkul } from '../bagian/kuliah.tsx'
import { gabung } from '../bagian/lab.tsx'
import { pesan } from '../bagian/pesan.ts'
import { kueri, qAbsen, qJadwal, qSaya, type Absen as Data } from '../data.ts'
import { api, minta } from '../klien.ts'

type Catatan = Data['catatan'][number]
type Buka = { t: 'rinci' | 'aturan'; k: Matkul } | { t: 'catat'; k: Matkul | ''; c?: Catatan }
const nama = (k: Matkul) => MATKUL[k].pendek
const segarkan = () => kueri.invalidateQueries({ queryKey: qAbsen.queryKey })

export function Absen() {
  const { data } = useSuspenseQuery(qAbsen)
  const [buka, setBuka] = useState<Buka | null>(null)
  const tutup = () => setBuka(null)
  const { aktif } = useMatkul()
  const semua = aktif.map((k) => ({ k, ...hitungAbsen(data, k) })).sort((a, b) => (a.sisa ?? 99) - (b.sisa ?? 99))
  const jaga = semua.filter((x) => x.sisa !== null && x.sisa <= 1)
  const diatur = semua.filter((x) => x.aturan).length
  const satu = jaga.length === 1 ? jaga[0]! : null
  return (
    <>
      <Kepala ke="/" judul={<h1>Jatah <mark style={{ '--w': 'var(--hi)' } as CSSProperties}>absen</mark></h1>} />
      <section className="abh" style={{ '--c': `var(--${!diatur ? 'ku' : jaga.length ? 'pi' : 'hi'})` } as CSSProperties}>
        <div>
          <h2>{!diatur ? 'Jatahnya belum diisi' : satu ? `${tulisSisa(satu.sisa!)} di ${nama(satu.k)}` : jaga.length ? `${jaga.length} mata kuliah perlu dijaga` : 'Semua masih aman'}</h2>
          <p>
            {!diatur ? 'Ketuk mata kuliahnya, lalu isi sesuai aturan dosennya.'
              : satu ? (satu.sisa! > 0 ? 'Usahakan selalu hadir sampai akhir semester.' : 'Tanyakan ke dosennya apa yang bisa dilakukan.')
              : jaga.length ? `${gabung(jaga.map((x) => nama(x.k)))}.` : 'Belum ada mata kuliah yang jatahnya hampir habis.'}
          </p>
        </div>
        <img src="/aset/i-absen.webp" alt="" />
      </section>
      <button className="rw ctn ksg tb" onClick={() => setBuka({ t: 'catat', k: '' })}><span><h3>Catat tidak hadir</h3></span><Ikon n="tambah" /></button>
      {semua.map(({ k, aturan, pakai, sisa }) => (
        <button key={k} className={`tg abk ${k}`} onClick={() => setBuka({ t: 'rinci', k })}>
          <span className="hr"><span className="n">{sisa === null ? pakai : Math.max(0, sisa)}</span>{sisa === null ? 'kali' : 'sisa'}</span>
          <div>
            <h3>{nama(k)}</h3>
            <p className="m s">{aturan ? `Terpakai ${pakai} dari ${aturan.jatah}${sisa! < 0 ? `, lewat ${-sisa!}` : ''}` : 'Jatah belum diisi'}</p>
            {aturan && aturan.jatah > 0 && aturan.jatah <= 8 && <span className="ttk" aria-hidden="true">{Array.from({ length: aturan.jatah }, (_, i) => <i key={i} className={i < pakai ? '' : 'k'} />)}</span>}
          </div>
          <Ikon n="kanan" />
        </button>
      ))}
      <div className="sb"><h2>Riwayat</h2></div>
      {data.catatan.map((c) => <Baris key={c.id} c={c} data={data} lengkap buka={() => setBuka({ t: 'catat', k: c.matkul, c })} />)}
      {!data.catatan.length && <p className="kt tt0 m">Belum pernah tidak hadir.</p>}
      <p className="m s ktu">Hanya kamu yang bisa melihat catatan ini.</p>
      {buka?.t === 'rinci' && <Rinci k={buka.k} data={data} setBuka={setBuka} />}
      {buka?.t === 'aturan' && <UbahAturan k={buka.k} data={data} tutup={tutup} />}
      {buka?.t === 'catat' && <Catat awal={buka.c} k={buka.k} data={data} tutup={tutup} />}
    </>
  )
}

function Baris({ c, data, lengkap, buka }: { c: Catatan; data: Data; lengkap?: boolean; buka: () => void }) {
  const r = aturanUntuk(data, c.matkul)
  return (
    <button className="rw" onClick={buka}>
      <span className="f1">
        <h3>{lengkap ? nama(c.matkul) : NAMA_ALASAN[c.alasan]}</h3>
        <span className="m s">{lengkap && `${NAMA_ALASAN[c.alasan]}, `}{tulisHari(c.tanggal)}{c.keterangan && <><br />{c.keterangan}</>}</span>
      </span>
      {r && !r.dihitung.includes(c.alasan) && <span className="pb">Tidak dihitung</span>}
      <Ikon n="kanan" />
    </button>
  )
}

function Rinci({ k, data, setBuka }: { k: Matkul; data: Data; setBuka: (b: Buka | null) => void }) {
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const { aturan, pakai, sisa } = hitungAbsen(data, k)
  const catatan = data.catatan.filter((c) => c.matkul === k)
  return (
    <Lembar judul={nama(k)} tutup={() => setBuka(null)}>
      <p className="dt0"><b>{sisa === null ? `Tidak hadir ${pakai} kali` : tulisSisa(sisa)}</b>{jadwal.dosen[k] && <><br /><span className="m">{jadwal.dosen[k]}</span></>}</p>
      <p className="kt tt0 atr">{aturan ? tulisAturan(aturan) : 'Jatahnya belum diisi. Isi sesuai aturan dosennya, supaya sisanya bisa dihitung.'}{aturan?.catatan && <><br />{aturan.catatan}</>}</p>
      {catatan.map((c) => <Baris key={c.id} c={c} data={data} buka={() => setBuka({ t: 'catat', k, c })} />)}
      {!catatan.length && <p className="m" style={{ margin: '14px 2px' }}>Belum pernah tidak hadir.</p>}
      <button className="kirim" onClick={() => setBuka({ t: 'catat', k })}>Catat tidak hadir</button>
      <button className="hps ubh" onClick={() => setBuka({ t: 'aturan', k })}>{aturan ? 'Ubah jatah' : 'Isi jatah'}</button>
    </Lembar>
  )
}

function Catat({ awal, k, data, tutup }: { awal?: Catatan; k: Matkul | ''; data: Data; tutup: () => void }) {
  const kini = useKini()
  const { data: jadwal } = useSuspenseQuery(qJadwal)
  const hari = (m: Matkul | '') => [...new Set(jadwal.kuliah.filter((x) => x.matkul === m).map((x) => x.hari))]
  /* kuliah terakhir mata kuliah itu, supaya tanggalnya jarang perlu diganti */
  const terakhir = (m: Matkul | '') => {
    const h = hari(m)
    for (let n = 0; n < 7; n++) if (h.includes(hariKe(tambahHari(kini.tanggal, -n)))) return tambahHari(kini.tanggal, -n)
    return kini.tanggal
  }
  const [s, setS] = useState({ matkul: k, tanggal: awal?.tanggal ?? terakhir(k), alasan: awal?.alasan ?? ('' as Alasan | ''), keterangan: awal?.keterangan ?? '' })
  const [diganti, setDiganti] = useState(!!awal)
  const ganti = (b: Partial<typeof s>) => { setS({ ...s, ...b }); simpan.reset() }
  const h = hari(s.matkul)
  const r = s.matkul ? aturanUntuk(data, s.matkul) : null
  const beres = async (kata: string) => {
    await segarkan()
    tutup()
    pesan(kata)
  }
  const simpan = useMutation({
    mutationFn: () => {
      if (!s.matkul) throw new Error('Pilih mata kuliahnya dulu.')
      const v = isianAbsen.safeParse(s)
      if (!v.success) throw new Error(v.error.issues[0]!.message)
      return minta(api.absen[':id'].$put({ param: { id: awal?.id ?? 'baru' }, json: v.data }))
    },
    onSuccess: () => beres(awal ? 'Catatan diubah' : `Tercatat: ${nama(s.matkul as Matkul)}`),
  })
  const buang = useMutation({ mutationFn: () => minta(api.absen[':id'].$delete({ param: { id: awal!.id } })), onSuccess: () => beres('Catatan dihapus') })
  const sibuk = simpan.isPending || buang.isPending
  return (
    <Lembar judul={awal ? 'Ubah catatan' : 'Catat tidak hadir'} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); simpan.mutate() }}>
        <label htmlFor="ak">Mata kuliah</label>
        <select id="ak" value={s.matkul} onChange={(e) => { const m = e.target.value as Matkul | ''; ganti({ matkul: m, ...(diganti ? {} : { tanggal: terakhir(m) }) }) }}>
          <option value="">Pilih mata kuliah</option>
          <OpsiMatkul terpilih={s.matkul} />
        </select>
        <label htmlFor="aw">Tanggal</label>
        <input id="aw" type="date" max={kini.tanggal} value={s.tanggal} onChange={(e) => { setDiganti(true); ganti({ tanggal: e.target.value }) }} />
        {s.matkul && s.tanggal && h.length > 0 && !h.includes(hariKe(s.tanggal)) && <p className="m s bwh-isian">{nama(s.matkul)} biasanya hari {gabung(h.map((x) => HARI[x]!))}. Abaikan kalau ini kuliah pengganti.</p>}
        <p className="la">Alasan</p>
        <div className="cp" role="group" aria-label="Alasan">
          {ALASAN.map((a) => <button key={a} type="button" aria-pressed={s.alasan === a} onClick={() => ganti({ alasan: a })}>{NAMA_ALASAN[a]}</button>)}
        </div>
        {r && s.alasan && <p className="m s bwh-isian">{r.dihitung.includes(s.alasan) ? 'Mengurangi' : 'Tidak mengurangi'} jatah {nama(s.matkul as Matkul)}.</p>}
        <label htmlFor="ac" className="la">Keterangan <span className="m">(boleh kosong)</span></label>
        <input id="ac" maxLength={80} autoComplete="off" placeholder="Misalnya: demam" value={s.keterangan} onChange={(e) => ganti({ keterangan: e.target.value })} />
        <Salah e={(simpan.error ?? buang.error)?.message} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : 'Simpan'}</button>
        {awal && <Hapus sibuk={sibuk} jalan={() => buang.mutate()}>Hapus catatan</Hapus>}
      </form>
    </Lembar>
  )
}

function UbahAturan({ k, data, tutup }: { k: Matkul; data: Data; tutup: () => void }) {
  const { data: saya } = useSuspenseQuery(qSaya)
  const urus = pengurus(saya.peran)
  const [sekelas, setSekelas] = useState(urus && !data.sendiri[k])
  const ambil = (kelas: boolean) => (kelas ? data.sekelas[k] : aturanUntuk(data, k)) ?? { jatah: 3, dihitung: ['izin', 'alpa'] as Alasan[], catatan: '' }
  const [s, setS] = useState(() => ambil(sekelas))
  const beres = async (kata: string) => {
    await segarkan()
    tutup()
    pesan(kata)
  }
  const simpan = useMutation({
    mutationFn: () => {
      const v = isianAturanAbsen.safeParse({ ...s, sekelas })
      if (!v.success) throw new Error(v.error.issues[0]!.message)
      return minta(api.absen.aturan[':matkul'].$put({ param: { matkul: k }, json: v.data }))
    },
    onSuccess: () => beres(`Jatah ${nama(k)} disimpan`),
  })
  const balik = useMutation({ mutationFn: () => minta(api.absen.aturan[':matkul'].$delete({ param: { matkul: k } })), onSuccess: () => beres(data.sekelas[k] ? 'Kembali memakai jatah sekelas' : 'Jatah dikosongkan') })
  const sibuk = simpan.isPending || balik.isPending
  return (
    <Lembar judul={`Jatah ${nama(k)}`} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); simpan.mutate() }}>
        {urus && (
          <div className="pj pjs" role="group" aria-label="Berlaku untuk siapa">
            {[true, false].map((v) => <button key={String(v)} type="button" aria-pressed={sekelas === v} onClick={() => { setSekelas(v); setS(ambil(v)) }}>{v ? 'Sekelas' : 'Saya saja'}</button>)}
          </div>
        )}
        <p className="m s kt0">{sekelas ? 'Dipakai semua orang yang tidak mengisi jatahnya sendiri.' : 'Hanya mengubah hitungan di akunmu.'}</p>
        <p className="la">Boleh tidak hadir berapa kali</p>
        <Hitung nilai={s.jatah} min={0} maks={16} ubah={(jatah) => setS({ ...s, jatah })} />
        <p className="la">Yang mengurangi jatah</p>
        <div className="cp" role="group" aria-label="Yang mengurangi jatah">
          {ALASAN.map((a) => <button key={a} type="button" aria-pressed={s.dihitung.includes(a)} onClick={() => setS({ ...s, dihitung: s.dihitung.includes(a) ? s.dihitung.filter((x) => x !== a) : [...s.dihitung, a] })}>{NAMA_ALASAN[a]}</button>)}
        </div>
        <label htmlFor="rc" className="la">Catatan aturan <span className="m">(boleh kosong)</span></label>
        <input id="rc" maxLength={200} autoComplete="off" placeholder="Misalnya: sakit harus ada surat dokter" value={s.catatan} onChange={(e) => setS({ ...s, catatan: e.target.value })} />
        <Salah e={(simpan.error ?? balik.error)?.message} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : 'Simpan'}</button>
        {!sekelas && data.sendiri[k] && <button type="button" className="hps ubh" disabled={sibuk} onClick={() => balik.mutate()}>{data.sekelas[k] ? 'Pakai jatah sekelas lagi' : 'Kosongkan jatahnya'}</button>}
      </form>
    </Lembar>
  )
}
