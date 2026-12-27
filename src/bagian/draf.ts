import type { IsiKelompok } from '../halaman/Kelompok.tsx'
import type { IsiVoting } from '../halaman/Voting.tsx'
import type { IsiMateri } from './materi.tsx'
import type { IsiTugas } from './tugas.tsx'

type Draf = { info: string; tugas: IsiTugas | null; catatan: Record<string, string>; materi: IsiMateri | null; kelompok: IsiKelompok | null; voting: IsiVoting | null }
const kosong = (): Draf => ({ info: '', tugas: null, catatan: {}, materi: null, kelompok: null, voting: null })
/** Tulisan yang belum disimpan, supaya tidak hilang kalau lembarnya tertutup. Dikosongkan saat keluar akun. */
export const draf = kosong()
export const kosongkanDraf = () => void Object.assign(draf, kosong())
