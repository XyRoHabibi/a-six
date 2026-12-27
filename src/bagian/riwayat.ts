/*
 * Riwayat halaman dijaga pendek seperti di aplikasi HP: Beranda, lalu satu menu, lalu rinciannya.
 * Jadi tombol kembali dari menu mana pun langsung ke Beranda, dan sekali lagi keluar dari aplikasi.
 */
import type { AnyRouter, RouterHistory as Riwayat } from '@tanstack/react-router'

const KUNCI = 'a6-riwayat'
/* halaman di tiap urutan riwayat; tetap ada saat dimuat ulang */
let jejak: string[] = []
/* alamat halaman yang sedang memakai penjaga lembar, lihat jagaLembar */
let dijaga: string | null = null
const urutan = (r: Riwayat): number => (r.location.state as { __TSR_index?: number }).__TSR_index ?? 0

export function catatRiwayat(r: Riwayat) {
  try { jejak = JSON.parse(sessionStorage.getItem(KUNCI) ?? '[]') as string[] } catch { /* mulai kosong */ }
  const catat = (baru: boolean) => {
    const n = urutan(r)
    if (baru) jejak.length = Math.min(jejak.length, n + 1)
    jejak[n] = r.location.pathname
    try { sessionStorage.setItem(KUNCI, JSON.stringify(jejak)) } catch { /* penyimpanannya diblokir */ }
  }
  catat(false)
  r.subscribe(({ action }) => {
    catat(action.type === 'PUSH')
    /* bekas penjaga lembar yang ditinggal pindah halaman: dilewati supaya tidak perlu kembali dua kali */
    if (action.type === 'BACK' && dijaga === null && urutan(r) === 1 && jejak[0] === jejak[1]) r.go(-1, { ignoreBlocker: true })
  })
}

/** Pindah ke salah satu menu bawah. `awal` adalah menu pertamanya. */
export function keMenu(router: AnyRouter, awal: string, ke: string) {
  const r: Riwayat = router.history
  if (r.location.pathname === ke) return
  const kini = urutan(r)
  const rumah = jejak.indexOf(awal)
  const ada = rumah >= 0 && rumah <= kini
  if (ada && rumah === kini) return void router.navigate({ to: ke, ignoreBlocker: true })
  /* urutan yang akan ditempati menunya */
  const tempat = !ada ? 0 : ke === awal ? rumah : rumah + 1
  const isi = () => { if (r.location.pathname !== ke) void router.navigate({ to: ke, replace: true, ignoreBlocker: true }) }
  if (tempat === kini) return isi()
  const lepas = r.subscribe(() => { lepas(); isi() })
  r.go(tempat - kini, { ignoreBlocker: true })
}

/*
 * Di halaman paling awal tidak ada yang bisa "dikembalikan", jadi tombol kembali akan menutup aplikasi
 * walaupun ada lembar terbuka. Selama lembarnya terbuka, satu urutan tambahan dipasang sebagai penjaga.
 */
export function jagaLembar(r: Riwayat) {
  if (dijaga !== null || urutan(r) !== 0) return
  dijaga = r.location.href
  r.push(dijaga, undefined, { ignoreBlocker: true })
}
/** Tombol kembali memakai penjaganya; true kalau memang ada. */
export function pakaiPenjaga(): boolean {
  const ada = dijaga !== null
  dijaga = null
  return ada
}
/** Lembar terakhir ditutup lewat tombolnya sendiri: penjaganya dibuang, kecuali sudah pindah halaman. */
export function lepasPenjaga(r: Riwayat) {
  const di = dijaga
  dijaga = null
  if (di !== null && r.location.href === di && urutan(r) === 1) r.go(-1, { ignoreBlocker: true })
}
