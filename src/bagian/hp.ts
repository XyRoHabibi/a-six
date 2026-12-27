/* Percakapan dengan aplikasi Android (apk/, MainActivity.java). Di browser biasa semua ini diam. */
import { useSyncExternalStore } from 'react'

export type IzinHp = 'ya' | 'belum' | 'blokir'
type Balasan = { no?: number; unduh?: number; izin?: IzinHp; fid?: string; galat?: string; a6?: string; ke?: string }
type Jembatan = { postMessage(s: string): void; addEventListener(j: 'message', f: (e: MessageEvent<string>) => void): void }

/* nomor APK yang terpasang. APK 1.1 sampai 1.4 semuanya menyebut dirinya 2; versi 1 belum mengenal notifikasi */
export const versi = Number(/AsixAPK\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0)
export const APK = versi > 0
const hp = (globalThis as { AsixHP?: Jembatan }).AsixHP
export const apkNotif = versi >= 2 && !!hp

const menunggu = new Map<number, (b: Balasan) => void>()
const pendengar = new Set<() => void>()
let nomor = 0
let izin: IzinHp | null = null
let kabar: ((b: Balasan) => void) | null = null
let maju: ((persen: number) => void) | null = null

function tanya(apa: 'cek' | 'minta' | 'nyala' | 'hapus' | 'setelan' | 'siap' | 'perbarui', batas = 20_000, lagi?: { kode: number }): Promise<Balasan> {
  return new Promise((beres, tolak) => {
    const no = ++nomor
    const habis = setTimeout(() => { menunggu.delete(no); tolak(new Error('HP-nya tidak menjawab. Periksa internetmu, lalu coba lagi.')) }, batas)
    menunggu.set(no, (b) => {
      clearTimeout(habis)
      menunggu.delete(no)
      if (b.galat) tolak(new Error(b.galat))
      else beres(b)
    })
    hp!.postMessage(JSON.stringify({ tanya: apa, no, ...lagi }))
  })
}
const ubahIzin = (b: Balasan) => {
  if (b.izin && b.izin !== izin) {
    izin = b.izin
    pendengar.forEach((f) => f())
  }
  return izin
}
export const cekIzin = () => tanya('cek').then(ubahIzin)
/* orangnya boleh lama menjawab */
export const mintaIzin = () => tanya('minta', 600_000).then(ubahIzin)
export const daftarHp = async () => (await tanya('nyala')).fid!
export const lepasHp = () => tanya('hapus').then(() => {}, () => {})
export const bukaSetelan = () => void tanya('setelan').catch(() => {})
export const useIzinHp = () => useSyncExternalStore((f) => { pendengar.add(f); return () => void pendengar.delete(f) }, () => izin)

/** APK 1.5 ke atas mengunduh dan memasang pembaruannya sendiri; yang lebih lama lewat browser. */
export const bisaPerbarui = versi >= 6 && !!hp
/** Selesai saat pemasang Android-nya dibuka. */
export function perbaruiHp(kode: number, f: (persen: number) => void) {
  maju = f
  return tanya('perbarui', 900_000, { kode }).finally(() => { maju = null })
}

/** Notifikasi yang masuk atau diketuk. Yang diketuk sebelum halamannya siap dikirim HP-nya sesudah ini dipanggil. */
export function dengarHp(f: (b: { a6?: string; ke?: string }) => void) {
  if (!apkNotif) return
  kabar = f
  void tanya('siap').catch(() => {})
}

if (apkNotif) {
  hp!.addEventListener('message', ({ data }) => {
    const b = JSON.parse(data) as Balasan
    if (b.unduh !== undefined) maju?.(b.unduh)
    else if (b.no) menunggu.get(b.no)?.(b)
    else kabar?.(b)
  })
  const cek = () => void cekIzin().catch(() => {})
  cek()
  /* izinnya bisa diubah dari setelan HP selagi aplikasinya di latar */
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cek() })
}
