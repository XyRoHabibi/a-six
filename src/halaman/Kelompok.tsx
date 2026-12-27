import { useState, type CSSProperties, type ReactNode } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { isianKelompok, KODE_MATKUL, MAKS_KELOMPOK, MATKUL, pengurus, type Matkul } from '../../bersama/aturan.ts'
import { Avatar, Hitung, Ikon, Kepala, Kosong, Lembar, Salah } from '../bagian/dasar.tsx'
import { draf } from '../bagian/draf.ts'
import { namaPenulis } from '../bagian/info.tsx'
import { gabung } from '../bagian/lab.tsx'
import { pesan } from '../bagian/pesan.ts'
import { kueri, qAnggota, qKelompok, qSaya, type Pembagian, type Teman } from '../data.ts'
import { api, minta } from '../klien.ts'

const namaMatkul = (k: Matkul | null) => (k ? MATKUL[k].pendek : 'Tanpa mata kuliah')
type Isi = Pembagian['kelompok'][number]
/** Anggota kelas; orang yang akunnya sudah dinonaktifkan tidak lagi ditampilkan di kelompok. */
function useKelas() {
  const { data } = useSuspenseQuery(qAnggota)
  const kelas = data.filter((a) => a.nim)
  return { kelas, peta: new Map(kelas.map((a) => [a.id, a])) }
}

function Orang({ isi, peta, saya, ketuk }: { isi: Isi; peta: Map<string, Teman>; saya?: string; ketuk: (id: string) => void }) {
  const L = isi.anggota.flatMap((id) => peta.get(id) ?? []).sort((a, b) => Number(b.id === isi.ketua) - Number(a.id === isi.ketua) || a.panggilan.localeCompare(b.panggilan))
  if (!L.length) return <p className="m">Belum ada anggotanya.</p>
  return (
    <div className="og">
      {L.map((a) => (
        <button key={a.id} onClick={() => ketuk(a.id)}>
          <Avatar a={a.avatar} nama={a.panggilan} /><b>{a.panggilan}</b><span className="m">{a.id === isi.ketua ? 'Ketua' : a.id === saya ? 'Kamu' : ''}</span>
        </button>
      ))}
    </div>
  )
}

export function Kelompok() {
  const ke = useNavigate()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qKelompok)
  const { peta } = useKelas()
  const lihatOrang = (id: string) => (id === saya.id ? ke({ to: '/profil' }) : ke({ to: '/teman/$id', params: { id } }))
  return (
    <>
      <Kepala ke="/" judul={<h1>Kelompok <mark style={{ '--w': 'var(--hi)' } as CSSProperties}>{saya.nim ? 'kamu' : 'kelas'}</mark></h1>} />
      {pengurus(saya.peran) && (
        <button className="rw ctn ksg tb" onClick={() => ke({ to: '/bagi-kelompok' })}><span><h3>{draf.kelompok ? 'Lanjutkan membagi kelompok' : 'Bagi kelompok'}</h3></span><Ikon n="tambah" /></button>
      )}
      {semua.map((x) => {
        const i = x.kelompok.findIndex((g) => g.anggota.includes(saya.id))
        return (
          <article key={x.id} className={`kk ${x.matkul ?? 'umum'}`}>
            <header><p className="s">{namaMatkul(x.matkul)}</p><h2>{x.nama}</h2><img src="/aset/i-kelompok.webp" alt="" /></header>
            <div className="ki0">
              {i >= 0 ? <><h3>Kelompok {i + 1}</h3><Orang isi={x.kelompok[i]!} peta={peta} saya={saya.id} ketuk={lihatOrang} /></>
                : <p className="m">{saya.nim ? 'Kamu belum masuk kelompok. Tanyakan ke ketua tingkat atau admin.' : `${x.kelompok.length} kelompok, ${x.kelompok.flatMap((g) => g.anggota).length} orang.`}</p>}
              <button className="bt" onClick={() => ke({ to: '/kelompok/$id', params: { id: x.id } })}>Lihat semua kelompok</button>
            </div>
          </article>
        )
      })}
      {!semua.length && <Kosong gambar="tidur" judul="Belum ada kelompok"><p className="m">Pembagian dari ketua tingkat dan admin muncul di sini.</p></Kosong>}
    </>
  )
}

export function SemuaKelompok() {
  const ke = useNavigate()
  const { id } = useParams({ from: '/dalam/kelompok/$id' })
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qKelompok)
  const { kelas, peta } = useKelas()
  const [hapus, setHapus] = useState(false)
  const x = semua.find((k) => k.id === id)
  const kembali = () => ke({ to: '/kelompok', replace: true })
  const buang = useMutation({
    mutationFn: () => minta(api.kelompok[':id'].$delete({ param: { id } })),
    onSuccess: async () => {
      setHapus(false)
      await kueri.invalidateQueries({ queryKey: qKelompok.queryKey })
      await kembali()
      pesan('Pembagian kelompok dihapus')
    },
  })
  const kepala = <Kepala ke="/kelompok" judul={<h2>Semua kelompok</h2>} />
  if (!x) return <>{kepala}<div className="ks"><h2>Pembagian ini sudah tidak ada</h2><p className="m">Mungkin baru saja dihapus.</p></div></>
  const milik = x.kelompok.findIndex((g) => g.anggota.includes(saya.id))
  const sisa = kelas.filter((a) => !x.kelompok.some((g) => g.anggota.includes(a.id)))
  const wa = 'https://wa.me/?text=' + encodeURIComponent(
    `*Kelompok ${x.nama}*\n${namaMatkul(x.matkul)}\n\n` +
      x.kelompok.map((g, i) => `*Kelompok ${i + 1}*\n${g.anggota.flatMap((p) => peta.get(p) ?? []).map((a) => `- ${a.nama}${a.id === g.ketua ? ' (ketua)' : ''}`).join('\n') || '-'}`).join('\n\n'),
  )
  return (
    <>
      {kepala}
      <h1 className="kj">{x.nama}</h1>
      <p className="m kjs">{namaMatkul(x.matkul)}, dibagi oleh {namaPenulis(x.penulis)}</p>
      <div className="kgd">
        {x.kelompok.map((g, i) => ({ g, i })).sort((a, b) => Number(b.i === milik) - Number(a.i === milik) || a.i - b.i).map(({ g, i }) => (
          <section key={i} className={`kt kg ${x.matkul ?? 'umum'} ${i === milik ? 'kuu' : ''}`}>
            <header><h3>Kelompok {i + 1}</h3><span className="s">{i === milik ? 'Kelompokmu' : `${g.anggota.filter((p) => peta.has(p)).length} orang`}</span></header>
            <Orang isi={g} peta={peta} saya={saya.id} ketuk={(p) => (p === saya.id ? ke({ to: '/profil' }) : ke({ to: '/teman/$id', params: { id: p } }))} />
          </section>
        ))}
      </div>
      {sisa.length > 0 && <p className="m s ktu">Belum masuk kelompok: {gabung(sisa.map((a) => a.panggilan))}.</p>}
      <a className="lu lw0" style={{ marginTop: 14 }} href={wa} target="_blank" rel="noopener noreferrer">Bagikan ke WhatsApp</a>
      {pengurus(saya.peran) && (
        <>
          <button className="kirim" onClick={() => ke({ to: '/bagi-kelompok', search: { id: x.id } })}>Ubah kelompok</button>
          <button className="hps" onClick={() => setHapus(true)}>Hapus pembagian</button>
        </>
      )}
      {hapus && (
        <Yakin judul="Hapus pembagian ini?" tombol="Hapus" sibuk={buang.isPending} jalan={() => buang.mutate()} tutup={() => setHapus(false)}>
          Kelompok {x.nama} akan hilang untuk sekelas.<Salah e={buang.error?.message} />
        </Yakin>
      )}
    </>
  )
}

const Yakin = ({ judul, tombol, jalan, tutup, sibuk, children }: { judul: string; tombol: string; jalan: () => void; tutup: () => void; sibuk?: boolean; children: ReactNode }) => (
  <Lembar judul={judul} tutup={tutup}>
    <div className="m" style={{ margin: '-4px 0 14px' }}>{children}</div>
    <button className="kirim" disabled={sibuk} onClick={jalan}>{tombol}</button>
    <button className="hps ubh" onClick={tutup}>Batal</button>
  </Lembar>
)

export type IsiKelompok = { nama: string; matkul: Matkul | 'umum' | ''; kelompok: Isi[] }
const kosong = (n: number): Isi[] => Array.from({ length: n }, () => ({ ketua: null, anggota: [] }))
function acak(id: string[], n: number): Isi[] {
  const a = [...id]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  const g = kosong(n)
  a.forEach((p, i) => g[i % n]!.anggota.push(p))
  return g
}

/** Membagi kelompok baru, atau mengubah pembagian `id`. */
export function BagiKelompok() {
  const ke = useNavigate()
  const { id } = useSearch({ from: '/dalam/bagi-kelompok' })
  const { data: semua } = useSuspenseQuery(qKelompok)
  const { kelas, peta } = useKelas()
  const lama = semua.find((x) => x.id === id)
  const [d, setD] = useState<IsiKelompok>(() => {
    if (lama) return { nama: lama.nama, matkul: lama.matkul ?? 'umum', kelompok: lama.kelompok.map((g) => ({ ketua: g.ketua && peta.has(g.ketua) ? g.ketua : null, anggota: g.anggota.filter((p) => peta.has(p)) })) }
    return draf.kelompok ?? { nama: '', matkul: '', kelompok: kosong(4) }
  })
  const [orang, setOrang] = useState<string | null>(null)
  const [isi, setIsi] = useState<number | null>(null)
  const [pilih, setPilih] = useState<string[]>([])
  const [ulang, setUlang] = useState(false)
  const ganti = (b: Partial<IsiKelompok>) => {
    const x = { ...d, ...b }
    if (!lama) draf.kelompok = x
    setD(x)
    simpan.reset()
  }
  const g = d.kelompok
  const n = g.length
  const sisa = kelas.filter((a) => !g.some((x) => x.anggota.includes(a.id)))
  const rata = Math.floor(kelas.length / n)
  const di = g.findIndex((x) => orang && x.anggota.includes(orang))
  const pindah = (ke: number) => {
    ganti({ kelompok: g.map((x, i) => ({ ketua: x.ketua === orang ? null : x.ketua, anggota: [...x.anggota.filter((p) => p !== orang), ...(i === ke ? [orang!] : [])] })) })
    setOrang(null)
  }
  const jalanAcak = () => {
    ganti({ kelompok: acak(kelas.map((a) => a.id), n) })
    setUlang(false)
    pesan('Sudah diacak')
  }
  const simpan = useMutation({
    mutationFn: () => {
      if (!d.nama.trim()) throw new Error('Isi nama tugas atau kegiatannya dulu.')
      if (!d.matkul) throw new Error('Pilih mata kuliah, atau pilih Tanpa mata kuliah.')
      const h = isianKelompok.safeParse({ ...d, matkul: d.matkul === 'umum' ? null : d.matkul })
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return minta(api.kelompok[':id'].$put({ param: { id: lama?.id ?? 'baru' }, json: h.data }))
    },
    onSuccess: async (r) => {
      if (!lama) draf.kelompok = null
      await kueri.invalidateQueries({ queryKey: qKelompok.queryKey })
      await ke({ to: '/kelompok/$id', params: { id: r.id }, replace: true })
      pesan(lama ? 'Kelompok diubah' : 'Kelompok dibagikan ke sekelas')
    },
  })
  return (
    <>
      <Kepala ke="/kelompok" judul={<h2>{lama ? 'Ubah kelompok' : 'Bagi kelompok'}</h2>} />
      <label htmlFor="kn">Untuk tugas atau kegiatan</label>
      <input id="kn" maxLength={50} autoComplete="off" placeholder="Misalnya: Makalah ERD" value={d.nama} onChange={(e) => ganti({ nama: e.target.value })} />
      <label htmlFor="kk">Mata kuliah</label>
      <select id="kk" value={d.matkul} onChange={(e) => ganti({ matkul: e.target.value as IsiKelompok['matkul'] })}>
        <option value="">Pilih mata kuliah</option>
        {KODE_MATKUL.map((k) => <option key={k} value={k}>{MATKUL[k].pendek}</option>)}
        <option value="umum">Tanpa mata kuliah</option>
      </select>
      <p className="la">Jumlah kelompok</p>
      <Hitung nilai={n} min={2} maks={MAKS_KELOMPOK} ubah={(b) => ganti({ kelompok: b > n ? [...g, ...kosong(1)] : g.slice(0, b) })} />
      <p className="m s bwh-isian">{kelas.length} orang, jadi {kelas.length % n ? `${rata} sampai ${rata + 1}` : rata} orang per kelompok.</p>
      <button className="bt kac" onClick={() => (g.some((x) => x.anggota.length) ? setUlang(true) : jalanAcak())}>Acak otomatis</button>
      <p className="m s bwh-isian">Atau isi sendiri di bawah. Ketuk nama untuk memindahkan atau menjadikannya ketua.</p>
      <div className="kgd kgb">
        {g.map((x, i) => (
          <section key={i} className="kt kg">
            <header><h3>Kelompok {i + 1}</h3><span className="m s">{x.anggota.length} orang</span></header>
            {x.anggota.length > 0 && <Orang isi={x} peta={peta} ketuk={setOrang} />}
            {sisa.length > 0 && <button className="lu" onClick={() => { setPilih([]); setIsi(i) }}><Ikon n="tambah" />Tambah orang</button>}
          </section>
        ))}
      </div>
      {sisa.length > 0 && <p className="m s ktu">{sisa.length === kelas.length ? 'Belum ada yang masuk kelompok.' : `${sisa.length} orang belum masuk kelompok: ${gabung(sisa.map((a) => a.panggilan))}.`}</p>}
      <Salah e={simpan.error?.message} />
      <button className="kirim" disabled={simpan.isPending} onClick={() => simpan.mutate()}>{simpan.isPending ? 'Menyimpan...' : lama ? 'Simpan perubahan' : 'Bagikan ke sekelas'}</button>
      {ulang && <Yakin judul="Acak ulang?" tombol="Acak ulang" jalan={jalanAcak} tutup={() => setUlang(false)}>Susunan dan ketua kelompok yang sekarang akan diganti.</Yakin>}
      {isi !== null && (
        <Lembar judul={`Isi kelompok ${isi + 1}`} tutup={() => setIsi(null)}>
          <div className="gv">
            {sisa.map((a) => (
              <button key={a.id} aria-pressed={pilih.includes(a.id)} onClick={() => setPilih(pilih.includes(a.id) ? pilih.filter((p) => p !== a.id) : [...pilih, a.id])}>
                <Avatar a={a.avatar} nama={a.panggilan} /><span>{a.panggilan}</span>
              </button>
            ))}
          </div>
          <button className="kirim" disabled={!pilih.length} onClick={() => { ganti({ kelompok: g.map((x, i) => (i === isi ? { ...x, anggota: [...x.anggota, ...pilih] } : x)) }); setIsi(null) }}>
            {pilih.length ? `Masukkan ${pilih.length} orang` : 'Pilih orangnya'}
          </button>
        </Lembar>
      )}
      {orang && di >= 0 && (
        <Lembar judul={peta.get(orang)?.panggilan ?? ''} tutup={() => setOrang(null)}>
          <button className="pil" onClick={() => { ganti({ kelompok: g.map((x, i) => (i === di ? { ...x, ketua: x.ketua === orang ? null : orang } : x)) }); setOrang(null) }}>
            {g[di]!.ketua === orang ? 'Batalkan sebagai ketua' : `Jadikan ketua kelompok ${di + 1}`}
          </button>
          <p className="la" style={{ marginBottom: 8 }}>Pindahkan</p>
          {g.map((x, i) => i !== di && <button key={i} className="pil" onClick={() => pindah(i)}>Kelompok {i + 1}<span className="ro">{x.anggota.length} orang</span></button>)}
          <button className="hps" onClick={() => pindah(-1)}>Keluarkan dari kelompok</button>
        </Lembar>
      )}
    </>
  )
}
