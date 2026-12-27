/* Info kelas: lonceng, lembar menulis, dan teks untuk WhatsApp. */
import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { isianInfo, MATKUL, NAMA_PERAN, type Matkul, type Peran } from '../../bersama/aturan.ts'
import { sebutHari, tambahHari, tulisHari, tulisJam, wita } from '../../bersama/waktu.ts'
import { kueri, qInfo, qJadwal, type Info } from '../data.ts'
import { api, minta } from '../klien.ts'
import { Hapus, Ikon, Lembar, Sakelar, Salah } from './dasar.tsx'
import { draf } from './draf.ts'
import { diHari, namaUjian, opsiMatkul, useKini, type Kini } from './kuliah.tsx'
import { Pilihan, type Opsi } from './Pilih.tsx'
import { pesan } from './pesan.ts'

type Penulis = { nama: string; peran: Peran } | null
export const namaPenulis = (p: Penulis) => p?.nama ?? 'Pengurus'
/** "Admin, hari ini 08.45" */
export function keteranganTulis(p: Penulis, dibuat: string, kini: Kini) {
  const w = wita(new Date(dibuat))
  const hari = sebutHari(w.tanggal, kini.tanggal)
  const kapan = w.tanggal >= tambahHari(kini.tanggal, -1) ? `${hari} ${tulisJam(w.menit)}` : hari
  return p && p.peran !== 'super_admin' && p.peran !== 'anggota' ? `${NAMA_PERAN[p.peran]}, ${kapan}` : kapan[0]!.toUpperCase() + kapan.slice(1)
}
const tentang = (i: Pick<Info, 'matkul' | 'tanggal'>) => (i.matkul && i.tanggal ? `${MATKUL[i.matkul].pendek}, ${tulisHari(i.tanggal)}` : null)
export const tentangInfo = tentang
export const waInfo = (i: Info) =>
  'https://wa.me/?text=' + encodeURIComponent([`*Info kelas A6*`, tentang(i), i.isi, '', `${namaPenulis(i.penulis)}${i.penulis && i.penulis.peran !== 'super_admin' ? `, ${NAMA_PERAN[i.penulis.peran].toLowerCase()}` : ''}`].filter((b) => b !== null).join('\n'))

export function Lonceng() {
  const ke = useNavigate()
  const { data } = useQuery(qInfo)
  const baru = data?.filter((i) => i.baru).length ?? 0
  return (
    <button className="bul" onClick={() => ke({ to: '/info' })} aria-label={baru ? `Info kelas, ${baru} baru` : 'Info kelas'}>
      <Ikon n="bel" />{baru > 0 && <u />}
    </button>
  )
}

/** Menulis info baru, atau mengubah info `i`. */
export function TulisInfo({ i, tutup }: { i?: Info; tutup: () => void }) {
  const kini = useKini()
  const { data: jadwal } = useQuery(qJadwal)
  const [isi, setIsi] = useState(i?.isi ?? draf.info)
  const [penting, setPenting] = useState(i?.penting ?? false)
  const [untuk, setUntuk] = useState(i?.matkul && i.tanggal ? `${i.matkul}|${i.tanggal}` : '')
  const [salah, setSalah] = useState('')
  /* kuliah dua minggu ke depan; pilihan lama tetap ada walaupun tanggalnya sudah lewat */
  const pilihan = new Map<string, Opsi<string>>()
  const taruh = (k: Matkul, t: string, ket: string, n = MATKUL[k].pendek) => pilihan.set(`${k}|${t}`, { ...opsiMatkul(k), v: `${k}|${t}`, n, ket })
  if (i?.matkul && i.tanggal) taruh(i.matkul, i.tanggal, tulisHari(i.tanggal))
  if (jadwal)
    for (let n = 0; n < 14; n++) {
      const t = tambahHari(kini.tanggal, n)
      const ket = n < 2 ? sebutHari(t, kini.tanggal) : tulisHari(t)
      for (const u of jadwal.ujian) if (u.tanggal === t) taruh(u.matkul, t, ket, namaUjian(u))
      for (const k of diHari(jadwal, t)) if (!pilihan.has(`${k.matkul}|${t}`)) taruh(k.matkul, t, ket)
    }
  const beres = async (kata: string) => {
    if (!i) draf.info = ''
    await kueri.invalidateQueries({ queryKey: qInfo.queryKey })
    tutup()
    pesan(kata)
  }
  const simpan = useMutation({
    mutationFn: () => {
      const [matkul, tanggal] = untuk ? (untuk.split('|') as [Matkul, string]) : [null, null]
      const h = isianInfo.safeParse({ isi, penting, matkul, tanggal })
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return i ? minta(api.info[':id'].$put({ param: { id: i.id }, json: h.data })) : minta(api.info.$post({ json: h.data }))
    },
    onSuccess: () => beres(i ? 'Info diubah' : 'Info dibagikan ke sekelas'),
    onError: (e) => setSalah(e.message),
  })
  const buang = useMutation({
    mutationFn: () => minta(api.info[':id'].$delete({ param: { id: i!.id } })),
    onSuccess: () => beres('Info dihapus'),
    onError: (e) => setSalah(e.message),
  })
  const sibuk = simpan.isPending || buang.isPending
  return (
    <Lembar judul={i ? 'Ubah info' : 'Info baru'} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); setSalah(''); simpan.mutate() }}>
        <label htmlFor="isi-info">Isi info</label>
        <textarea id="isi-info" rows={5} maxLength={1000} placeholder="Misalnya: Basis Data besok pindah ke Lab 2" value={isi} onChange={(e) => { setIsi(e.target.value); if (!i) draf.info = e.target.value }} />
        {pilihan.size > 0 && (
          <>
            <label htmlFor="untuk-info" className="la">Tentang kuliah atau ujian</label>
            <Pilihan id="untuk-info" judul="Tentang kuliah atau ujian" nilai={untuk} ubah={setUntuk} opsi={[{ v: '', n: 'Bukan tentang satu kuliah' }, ...pilihan.values()]} />
            {untuk && <p className="m s bwh-isian">Info ini juga tampil di jadwal hari itu.</p>}
          </>
        )}
        <Sakelar nyala={penting} ubah={setPenting}>Penting<small className="m">Selalu di atas dan tampil di Beranda</small></Sakelar>
        <Salah e={salah} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : i ? 'Simpan' : 'Bagikan ke sekelas'}</button>
        {i && <Hapus sibuk={sibuk} jalan={() => buang.mutate()}>Hapus info</Hapus>}
      </form>
    </Lembar>
  )
}
