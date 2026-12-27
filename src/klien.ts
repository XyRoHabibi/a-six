import { hc, type ClientResponse } from 'hono/client'
import type { Api } from '../server/api.ts'

export const api = hc<Api>(location.origin).api

export class Galat extends Error {
  status: number
  constructor(status: number, pesan: string) {
    super(pesan)
    this.status = status
  }
}

/** Menjalankan permintaan; kalau gagal, melempar pesan yang siap ditampilkan. */
export async function minta<T>(janji: Promise<ClientResponse<T>>): Promise<T> {
  let r: ClientResponse<T>
  try {
    r = await janji
  } catch {
    throw new Galat(0, 'Tidak bisa terhubung. Periksa internetmu, lalu coba lagi.')
  }
  const isi: unknown = await r.json().catch(() => null)
  if (r.ok) return isi as T
  const pesan = isi && typeof isi === 'object' && 'galat' in isi && typeof isi.galat === 'string' ? isi.galat : null
  throw new Galat(r.status, pesan ?? 'Ada gangguan di server. Coba lagi sebentar.')
}
