/* Memilih dan mengunggah file, dipakai untuk lampiran tugas dan materi. */
import { useEffect, useRef, useState } from 'react'
import type { ClientResponse } from 'hono/client'
import { MAKS_BERKAS, MAKS_LAMPIRAN } from '../../bersama/aturan.ts'
import { api, Galat, minta } from '../klien.ts'
import { Ikon } from './dasar.tsx'

export type Lampiran = { id: string; nama: string; ukuran: number }
export const tulisUkuran = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace('.', ',')} MB`)

/** Menghapus file yang belum disimpan. Kalau gagal, server membersihkannya sendiri nanti. */
const hapusFile = (id: string) => void minta(api.berkas[':id'].$delete({ param: { id } }, { init: { keepalive: true } })).catch(() => {})

/** `catat` dipanggil begitu tempatnya disediakan, sebelum isinya selesai dikirim. */
async function unggah(f: File, signal: AbortSignal, catat: (id: string) => void): Promise<Lampiran> {
  const { kirimKe, ...lampiran } = await minta(api.berkas.izin.$post({ json: { nama: f.name, ukuran: f.size } }))
  if (kirimKe) {
    catat(lampiran.id)
    signal.throwIfAborted()
    /* langsung ke tempat penyimpanan, tidak lewat server aplikasi */
    const r = await fetch(kirimKe, { method: 'PUT', body: f, signal }).catch(() => null)
    if (!r?.ok) throw new Galat(r?.status ?? 0, `${f.name} gagal diunggah. Periksa internetmu, lalu coba lagi.`)
    return lampiran
  }
  const body = new FormData()
  body.set('berkas', f)
  const l = await minta(fetch('/api/berkas', { method: 'POST', body, signal }) as unknown as Promise<ClientResponse<Lampiran>>)
  catat(l.id)
  return l
}

/**
 * File yang baru diunggah ikut terhapus dari penyimpanan kalau dibuang, unggahannya dibatalkan, atau lembarnya ditutup sebelum disimpan.
 * File yang sudah tersimpan di tugas atau materinya baru terhapus saat perubahannya disimpan.
 */
export function useUnggah({ berkas, ganti, setSalah, lupakan, saran = '' }: { berkas: Lampiran[]; ganti: (b: Lampiran[]) => void; setSalah: (e: string) => void; lupakan: () => void; saran?: string }) {
  const [naik, setNaik] = useState('')
  /* isian lain bisa berubah selama filenya naik, jadi selalu dibaca yang terakhir */
  const kini = useRef({ berkas, ganti, lupakan })
  kini.current = { berkas, ganti, lupakan }
  const baru = useRef(new Set<string>())
  const jalan = useRef<AbortController | null>(null)
  const tersimpan = useRef<Promise<boolean>>(Promise.resolve(false))
  const hapus = (id: string) => { if (baru.current.delete(id)) hapusFile(id) }
  const ubah = (b: Lampiran[]) => { kini.current.berkas = b; kini.current.ganti(b) }

  useEffect(() => () => {
    jalan.current?.abort()
    kini.current.lupakan()
    /* kalau sedang disimpan, tunggu dulu hasilnya */
    void tersimpan.current.then((jadi) => { if (!jadi) [...baru.current].forEach(hapus) })
  }, [])

  const pilih = async (daftar: File[]) => {
    setSalah('')
    const batal = (jalan.current = new AbortController())
    for (const f of daftar) {
      if (kini.current.berkas.length >= MAKS_LAMPIRAN) { setSalah(`Paling banyak ${MAKS_LAMPIRAN} file.`); break }
      if (f.size > MAKS_BERKAS) { setSalah(`${f.name} lebih dari 10 MB.${saran}`); continue }
      setNaik(f.name)
      let id = ''
      try {
        const l = await unggah(f, batal.signal, (x) => { id = x; baru.current.add(x) })
        batal.signal.throwIfAborted()
        ubah([...kini.current.berkas, l])
      } catch (e) {
        hapus(id)
        if (batal.signal.aborted) break
        setSalah((e as Error).message)
      }
    }
    setNaik('')
  }
  return {
    naik,
    pilih,
    batal: () => jalan.current?.abort(),
    buang: (id: string) => { ubah(kini.current.berkas.filter((x) => x.id !== id)); hapus(id) },
    /** Membungkus permintaan simpannya, supaya file yang jadi dipakai tidak ikut dihapus. */
    simpankan: <T,>(janji: Promise<T>) => { tersimpan.current = janji.then(() => true, () => false); return janji },
  }
}

export function PilihBerkas({ berkas, u: { naik, pilih, batal, buang } }: { berkas: Lampiran[]; u: ReturnType<typeof useUnggah> }) {
  return (
    <>
      {berkas.map((f) => (
        <div key={f.id} className="lf">
          <Ikon n="klip" /><span><b>{f.nama}</b><small className="m">{tulisUkuran(f.ukuran)}</small></span>
          <button type="button" onClick={() => buang(f.id)} aria-label={`Hapus file ${f.nama}`}><Ikon n="hapus" /></button>
        </div>
      ))}
      {naik && (
        <div className="lf naik">
          <Ikon n="klip" /><span role="status"><b>{naik}</b><small className="m">Mengunggah...</small></span>
          <button type="button" onClick={batal} aria-label={`Batal mengunggah ${naik}`}><Ikon n="hapus" /></button>
        </div>
      )}
      {berkas.length < MAKS_LAMPIRAN && !naik && (
        <>
          <input id="tf" className="vh" type="file" multiple onChange={(e) => { const d = [...(e.target.files ?? [])]; e.target.value = ''; void pilih(d) }} />
          <label className="lu" htmlFor="tf"><Ikon n="klip" />Pilih file<small className="m">Paling besar 10 MB</small></label>
        </>
      )}
    </>
  )
}
