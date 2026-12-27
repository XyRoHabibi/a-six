import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { JUMLAH_AVATAR } from '../../bersama/aturan.ts'
import { kueri, qAnggota, qSaya } from '../data.ts'
import { api, minta } from '../klien.ts'
import { Avatar } from './dasar.tsx'

export function usePakaiAvatar(selesai: () => unknown) {
  return useMutation({
    mutationFn: (avatar: number) => minta(api.saya.avatar.$put({ json: { avatar } })),
    onSuccess: async () => {
      await Promise.all([kueri.invalidateQueries({ queryKey: ['saya'] }), kueri.invalidateQueries({ queryKey: ['anggota'] })])
      await selesai()
    },
    onError: () => kueri.invalidateQueries({ queryKey: ['anggota'] }),
  })
}

/** Siapa yang memakai gaya ini, selain diri sendiri. Diperbarui terus karena teman bisa memilih bersamaan. */
export function usePemakai() {
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery({ ...qAnggota, staleTime: 0, refetchInterval: 8000 })
  return (i: number) => semua.find((a) => a.id !== saya.id && a.avatar === i)?.panggilan
}

/** Semua gaya avatar; yang sudah dipakai teman ada di belakang dan tidak bisa dipilih. */
export function PilihanAvatar({ pemakai, dipilih, tanda, kunci, pilih }: { pemakai: (i: number) => string | undefined; dipilih: number | null; tanda: string; kunci: boolean; pilih: (i: number) => void }) {
  const urut = Array.from({ length: JUMLAH_AVATAR }, (_, i) => i).sort((a, b) => Number(!!pemakai(a)) - Number(!!pemakai(b)))
  return (
    <div className="gv">
      {urut.map((i) => {
        const p = pemakai(i)
        return (
          <button key={i} disabled={!!p || kunci} aria-pressed={dipilih === i} aria-label={`Gaya ${i + 1}${p ? ', dipakai ' + p : ''}`} onClick={() => pilih(i)}>
            <Avatar a={i} />
            <span>{p ?? (dipilih === i ? tanda : 'Pilih')}</span>
          </button>
        )
      })}
    </div>
  )
}
