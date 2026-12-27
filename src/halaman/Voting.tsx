import { useEffect, useState, type CSSProperties } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { isianVoting, MAKS_PILIHAN, pengurus } from '../../bersama/aturan.ts'
import { tambahHari } from '../../bersama/waktu.ts'
import { Avatar, Hapus, Ikon, Kepala, Kosong, Lembar, Sakelar, Salah } from '../bagian/dasar.tsx'
import { draf } from '../bagian/draf.ts'
import { namaPenulis } from '../bagian/info.tsx'
import { useKini, type Kini } from '../bagian/kuliah.tsx'
import { JAM_BATAS, PilihJam, PilihTanggal } from '../bagian/Pilih.tsx'
import { gabung } from '../bagian/lab.tsx'
import { pesan } from '../bagian/pesan.ts'
import { batasVoting, sudahTutup } from '../bagian/voting.ts'
import { kueri, qAnggota, qSaya, qVoting, type Teman, type Voting as Data } from '../data.ts'
import { api, minta } from '../klien.ts'

const segarkan = () => kueri.invalidateQueries({ queryKey: qVoting.queryKey })
const unggul = (v: Data) => {
  const m = Math.max(0, ...(v.hasil ?? []))
  return m ? v.pilihan.filter((_, i) => v.hasil![i] === m) : []
}
const tulisHasil = (v: Data) => {
  const m = unggul(v)
  return !v.hasil ? 'Menghitung hasil...' : !m.length ? 'Belum ada yang memilih' : m.length > 1 ? `Seri: ${gabung(m)}` : `Terpilih: ${m[0]}`
}
const wa = (v: Data, kini: Kini) =>
  'https://wa.me/?text=' + encodeURIComponent(`*Voting kelas A6*\n${v.pertanyaan}\n\n` + (sudahTutup(v)
    ? `${tulisHasil(v)}\n${v.pilihan.map((o, i) => `- ${o}: ${v.hasil?.[i] ?? 0} suara`).join('\n')}`
    : `${v.pilihan.map((o, i) => `${i + 1}. ${o}`).join('\n')}\n\n${batasVoting(v, kini)}. Pilih di aplikasi A-SIX.`))

export function Voting() {
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qVoting)
  const { data: anggota } = useSuspenseQuery(qAnggota)
  const kelas = anggota.filter((a) => a.nim)
  const [buat, setBuat] = useState(false)
  const [menu, setMenu] = useState<string | null>(null)
  const [siapa, setSiapa] = useState<string | null>(null)
  const jalan = semua.filter((v) => !sudahTutup(v)).sort((a, b) => Number(!!a.pilihanku) - Number(!!b.pilihanku) || a.tutup.localeCompare(b.tutup))
  const usai = semua.filter(sudahTutup).sort((a, b) => b.tutup.localeCompare(a.tutup))
  /* voting yang baru saja tutup: ambil hasilnya */
  const perluHasil = usai.some((v) => !v.hasil)
  useEffect(() => { if (perluHasil) void segarkan() }, [perluHasil])
  const v = semua.find((x) => x.id === menu)
  const s = semua.find((x) => x.id === siapa)
  return (
    <>
      <Kepala ke="/" judul={<h1>Voting <mark style={{ '--w': 'var(--bi)' } as CSSProperties}>kelas</mark></h1>} />
      <button className="rw ctn ksg tb" onClick={() => setBuat(true)}><span><h3>Buat voting</h3></span><Ikon n="tambah" /></button>
      {jalan.map((v) => <Kartu key={v.id} v={v} kini={kini} kelas={kelas} ikut={!!saya.nim} menu={() => setMenu(v.id)} siapa={() => setSiapa(v.id)} />)}
      {!jalan.length && <Kosong gambar="tidur" judul="Tidak ada voting berjalan"><p className="m">Semua orang di kelas boleh membuatnya.</p></Kosong>}
      {usai.length > 0 && <div className="sb"><h2>Sudah selesai</h2></div>}
      {usai.map((v) => (
        <button key={v.id} className="rw" onClick={() => setMenu(v.id)}>
          <span className="f1"><h3>{v.pertanyaan}</h3><span className="s">{tulisHasil(v)}</span><br /><span className="m s">{batasVoting(v, kini)}</span></span><Ikon n="kanan" />
        </button>
      ))}
      {buat && <Buat kini={kini} tutup={() => setBuat(false)} />}
      {v && !s && <Menu v={v} kini={kini} kelas={kelas} kelola={v.punyaku || pengurus(saya.peran)} siapa={() => setSiapa(v.id)} tutup={() => setMenu(null)} />}
      {s?.pemilih && <Siapa v={s} kelas={kelas} tutup={() => { setSiapa(null); setMenu(null) }} />}
    </>
  )
}

function Hasil({ v, kelas, siapa }: { v: Data; kelas: Teman[]; siapa: () => void }) {
  if (!v.hasil) return <p className="m s vt">Menghitung hasil...</p>
  const atas = unggul(v)
  return v.pilihan.map((o, i) => {
    const n = v.hasil![i]!
    const p = (v.pemilih?.[i] ?? []).flatMap((id) => kelas.find((a) => a.id === id) ?? [])
    return (
      <div key={i}>
        <div className={atas.includes(o) ? 'vb top' : 'vb'}>
          <i style={{ width: `${v.jumlah ? Math.round((n / v.jumlah) * 100) : 0}%` }} />
          <span><b>{o}</b>{v.pilihanku?.includes(i) && <span className="pb">Pilihanmu</span>}</span><span className="vj"><b>{n}</b> suara</span>
        </div>
        {p.length > 0 && (
          <button className="vo" onClick={siapa} aria-label={`Lihat siapa yang memilih ${o}`}>
            {p.slice(0, 6).map((a) => <Avatar key={a.id} a={a.avatar} nama={a.panggilan} />)}{p.length > 6 && <span className="m s">+{p.length - 6}</span>}
          </button>
        )}
      </div>
    )
  })
}

function Kartu({ v, kini, kelas, ikut, menu, siapa }: { v: Data; kini: Kini; kelas: Teman[]; ikut: boolean; menu: () => void; siapa: () => void }) {
  const [pilih, setPilih] = useState<number[]>([])
  const [ubah, setUbah] = useState(false)
  const memilih = ikut && (!v.pilihanku || ubah)
  const kirim = useMutation({
    mutationFn: () => minta(api.voting[':id'].suara.$put({ param: { id: v.id }, json: { pilihan: pilih } })),
    onSuccess: async () => {
      await segarkan()
      setUbah(false)
      pesan('Pilihanmu tersimpan')
    },
    onError: () => void segarkan(),
  })
  const ketuk = (i: number) => {
    kirim.reset()
    setPilih(v.banyak ? (pilih.includes(i) ? pilih.filter((x) => x !== i) : [...pilih, i]) : [i])
  }
  return (
    <article className="vk">
      <header>
        <Avatar a={v.pembuat?.avatar ?? null} nama={v.pembuat?.nama ?? '?'} />
        <div><h3>{v.punyaku ? 'Kamu' : namaPenulis(v.pembuat)}</h3><p className="m s">{batasVoting(v, kini)}</p></div>
        {ikut && !v.pilihanku && <span className="pb br">Belum memilih</span>}
      </header>
      <h2>{v.pertanyaan}</h2>
      <p className="m s vt">{v.banyak && 'Boleh pilih lebih dari satu. '}{v.rahasia ? 'Nama pemilih dirahasiakan.' : 'Nama pemilih terlihat.'}</p>
      {memilih ? (
        <>
          <div role="group" aria-label="Pilihan">
            {v.pilihan.map((o, i) => <button key={i} className={v.banyak ? 'vp g' : 'vp'} aria-pressed={pilih.includes(i)} onClick={() => ketuk(i)}><i />{o}</button>)}
          </div>
          <Salah e={kirim.error?.message} />
          <button className="kirim" disabled={!pilih.length || kirim.isPending} onClick={() => kirim.mutate()}>{kirim.isPending ? 'Menyimpan...' : ubah ? 'Simpan pilihan' : 'Kirim pilihan'}</button>
          {ubah ? <button className="hps ubh" onClick={() => setUbah(false)}>Batal</button> : <p className="m s vt vtg">Hasilnya terlihat setelah kamu memilih.</p>}
        </>
      ) : <Hasil v={v} kelas={kelas} siapa={siapa} />}
      <footer>
        <span className="m s">{v.jumlah} dari {kelas.length} memilih</span>
        <span>
          {ikut && v.pilihanku && !ubah && <button onClick={() => { setPilih(v.pilihanku!); setUbah(true) }}>Ubah pilihan</button>}
          <button onClick={menu} aria-label="Pilihan lain untuk voting ini"><Ikon n="titik" /></button>
        </span>
      </footer>
    </article>
  )
}

function Menu({ v, kini, kelas, kelola, siapa, tutup }: { v: Data; kini: Kini; kelas: Teman[]; kelola: boolean; siapa: () => void; tutup: () => void }) {
  const usai = sudahTutup(v)
  const m = useMutation({
    mutationFn: (hapus: boolean): Promise<unknown> => (hapus ? minta(api.voting[':id'].$delete({ param: { id: v.id } })) : minta(api.voting[':id'].tutup.$post({ param: { id: v.id } }))),
    onSuccess: async (_, hapus) => {
      await segarkan()
      tutup()
      pesan(hapus ? 'Voting dihapus' : 'Voting ditutup')
    },
  })
  return (
    <Lembar judul={usai ? 'Hasil voting' : 'Voting ini'} tutup={tutup}>
      {usai ? (
        <><p className="dt0"><b>{v.pertanyaan}</b><br /><span className="m">{batasVoting(v, kini)}. {v.jumlah} dari {kelas.length} memilih.</span></p><Hasil v={v} kelas={kelas} siapa={siapa} /></>
      ) : <p className="m" style={{ margin: '-4px 0 10px' }}>{v.pertanyaan}</p>}
      <a className="lu lw0" href={wa(v, kini)} target="_blank" rel="noopener noreferrer">{usai ? 'Bagikan hasil ke WhatsApp' : 'Ajak memilih lewat WhatsApp'}</a>
      <Salah e={m.error?.message} />
      {kelola && !usai && <button className="lu lw0" disabled={m.isPending} onClick={() => m.mutate(false)}>Tutup voting sekarang</button>}
      {kelola && <Hapus sibuk={m.isPending} jalan={() => m.mutate(true)}>Hapus voting</Hapus>}
    </Lembar>
  )
}

function Siapa({ v, kelas, tutup }: { v: Data; kelas: Teman[]; tutup: () => void }) {
  const nama = (id: string[]) => kelas.filter((a) => id.includes(a.id)).map((a) => a.panggilan)
  const sudah = v.pemilih!.flat()
  const belum = kelas.filter((a) => !sudah.includes(a.id)).map((a) => a.panggilan)
  return (
    <Lembar judul="Siapa memilih apa" tutup={tutup}>
      {v.pilihan.map((o, i) => (
        <div key={i}><h3 className="vh3">{o} <span className="m">{v.hasil![i]} suara</span></h3><p className="vn">{nama(v.pemilih![i]!).join(', ') || 'Belum ada.'}</p></div>
      ))}
      {belum.length > 0 && <><h3 className="vh3">{sudahTutup(v) ? 'Tidak memilih' : 'Belum memilih'} <span className="m">{belum.length} orang</span></h3><p className="vn">{belum.join(', ')}</p></>}
    </Lembar>
  )
}

export type IsiVoting = { pertanyaan: string; pilihan: string[]; banyak: boolean; rahasia: boolean; tanggal: string; jam: string }
function Buat({ kini, tutup }: { kini: Kini; tutup: () => void }) {
  const [s, setS] = useState<IsiVoting>(() => draf.voting ?? { pertanyaan: '', pilihan: ['', ''], banyak: false, rahasia: false, tanggal: tambahHari(kini.tanggal, 1), jam: '20:00' })
  const simpan = useMutation({
    mutationFn: () => {
      const h = isianVoting.safeParse(s)
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return minta(api.voting.$post({ json: h.data }))
    },
    onSuccess: async () => {
      draf.voting = null
      await segarkan()
      tutup()
      pesan('Voting dibagikan ke sekelas')
    },
  })
  const ganti = (b: Partial<IsiVoting>) => {
    const x = { ...s, ...b }
    draf.voting = x
    setS(x)
    simpan.reset()
  }
  return (
    <Lembar judul="Voting baru" tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); simpan.mutate() }}>
        <label htmlFor="vq">Pertanyaan</label>
        <textarea id="vq" className="vq" rows={2} maxLength={120} placeholder="Misalnya: Hari apa kita belajar bareng?" value={s.pertanyaan} onChange={(e) => ganti({ pertanyaan: e.target.value })} />
        <p className="la">Pilihan</p>
        {s.pilihan.map((o, i) => (
          <div key={i} className="vi">
            <input aria-label={`Pilihan ${i + 1}`} maxLength={60} autoComplete="off" placeholder={`Pilihan ${i + 1}`} value={o} onChange={(e) => ganti({ pilihan: s.pilihan.map((x, n) => (n === i ? e.target.value : x)) })} />
            {s.pilihan.length > 2 && <button type="button" onClick={() => ganti({ pilihan: s.pilihan.filter((_, n) => n !== i) })} aria-label={`Hapus pilihan ${i + 1}`}><Ikon n="hapus" /></button>}
          </div>
        ))}
        {s.pilihan.length < MAKS_PILIHAN && <button type="button" className="lu" onClick={() => ganti({ pilihan: [...s.pilihan, ''] })}><Ikon n="tambah" />Tambah pilihan</button>}
        <div className="wk">
          <div><label htmlFor="vw">Ditutup tanggal</label><PilihTanggal id="vw" judul="Ditutup tanggal" min={kini.tanggal} nilai={s.tanggal} ubah={(tanggal) => ganti({ tanggal })} /></div>
          <div><label htmlFor="vj">Jam</label><PilihJam id="vj" judul="Jam ditutup" cepat={JAM_BATAS} nilai={s.jam} ubah={(jam) => ganti({ jam })} /></div>
        </div>
        <div className="vsw">
          <Sakelar nyala={s.banyak} ubah={(banyak) => ganti({ banyak })}>Boleh pilih lebih dari satu</Sakelar>
          <Sakelar nyala={s.rahasia} ubah={(rahasia) => ganti({ rahasia })}>Rahasiakan nama pemilih<small className="m">Yang terlihat hanya jumlah suaranya</small></Sakelar>
        </div>
        <Salah e={simpan.error?.message} />
        <button className="kirim" disabled={simpan.isPending}>{simpan.isPending ? 'Menyimpan...' : 'Bagikan ke sekelas'}</button>
      </form>
    </Lembar>
  )
}
