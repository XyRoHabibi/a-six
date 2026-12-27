/* Tempat menyimpan isi file: Vercel Blob kalau tersambung, selain itu folder di komputer ini (laptop atau VPS). */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { galat } from './dasar.ts'

/** Browser mengirim filenya langsung ke Vercel Blob, tidak lewat server. */
export const diBlob = !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN)
const blob = () => import('@vercel/blob')
const folder = resolve(process.env.FOLDER_BERKAS ?? '.data/berkas')
/* id selalu dibuat server (uuid); nama asli file tidak pernah dipakai sebagai alamat */
const sah = (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('Id berkas tidak sah.')
  return id
}
const alamat = (id: string) => join(folder, sah(id))
const alamatBlob = (id: string) => `berkas/${sah(id)}`

/**
 * Tautan sekali pakai supaya browser mengirim filenya langsung ke Vercel Blob; permintaan lewat server di sana dibatasi 4,5 MB.
 * null berarti filenya dikirim lewat server seperti biasa.
 */
export async function tautanKirim(id: string, ukuran: number): Promise<string | null> {
  if (!diBlob) {
    if (process.env.VERCEL) throw galat(409, 'Tempat menyimpan lampiran belum disiapkan. Hubungi super admin.')
    return null
  }
  const { issueSignedToken, presignUrl } = await blob()
  const batas = { pathname: alamatBlob(id), maximumSizeInBytes: ukuran, validUntil: Date.now() + 10 * 60_000 }
  const izin = await issueSignedToken({ ...batas, operations: ['put'] })
  return (await presignUrl(izin, { ...batas, operation: 'put', access: 'private', addRandomSuffix: false, allowOverwrite: false })).presignedUrl
}
export async function simpanBerkas(id: string, isi: Uint8Array) {
  if (diBlob) return void (await (await blob()).put(alamatBlob(id), Buffer.from(isi), { access: 'private', addRandomSuffix: false }))
  await mkdir(folder, { recursive: true })
  await writeFile(alamat(id), isi)
}
export async function bacaBerkas(id: string): Promise<ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer> | null> {
  if (!diBlob) return readFile(alamat(id)).then((b) => new Uint8Array(b), () => null)
  const h = await (await blob()).get(alamatBlob(id), { access: 'private' })
  return h?.statusCode === 200 ? h.stream : null
}
/** Menghapus isi file. Menghasilkan false kalau gagal, supaya catatannya disimpan untuk dicoba lagi. */
export async function hapusBerkas(id: string[]): Promise<boolean> {
  try {
    if (diBlob) await (await blob()).del(id.map(alamatBlob))
    else await Promise.all(id.map((i) => rm(alamat(i), { force: true })))
    return true
  } catch (e) {
    console.error('File gagal dihapus:', e)
    return false
  }
}

/** Hanya gambar dan PDF yang dibuka langsung; jenis lain diunduh supaya isinya tidak dijalankan di dalam aplikasi. */
const JENIS: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf' }
export function kepalaBerkas(nama: string): Record<string, string> {
  const jenis = JENIS[nama.split('.').pop()!.toLowerCase()]
  return {
    'Content-Type': jenis ?? 'application/octet-stream',
    'Content-Disposition': `${jenis ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(nama).replace(/['()*]/g, (h) => '%' + h.charCodeAt(0).toString(16))}`,
    'X-Content-Type-Options': 'nosniff',
  }
}
