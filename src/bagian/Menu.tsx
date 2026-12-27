/* Menu bawah. Gelembungnya bisa diketuk atau ditahan lalu digeser; menu yang dibuka adalah tempat jarinya dilepas. */
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useRouter } from '@tanstack/react-router'
import { Ikon, Lambang } from './dasar.tsx'
import { keMenu } from './riwayat.ts'

type Isi = { ke: string; ikon: Parameters<typeof Ikon>[0]['n']; nama: string }
/** Jarak geser (px) sebelum sentuhan dianggap menggeser, bukan mengetuk. */
const MULAI = 7

export function Menu({ menu, pathname, angka, kelas, merek }: { menu: readonly Isi[]; pathname: string; angka: Partial<Record<string, [number, string]>>; kelas?: string; merek: boolean }) {
  const router = useRouter()
  const nav = useRef<HTMLElement>(null)
  const jari = useRef<{ id: number; dari: number; x: number; tuju: number; bingkai: number } | null>(null)
  /* ketukan yang muncul di akhir geseran tidak boleh membuka menu lain */
  const habisGeser = useRef(false)
  const [geser, setGeser] = useState<number | null>(null)
  /* langsung pindah ke pilihannya, tidak menunggu halamannya selesai dimuat */
  const [tuju, setTuju] = useState<string | null>(null)
  useEffect(() => setTuju(null), [pathname])
  useEffect(() => () => cancelAnimationFrame(jari.current?.bingkai ?? 0), [])

  const kini = menu.findIndex((m) => m.ke === (tuju ?? pathname))
  const pilih = geser ?? kini
  const buka = (ke: string) => {
    if (ke !== pathname) setTuju(ke)
    keMenu(router, menu[0]!.ke, ke)
  }

  /** Letak jari dalam satuan menu: 0 = tengah menu pertama. */
  const letak = (x: number) => {
    const k = nav.current!.getBoundingClientRect()
    return Math.min(menu.length - 1, Math.max(0, ((x - k.left - 6) / (k.width - 12)) * menu.length - 0.5))
  }
  const gambar = () => {
    const j = jari.current
    if (!j) return
    const sisa = j.tuju - j.x
    j.x += sisa * 0.34
    /* makin cepat digeser, makin memanjang */
    nav.current!.style.setProperty('--x', String(j.x))
    nav.current!.style.setProperty('--ulur', String(Math.min(0.26, Math.abs(sisa) * 0.4)))
    j.bingkai = requestAnimationFrame(gambar)
  }
  const tekan = (e: PointerEvent) => {
    habisGeser.current = false
    /* di laptop, menu samping pengelola tidak digeser */
    if (jari.current || e.button !== 0 || kini < 0 || getComputedStyle(nav.current!).display !== 'grid') return
    jari.current = { id: e.pointerId, dari: e.clientX, x: kini, tuju: kini, bingkai: 0 }
  }
  const gerak = (e: PointerEvent) => {
    const j = jari.current
    if (j?.id !== e.pointerId) return
    if (!j.bingkai) {
      if (Math.abs(e.clientX - j.dari) < MULAI) return
      nav.current!.setPointerCapture(e.pointerId)
      j.bingkai = requestAnimationFrame(gambar)
    }
    j.tuju = letak(e.clientX)
    const n = Math.round(j.tuju)
    if (n !== geser) {
      if (geser !== null) navigator.vibrate?.(6)
      setGeser(n)
    }
  }
  const lepas = (e: PointerEvent, jadi: boolean) => {
    const j = jari.current
    if (j?.id !== e.pointerId) return
    jari.current = null
    if (!j.bingkai) return
    cancelAnimationFrame(j.bingkai)
    habisGeser.current = true
    setTimeout(() => { habisGeser.current = false }, 60)
    nav.current!.style.removeProperty('--x')
    nav.current!.style.removeProperty('--ulur')
    setGeser(null)
    const m = menu[Math.round(j.tuju)]!
    if (jadi && m.ke !== pathname) buka(m.ke)
  }

  return (
    <nav
      id="nav" ref={nav} className={[kelas, geser !== null && 'tarik'].filter(Boolean).join(' ') || undefined} aria-label="Menu utama"
      style={{ '--jumlah': menu.length, '--n': pilih } as React.CSSProperties}
      onPointerDown={tekan} onPointerMove={gerak} onPointerUp={(e) => lepas(e, true)} onPointerCancel={(e) => lepas(e, false)}
      onPointerLeave={(e) => { if (!jari.current?.bingkai && jari.current?.id === e.pointerId) jari.current = null }}
      onClickCapture={(e) => { if (habisGeser.current) { habisGeser.current = false; e.stopPropagation() } }}
    >
      {merek && <p className="mrk"><Lambang />A-SIX</p>}
      {pilih >= 0 && <i className="glb" aria-hidden="true" />}
      {menu.map((m, i) => {
        const n = angka[m.ke]
        return (
          <button key={m.ke} onClick={() => buka(m.ke)} aria-current={m.ke === pathname ? 'page' : undefined} data-pilih={i === pilih || undefined} aria-label={n?.[0] ? `${m.nama}, ${n.join(' ')}` : undefined}>
            <Ikon n={m.ikon} />
            {m.nama}
            {!!n?.[0] && <u>{n[0] > 9 ? '9+' : n[0]}</u>}
          </button>
        )
      })}
    </nav>
  )
}
