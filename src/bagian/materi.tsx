/* Materi: baris, rincian, dan lembar menambah atau mengubah. */
import { useState } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { isianMateri, KODE_MATKUL, MATKUL, pengurus, type Matkul } from '../../bersama/aturan.ts'
import { sebutHari, wita } from '../../bersama/waktu.ts'
import { kueri, qMateri, qSaya, type Materi } from '../data.ts'
import { api, minta } from '../klien.ts'
import { PilihBerkas, tulisUkuran, useUnggah, type Lampiran } from './berkas.tsx'
import { Hapus, Ikon, Lembar, Salah, Teks } from './dasar.tsx'
import { draf } from './draf.ts'
import { namaPenulis } from './info.tsx'
import { useKini } from './kuliah.tsx'
import { pesan } from './pesan.ts'

const JENIS: Record<string, string> = { pdf: 'PDF', ppt: 'PPT', pptx: 'PPT', doc: 'DOC', docx: 'DOC', xls: 'XLS', xlsx: 'XLS', csv: 'XLS', zip: 'ZIP', rar: 'ZIP', png: 'IMG', jpg: 'IMG', jpeg: 'IMG', webp: 'IMG', gif: 'IMG' }
const jenis = (nama: string) => JENIS[nama.split('.').pop()!.toLowerCase()] ?? 'FILE'
const pendek = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
export const matkulMateri = (k: Matkul | null) => (k ? MATKUL[k].pendek : 'Tanpa mata kuliah')
const wa = (m: Materi) =>
  'https://wa.me/?text=' + encodeURIComponent(`*Materi ${matkulMateri(m.matkul)}*\n${m.judul}${m.catatan && `\n${m.catatan}`}${m.tautan && `\n\n${m.tautan}`}${m.berkas.length ? '\n\nFile-nya ada di aplikasi A-SIX.' : ''}`)

/** Baris-baris materi, lengkap dengan rincian saat diketuk. */
export function DaftarMateri({ materi, sebut, baru }: { materi: Materi[]; sebut?: boolean; baru?: Set<string> }) {
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qMateri)
  const [buka, setBuka] = useState<string | null>(null)
  const [ubah, setUbah] = useState(false)
  const x = semua.find((m) => m.id === buka)
  const tutup = () => { setBuka(null); setUbah(false) }
  return (
    <>
      {materi.map((m) => (
        <button key={m.id} className={`mr ${m.matkul ?? 'umum'}`} onClick={() => setBuka(m.id)}>
          <span className="mj">{m.berkas[0] ? jenis(m.berkas[0].nama) : <Ikon n="lain" />}</span>
          <span className="mi">
            <b>{m.judul}</b>
            <span className="m s">
              {[sebut && matkulMateri(m.matkul), m.berkas.length > 1 ? `${m.berkas.length} file` : m.berkas[0] && tulisUkuran(m.berkas[0].ukuran), m.tautan && pendek(m.tautan).split('/')[0]].filter(Boolean).join(', ')}
            </span>
          </span>
          {(m.baru || baru?.has(m.id)) && <span className="pb br">Baru</span>}
        </button>
      ))}
      {x && !ubah && (
        <Lembar judul={x.judul} tutup={tutup}>
          <p className="dt0"><b>{matkulMateri(x.matkul)}</b><br /><span className="m">Dari {namaPenulis(x.penulis)}, {sebutHari(wita(new Date(x.dibuat)).tanggal, kini.tanggal)}</span></p>
          {x.catatan && <p className="bc"><Teks t={x.catatan} /></p>}
          {x.berkas.map((f) => (
            <a key={f.id} className="lf" href={`/api/berkas/${f.id}`} target="_blank" rel="noopener">
              <span className={`mj ${x.matkul ?? 'umum'}`}>{jenis(f.nama)}</span>
              <span><b>{f.nama}</b><small className="m">{tulisUkuran(f.ukuran)}, {['PDF', 'IMG'].includes(jenis(f.nama)) ? 'ketuk untuk membuka' : 'ketuk untuk mengunduh'}</small></span>
            </a>
          ))}
          {x.tautan && (
            <a className="lf" href={x.tautan} target="_blank" rel="noopener noreferrer">
              <span className={`mj ${x.matkul ?? 'umum'}`}><Ikon n="lain" /></span><span><b>Buka tautan</b><small className="m">{pendek(x.tautan)}</small></span>
            </a>
          )}
          <a className="lu lw0" href={wa(x)} target="_blank" rel="noopener noreferrer">Bagikan ke WhatsApp</a>
          {pengurus(saya.peran) && <button className="hps ubh" onClick={() => setUbah(true)}>Ubah materi</button>}
        </Lembar>
      )}
      {x && ubah && <TulisMateri m={x} tutup={tutup} />}
    </>
  )
}

export type IsiMateri = { judul: string; matkul: Matkul | 'umum' | ''; tautan: string; catatan: string; berkas: Lampiran[] }

export function TulisMateri({ m, matkul, tutup }: { m?: Materi; matkul?: Matkul; tutup: () => void }) {
  const [s, setS] = useState<IsiMateri>(() => {
    if (m) return { judul: m.judul, matkul: m.matkul ?? 'umum', tautan: m.tautan, catatan: m.catatan, berkas: m.berkas }
    const d = draf.materi ?? { judul: '', matkul: '', tautan: '', catatan: '', berkas: [] }
    return { ...d, matkul: d.matkul || (matkul ?? '') }
  })
  const [salah, setSalah] = useState('')
  const ganti = (b: Partial<IsiMateri>) =>
    setS((l) => {
      const x = { ...l, ...b }
      if (!m) draf.materi = x
      return x
    })
  /* judul yang masih kosong diisi dari nama file pertama */
  const gantiBerkas = (berkas: Lampiran[]) => ganti({ berkas, ...(!s.judul.trim() && berkas[0] ? { judul: berkas[0].nama.replace(/\.[^.]+$/, '').slice(0, 70) } : {}) })
  const { naik, pilih } = useUnggah(s.berkas, gantiBerkas, setSalah, ' Unggah ke Google Drive, lalu tempel tautannya.')
  const beres = async (kata: string) => {
    if (!m) draf.materi = null
    await kueri.invalidateQueries({ queryKey: qMateri.queryKey })
    tutup()
    pesan(kata)
  }
  const simpan = useMutation({
    mutationFn: () => {
      if (!s.judul.trim()) throw new Error('Isi judul materinya dulu.')
      if (!s.matkul) throw new Error('Pilih mata kuliah, atau pilih Tanpa mata kuliah.')
      const h = isianMateri.safeParse({ ...s, matkul: s.matkul === 'umum' ? null : s.matkul, berkas: s.berkas.map((f) => f.id) })
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return m ? minta(api.materi[':id'].$put({ param: { id: m.id }, json: h.data })) : minta(api.materi.$post({ json: h.data }))
    },
    onSuccess: () => beres(m ? 'Materi diubah' : 'Materi dibagikan ke sekelas'),
    onError: (e) => setSalah(e.message),
  })
  const buang = useMutation({ mutationFn: () => minta(api.materi[':id'].$delete({ param: { id: m!.id } })), onSuccess: () => beres('Materi dihapus'), onError: (e) => setSalah(e.message) })
  const sibuk = simpan.isPending || buang.isPending || !!naik
  return (
    <Lembar judul={m ? 'Ubah materi' : 'Materi baru'} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); setSalah(''); simpan.mutate() }}>
        <label htmlFor="mj">Judul</label>
        <input id="mj" autoComplete="off" maxLength={70} placeholder="Misalnya: Slide pertemuan 6" value={s.judul} onChange={(e) => ganti({ judul: e.target.value })} />
        <label htmlFor="mk">Mata kuliah</label>
        <select id="mk" value={s.matkul} onChange={(e) => ganti({ matkul: e.target.value as IsiMateri['matkul'] })}>
          <option value="">Pilih mata kuliah</option>
          {KODE_MATKUL.map((k) => <option key={k} value={k}>{MATKUL[k].pendek}</option>)}
          <option value="umum">Tanpa mata kuliah</option>
        </select>
        <p className="la">File</p>
        <PilihBerkas berkas={s.berkas} ganti={gantiBerkas} naik={naik} pilih={pilih} />
        <label htmlFor="mu" className="la">Tautan <span className="m">(kalau ada)</span></label>
        <input id="mu" type="url" inputMode="url" autoCapitalize="off" autoComplete="off" maxLength={500} placeholder="Google Drive, YouTube, atau web" value={s.tautan} onChange={(e) => ganti({ tautan: e.target.value })} />
        <label htmlFor="td" className="la">Catatan <span className="m">(boleh kosong)</span></label>
        <textarea id="td" rows={2} maxLength={500} placeholder="Misalnya: baca halaman 10 sampai 24" value={s.catatan} onChange={(e) => ganti({ catatan: e.target.value })} />
        <Salah e={salah} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : naik ? 'Menunggu file...' : m ? 'Simpan' : 'Bagikan ke sekelas'}</button>
        {m && <Hapus sibuk={sibuk} jalan={() => buang.mutate()}>Hapus materi</Hapus>}
      </form>
    </Lembar>
  )
}
