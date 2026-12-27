/* Tugas: kartu, rincian, dan lembar menambah atau mengubah. */
import { useState } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { isianTugas, KODE_MATKUL, MATKUL, pengurus, type Matkul } from '../../bersama/aturan.ts'
import { selisihHari, tambahHari, tulisHari, tulisJam, wita } from '../../bersama/waktu.ts'
import { kueri, qSaya, qTugas, type Tugas } from '../data.ts'
import { api, minta } from '../klien.ts'
import { PilihBerkas, tulisUkuran, useUnggah, type Lampiran } from './berkas.tsx'
import { Hapus, Ikon, Lembar, Salah, Teks } from './dasar.tsx'
import { draf } from './draf.ts'
import { useKini, type Kini } from './kuliah.tsx'
import { pesan } from './pesan.ts'

const namaMatkul = (k: Matkul | null) => (k ? MATKUL[k].pendek : 'Tanpa mata kuliah')
const batasDari = (t: Tugas) => wita(new Date(t.batas))
const lewat = (t: Tugas, kini: Kini) => {
  const b = batasDari(t)
  return b.tanggal < kini.tanggal || (b.tanggal === kini.tanggal && b.menit < kini.menit)
}
/** Tugas yang sudah lebih dari seminggu lewat tidak lagi dihitung sebagai yang harus dikerjakan. */
const lama = (t: Tugas, kini: Kini) => batasDari(t).tanggal < tambahHari(kini.tanggal, -7)
export const pilahTugas = (semua: Tugas[], kini: Kini) => ({
  belum: semua.filter((t) => !t.selesai && !lama(t, kini)),
  lewat: semua.filter((t) => !t.selesai && lama(t, kini)).reverse(),
  selesai: semua.filter((t) => t.selesai).reverse(),
})
function useTanda() {
  return useMutation({
    mutationFn: (t: Tugas) => minta(api.tugas[':id'].selesai.$put({ param: { id: t.id }, json: { selesai: !t.selesai } })),
    /* langsung berubah di layar; dikembalikan kalau gagal tersimpan */
    onMutate: async (t) => {
      await kueri.cancelQueries({ queryKey: qTugas.queryKey })
      const ganti = (selesai: boolean) => kueri.setQueryData(qTugas.queryKey, (l) => l?.map((x) => (x.id === t.id ? { ...x, selesai } : x)))
      ganti(!t.selesai)
      pesan(t.selesai ? 'Tugas dibuka lagi' : 'Ditandai selesai')
      return () => ganti(t.selesai)
    },
    onError: (e, _, kembali) => {
      kembali?.()
      pesan(e.message)
    },
    onSettled: () => kueri.invalidateQueries({ queryKey: qTugas.queryKey }),
  })
}

/** Deretan kartu tugas, lengkap dengan rincian saat diketuk. */
export function DaftarTugas({ tugas }: { tugas: Tugas[] }) {
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qTugas)
  const [buka, setBuka] = useState<string | null>(null)
  const [ubah, setUbah] = useState(false)
  const tanda = useTanda()
  const t = semua.find((x) => x.id === buka)
  const tutup = () => { setBuka(null); setUbah(false) }
  return (
    <>
      {tugas.map((t) => {
        const b = batasDari(t)
        const n = selisihHari(kini.tanggal, b.tanggal)
        return (
          <article key={t.id} className={`tg ${t.selesai ? 'sudah' : ''} ${t.matkul ?? 'umum'}`}>
            <span className="hr">{t.selesai ? 'Selesai' : lewat(t, kini) ? 'Lewat' : n < 1 ? 'Hari ini' : n === 1 ? 'Besok' : <><span className="n">{n}</span>hari lagi</>}</span>
            <div>
              <button className="ed" onClick={() => setBuka(t.id)}>
                <h3>{t.nama}</h3>
                <p className="m s">{namaMatkul(t.matkul)}</p>
                <p className="s tw0">
                  <span className="tj0"><span>{tulisHari(b.tanggal)},</span> <span>{tulisJam(b.menit)}</span></span>
                  {t.berkas.length > 0 && <span className="nl"><Ikon n="klip" />{t.berkas.length}<span className="vh"> lampiran</span></span>}
                  {t.pribadi && <span className="pb">Pribadi</span>}
                </p>
              </button>
            </div>
            {saya.nim && (
              <button className="ck" onClick={() => tanda.mutate(t)} aria-label={`${t.selesai ? 'Batalkan' : 'Tandai'} ${t.nama} selesai`}><Ikon n="centang" /></button>
            )}
          </article>
        )
      })}
      {t && !ubah && (
        <Lembar judul={t.nama} tutup={tutup}>
          <p className="dt0">
            <b>{tulisHari(batasDari(t).tanggal)}, {tulisJam(batasDari(t).menit)}</b><br />
            <span className="m">{namaMatkul(t.matkul)}{t.pribadi ? ', tugas pribadi' : t.penulis ? `, dari ${t.penulis.nama}` : ''}</span>
          </p>
          {t.deskripsi && <p className="bc"><Teks t={t.deskripsi} /></p>}
          {t.berkas.map((f) => (
            <a key={f.id} className="lf" href={`/api/berkas/${f.id}`} target="_blank" rel="noopener">
              <Ikon n="klip" /><span><b>{f.nama}</b><small className="m">{tulisUkuran(f.ukuran)}</small></span>
            </a>
          ))}
          {saya.nim && <button className="kirim" onClick={() => { tanda.mutate(t); tutup() }}>{t.selesai ? 'Buka lagi' : 'Tandai selesai'}</button>}
          {(t.pribadi || pengurus(saya.peran)) && <button className="hps ubh" onClick={() => setUbah(true)}>Ubah tugas</button>}
        </Lembar>
      )}
      {t && ubah && <TulisTugas t={t} tutup={tutup} />}
    </>
  )
}

export type IsiTugas = { nama: string; matkul: Matkul | 'umum' | ''; tanggal: string; jam: string; deskripsi: string; pribadi: boolean; berkas: Lampiran[] }

/** Menambah tugas, atau mengubah tugas `t`. */
export function TulisTugas({ t, matkul, tutup }: { t?: Tugas; matkul?: Matkul; tutup: () => void }) {
  const kini = useKini()
  const { data: saya } = useSuspenseQuery(qSaya)
  const urus = pengurus(saya.peran)
  const [s, setS] = useState<IsiTugas>(() => {
    if (t) {
      const b = batasDari(t)
      return { nama: t.nama, matkul: t.matkul ?? 'umum', tanggal: b.tanggal, jam: tulisJam(b.menit, ':'), deskripsi: t.deskripsi, pribadi: t.pribadi, berkas: t.berkas }
    }
    return draf.tugas ?? { nama: '', matkul: matkul ?? '', tanggal: '', jam: '23:59', deskripsi: '', pribadi: !urus, berkas: [] }
  })
  const [salah, setSalah] = useState('')
  const ganti = (b: Partial<IsiTugas>) =>
    setS((l) => {
      const x = { ...l, ...b }
      if (!t) draf.tugas = x
      return x
    })
  const beres = async (kata: string) => {
    if (!t) draf.tugas = null
    await kueri.invalidateQueries({ queryKey: qTugas.queryKey })
    tutup()
    pesan(kata)
  }
  const { naik, pilih } = useUnggah(s.berkas, (berkas) => ganti({ berkas }), setSalah)
  const simpan = useMutation({
    mutationFn: () => {
      const h = isianTugas.safeParse({ ...s, matkul: s.matkul === 'umum' ? null : s.matkul || null, berkas: s.berkas.map((f) => f.id) })
      const awal = h.success ? null : h.error.issues[0]!
      if (awal && awal.path[0] === 'nama') throw new Error(awal.message)
      if (!s.matkul) throw new Error('Pilih mata kuliah, atau pilih Tanpa mata kuliah.')
      if (!h.success) throw new Error(awal!.message)
      return t ? minta(api.tugas[':id'].$put({ param: { id: t.id }, json: h.data })) : minta(api.tugas.$post({ json: h.data }))
    },
    onSuccess: () => beres(t ? 'Tugas diubah' : s.pribadi ? 'Tugas pribadi ditambahkan' : 'Tugas dibagikan ke sekelas'),
    onError: (e) => setSalah(e.message),
  })
  const buang = useMutation({
    mutationFn: () => minta(api.tugas[':id'].$delete({ param: { id: t!.id } })),
    onSuccess: () => beres('Tugas dihapus'),
    onError: (e) => setSalah(e.message),
  })
  const sibuk = simpan.isPending || buang.isPending || !!naik
  return (
    <Lembar judul={t ? 'Ubah tugas' : urus ? 'Tugas baru' : 'Tugas pribadi'} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); setSalah(''); simpan.mutate() }}>
        {!t && urus && saya.nim && (
          <div className="pj pjs" role="group" aria-label="Tugas untuk siapa">
            {[false, true].map((p) => <button key={String(p)} type="button" aria-pressed={s.pribadi === p} onClick={() => ganti({ pribadi: p })}>{p ? 'Pribadi' : 'Sekelas'}</button>)}
          </div>
        )}
        <p className="m s kt0">{s.pribadi ? 'Hanya kamu yang bisa melihat tugas ini.' : 'Muncul di semua anggota A6.'}</p>
        <label htmlFor="tugas-nama">Nama tugas</label>
        <input id="tugas-nama" autoComplete="off" maxLength={60} placeholder="Misalnya: Latihan soal graf" value={s.nama} onChange={(e) => ganti({ nama: e.target.value })} />
        <label htmlFor="tugas-matkul">Mata kuliah</label>
        <select id="tugas-matkul" value={s.matkul} onChange={(e) => ganti({ matkul: e.target.value as IsiTugas['matkul'] })}>
          <option value="">Pilih mata kuliah</option>
          {KODE_MATKUL.map((k) => <option key={k} value={k}>{MATKUL[k].pendek}</option>)}
          <option value="umum">Tanpa mata kuliah</option>
        </select>
        <div className="wk">
          <div><label htmlFor="tugas-tanggal">Batas kumpul</label><input id="tugas-tanggal" type="date" min={kini.tanggal} value={s.tanggal} onChange={(e) => ganti({ tanggal: e.target.value })} /></div>
          <div><label htmlFor="tugas-jam">Jam</label><input id="tugas-jam" type="time" value={s.jam} onChange={(e) => ganti({ jam: e.target.value })} /></div>
        </div>
        <label htmlFor="td" className="la">Deskripsi <span className="m">(boleh kosong)</span></label>
        <textarea id="td" rows={3} maxLength={2000} placeholder="Cara mengerjakan, format file, atau tempat mengumpulkan" value={s.deskripsi} onChange={(e) => ganti({ deskripsi: e.target.value })} />
        <p className="la">Lampiran <span className="m">(boleh kosong)</span></p>
        <PilihBerkas berkas={s.berkas} ganti={(berkas) => ganti({ berkas })} naik={naik} pilih={pilih} />
        <Salah e={salah} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : naik ? 'Menunggu file...' : 'Simpan'}</button>
        {t && <Hapus sibuk={sibuk} jalan={() => buang.mutate()}>Hapus tugas</Hapus>}
      </form>
    </Lembar>
  )
}
