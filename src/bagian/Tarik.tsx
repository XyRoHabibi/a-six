/* Tarik ke bawah dari atas halaman untuk memuat ulang isinya. */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { kueri } from '../data.ts'
import { pesan } from './pesan.ts'

/** Turunnya lingkaran (px) saat dilepas supaya jadi memuat ulang. */
const CUKUP = 62
const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Kalau versi baru aplikasinya sudah ada, dipasang sekalian. Menghasilkan true kalau halamannya perlu dibuka ulang. */
async function versiBaru(): Promise<boolean> {
  const r = await navigator.serviceWorker?.getRegistration()
  if (!r?.active) return false
  await r.update()
  const sw = r.installing ?? r.waiting
  if (!sw) return false
  return new Promise((jadi) => {
    const cek = () => { if (sw.state === 'activated') jadi(true); else if (sw.state === 'redundant') jadi(false) }
    sw.addEventListener('statechange', cek)
    cek()
  })
}
async function muatUlang() {
  const [isi, baru] = await Promise.allSettled([
    kueri.invalidateQueries(undefined, { throwOnError: true }),
    Promise.race([versiBaru(), jeda(10_000).then(() => false)]),
    jeda(600),
  ])
  if (baru.status === 'fulfilled' && baru.value) return location.reload()
  if (isi.status === 'rejected') pesan('Gagal memuat ulang. Periksa internetmu.')
}

export function Tarik({ view, halaman }: { view: RefObject<HTMLElement | null>; halaman: string }) {
  const bulat = useRef<HTMLDivElement>(null)
  const sibuk = useRef(false)
  const [muat, setMuat] = useState(false)
  useEffect(() => {
    const v = view.current!
    const b = bulat.current!
    let awal: { x: number; y: number } | null = null
    let turun = 0
    const letak = (n: number, halus: boolean) => {
      turun = n
      b.classList.toggle('lepas', halus)
      b.style.setProperty('--turun', `${n}px`)
      b.style.setProperty('--isi', String(Math.min(1, n / CUKUP)))
    }
    const mulai = (e: TouchEvent) => {
      awal = null
      if (sibuk.current || e.touches.length !== 1 || v.scrollTop > 0) return
      /* bagian di dalam halaman yang bergulir sendiri */
      for (let el = e.target as Element | null; el && el !== v; el = el.parentElement) if (el.scrollTop > 0) return
      awal = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY }
    }
    const gerak = (e: TouchEvent) => {
      if (!awal) return
      const dx = e.touches[0]!.clientX - awal.x
      const dy = e.touches[0]!.clientY - awal.y
      if (!turun) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        /* menggulir ke bawah atau menggeser ke samping, bukan menarik */
        if (dy < Math.abs(dx) * 1.2 || v.scrollTop > 0 || !e.cancelable) { awal = null; return }
      }
      e.preventDefault()
      const lama = turun
      /* makin jauh ditarik, makin berat */
      letak(Math.max(0.1, 104 * (1 - Math.exp(-Math.max(0, dy - 8) / 120))), false)
      if (lama < CUKUP && turun >= CUKUP) navigator.vibrate?.(8)
    }
    const lepas = (e: TouchEvent) => {
      if (!awal) return
      awal = null
      if (e.type === 'touchcancel' || turun < CUKUP) return letak(0, true)
      letak(CUKUP, true)
      sibuk.current = true
      setMuat(true)
      void muatUlang().finally(() => {
        sibuk.current = false
        setMuat(false)
        bulat.current?.classList.add('lepas')
        bulat.current?.style.setProperty('--turun', '0px')
      })
    }
    v.addEventListener('touchstart', mulai, { passive: true })
    v.addEventListener('touchmove', gerak, { passive: false })
    v.addEventListener('touchend', lepas)
    v.addEventListener('touchcancel', lepas)
    return () => {
      if (!sibuk.current) letak(0, true)
      v.removeEventListener('touchstart', mulai)
      v.removeEventListener('touchmove', gerak)
      v.removeEventListener('touchend', lepas)
      v.removeEventListener('touchcancel', lepas)
    }
  }, [view, halaman])
  return (
    <div id="tarik" ref={bulat} data-muat={muat || undefined} role="status">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" pathLength={1} /></svg>
      {muat && <span>Memuat ulang</span>}
    </div>
  )
}
