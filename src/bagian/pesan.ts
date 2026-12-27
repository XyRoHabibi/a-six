import { useSyncExternalStore } from 'react'

let isi = ''
let jam: ReturnType<typeof setTimeout> | undefined
const pendengar = new Set<() => void>()
const ubah = (v: string) => {
  isi = v
  pendengar.forEach((f) => f())
}
/** Pesan singkat di bawah layar, hilang sendiri. */
export function pesan(v: string) {
  clearTimeout(jam)
  ubah(v)
  jam = setTimeout(() => ubah(''), 2800)
}
export const usePesan = () =>
  useSyncExternalStore(
    (f) => {
      pendengar.add(f)
      return () => pendengar.delete(f)
    },
    () => isi,
  )
export const hapusPesan = () => ubah('')
