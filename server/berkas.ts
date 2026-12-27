/* Tempat menyimpan isi file. Sekarang di folder komputer ini; saat aplikasinya diunggah, cukup file ini yang diganti. */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const folder = resolve(process.env.FOLDER_BERKAS ?? '.data/berkas')
/* id selalu dibuat server (uuid); nama asli file tidak pernah dipakai sebagai alamat */
const alamat = (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('Id berkas tidak sah.')
  return join(folder, id)
}
export async function simpanBerkas(id: string, isi: Uint8Array) {
  await mkdir(folder, { recursive: true })
  await writeFile(alamat(id), isi)
}
export const bacaBerkas = (id: string) => readFile(alamat(id)).catch(() => null)
export const hapusBerkas = (id: string[]) => Promise.all(id.map((i) => rm(alamat(i), { force: true })))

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
