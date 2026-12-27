import { sebutHari, tulisJam, wita } from '../../bersama/waktu.ts'
import type { Voting } from '../data.ts'
import type { Kini } from './kuliah.tsx'

export const sudahTutup = (v: Voting) => v.ditutup || Date.parse(v.tutup) <= Date.now()
/** Voting yang masih menunggu pilihanku. */
export const belumDipilih = (semua: Voting[]) => semua.filter((v) => !sudahTutup(v) && !v.pilihanku)
export function batasVoting(v: Voting, kini: Kini): string {
  if (v.ditutup) return 'Ditutup lebih awal'
  const t = wita(new Date(v.tutup))
  return `${sudahTutup(v) ? 'Ditutup' : 'Sampai'} ${sebutHari(t.tanggal, kini.tanggal)}, ${tulisJam(t.menit)}`
}
