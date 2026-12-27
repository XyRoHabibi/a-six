/* Percakapan dengan aplikasi Android (apk/, MainActivity.java). Di browser biasa semua ini diam. */
import { useSyncExternalStore } from 'react'

export type IzinHp = 'ya' | 'belum' | 'blokir'
type Balasan = { no?: number; izin?: IzinHp; fid?: string; galat?: string; a6?: string; ke?: string }
type Jembatan = { postMessage(s: string): void; addEventListener(j: 'message', f: (e: MessageEvent<string>) => void): void }

/* versi 1 belum mengenal notifikasi */
const versi = Number(/AsixAPK\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0)
export const APK = versi > 0
const hp = (globalThis as { AsixHP?: Jembatan }).AsixHP
export const apkNotif = versi >= 2 && !!hp

const menunggu = new Map<number, (b: Balasan) => void>()
const pendengar = new Set<() => void>()
let nomor = 0
let izin: IzinHp | null = null
let kabar: ((b: Balasan) => void) | null = null

function tanya(apa: 'cek' | 'minta' | 'nyala' | 'hapus' | 'setelan' | 'siap', batas = 20_000): Promise<Balasan> {
  return new Promise((beres, tolak) => {
    const no = ++nomor
    const habis = setTimeout(() => { menunggu.delete(no); tolak(new Error('HP-nya tidak menjawab. Periksa internetmu, lalu coba lagi.')) }, batas)
    menunggu.set(no, (b) => {
      clearTimeout(habis)
      menunggu.delete(no)
      if (b.galat) tolak(new Error(b.galat))
      else beres(b)
    })
    hp!.postMessage(JSON.stringify({ tanya: apa, no }))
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

/** Notifikasi yang masuk atau diketuk. Yang diketuk sebelum halamannya siap dikirim HP-nya sesudah ini dipanggil. */
export function dengarHp(f: (b: { a6?: string; ke?: string }) => void) {
  if (!apkNotif) return
  kabar = f
  void tanya('siap').catch(() => {})
}

if (apkNotif) {
  hp!.addEventListener('message', ({ data }) => {
    const b = JSON.parse(data) as Balasan
    if (b.no) menunggu.get(b.no)?.(b)
    else kabar?.(b)
  })
  const cek = () => void cekIzin().catch(() => {})
  cek()
  /* izinnya bisa diubah dari setelan HP selagi aplikasinya di latar */
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cek() })
}
