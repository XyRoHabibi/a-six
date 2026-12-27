/* Memilih dan mengunggah file, dipakai untuk lampiran tugas dan materi. */
import { useState } from 'react'
import type { ClientResponse } from 'hono/client'
import { MAKS_BERKAS, MAKS_LAMPIRAN } from '../../bersama/aturan.ts'
import { api, Galat, minta } from '../klien.ts'
import { Ikon } from './dasar.tsx'

export type Lampiran = { id: string; nama: string; ukuran: number }
export const tulisUkuran = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace('.', ',')} MB`)

async function unggah(f: File): Promise<Lampiran> {
  const { kirimKe, ...lampiran } = await minta(api.berkas.izin.$post({ json: { nama: f.name, ukuran: f.size } }))
  if (kirimKe) {
    /* langsung ke tempat penyimpanan, tidak lewat server aplikasi */
    const r = await fetch(kirimKe, { method: 'PUT', body: f }).catch(() => null)
    if (!r?.ok) throw new Galat(r?.status ?? 0, `${f.name} gagal diunggah. Periksa internetmu, lalu coba lagi.`)
    return lampiran
  }
  const body = new FormData()
  body.set('berkas', f)
  return minta(fetch('/api/berkas', { method: 'POST', body }) as unknown as Promise<ClientResponse<Lampiran>>)
}

export function useUnggah(berkas: Lampiran[], ganti: (b: Lampiran[]) => void, setSalah: (e: string) => void, saran = '') {
  const [naik, setNaik] = useState('')
  const pilih = async (daftar: File[]) => {
    setSalah('')
    let kini = berkas
    for (const f of daftar) {
      if (kini.length >= MAKS_LAMPIRAN) { setSalah(`Paling banyak ${MAKS_LAMPIRAN} file.`); break }
      if (f.size > MAKS_BERKAS) { setSalah(`${f.name} lebih dari 10 MB.${saran}`); continue }
      setNaik(f.name)
      try {
        kini = [...kini, await unggah(f)]
        ganti(kini)
      } catch (e) {
        setSalah((e as Error).message)
      }
    }
    setNaik('')
  }
  return { naik, pilih }
}

export function PilihBerkas({ berkas, ganti, naik, pilih }: { berkas: Lampiran[]; ganti: (b: Lampiran[]) => void; naik: string; pilih: (f: File[]) => Promise<void> }) {
  return (
    <>
      {berkas.map((f) => (
        <div key={f.id} className="lf">
          <Ikon n="klip" /><span><b>{f.nama}</b><small className="m">{tulisUkuran(f.ukuran)}</small></span>
          <button type="button" onClick={() => ganti(berkas.filter((x) => x.id !== f.id))} aria-label={`Hapus file ${f.nama}`}><Ikon n="hapus" /></button>
        </div>
      ))}
      {naik && <div className="lf naik" role="status"><Ikon n="klip" /><span><b>{naik}</b><small className="m">Mengunggah...</small></span></div>}
      {berkas.length < MAKS_LAMPIRAN && !naik && (
        <>
          <input id="tf" className="vh" type="file" multiple onChange={(e) => { const d = [...(e.target.files ?? [])]; e.target.value = ''; void pilih(d) }} />
          <label className="lu" htmlFor="tf"><Ikon n="klip" />Pilih file<small className="m">Paling besar 10 MB</small></label>
        </>
      )}
    </>
  )
}
