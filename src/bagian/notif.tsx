/* Notifikasi: izin browser, lembar pengaturannya, dan ajakan di Beranda. */
import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { JENIS_NOTIF, NAMA_NOTIF, type JenisNotif } from '../../bersama/aturan.ts'
import { kueri, qNotif, qSaya } from '../data.ts'
import { api, minta } from '../klien.ts'
import { Ikon, Lembar, Sakelar, Salah } from './dasar.tsx'
import { pesan } from './pesan.ts'

/* pemilik notifikasi di perangkat ini, supaya orang lain yang masuk di sini tidak ikut dinyalakan */
const KUNCI = 'a6-notif'
const NANTI = 'a6-notif-nanti'
const simpan = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* mode pribadi */ } }
const baca = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }

const bisa = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
/* aplikasi Android (folder apk/) belum bisa menerima notifikasi */
const APK = navigator.userAgent.includes('AsixAPK')
const terpasang = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

type Keadaan = 'nyala' | 'mati' | 'ditolak' | 'pasang' | 'takbisa'
function keadaan(diSini: boolean): Keadaan {
  if (!bisa()) return iphone() && !terpasang() ? 'pasang' : 'takbisa'
  if (Notification.permission === 'denied') return 'ditolak'
  return diSini && Notification.permission === 'granted' ? 'nyala' : 'mati'
}

async function pekerja(): Promise<ServiceWorkerRegistration> {
  /* di versi jadi, pekerjanya sudah didaftarkan bersama simpanan aplikasinya */
  if (import.meta.env.DEV) await navigator.serviceWorker.register('/notif-sw.js')
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, tolak) => setTimeout(() => tolak(new Error('Aplikasinya belum siap. Muat ulang, lalu coba lagi.')), 10_000)),
  ])
}
const bita = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
async function daftarkan(kunci: string, id: string) {
  const { pushManager } = await pekerja()
  const kunciBita = bita(kunci)
  let l = await pushManager.getSubscription()
  const lama = l?.options.applicationServerKey
  if (l && lama && new Uint8Array(lama).join() !== kunciBita.join()) {
    await l.unsubscribe()
    l = null
  }
  l ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunciBita }).catch(() => {
    throw new Error('Browser ini gagal menyalakan notifikasi. Coba pakai Chrome.')
  })
  const { endpoint, keys } = l.toJSON()
  await minta(api.notifikasi.perangkat.$put({ json: { endpoint: endpoint!, keys: { p256dh: keys!.p256dh!, auth: keys!.auth! } } }))
  simpan(KUNCI, id)
}
async function nyalakan(kunci: string, id: string) {
  /* izin harus diminta langsung setelah diketuk, sebelum menunggu yang lain */
  if ((await Notification.requestPermission()) !== 'granted') return
  await daftarkan(kunci, id)
}
/** Memutus notifikasi di browser ini. Di server, ikut terhapus bersama sesinya. */
export async function putuskanNotif() {
  simpan(KUNCI, null)
  if (!bisa()) return
  const l = await navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).catch(() => null)
  await l?.unsubscribe().catch(() => {})
}
/** Setelah masuk lagi atau ganti kata sandi, sesinya baru; perangkat yang tadinya menyala disambungkan lagi. */
export async function sambungNotif(id: string) {
  if (!bisa() || Notification.permission !== 'granted' || baca(KUNCI) !== id) return
  try {
    const { kunci } = await kueri.fetchQuery(qNotif)
    if (!kunci) return
    await daftarkan(kunci, id)
    await kueri.invalidateQueries({ queryKey: qNotif.queryKey })
  } catch { /* dicoba lagi saat aplikasi dibuka berikutnya */ }
}
/** Pesan dari notifikasi yang masuk atau diketuk saat aplikasinya terbuka. */
export function dengarNotif(buka: (ke: string) => void) {
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker.addEventListener('message', ({ data }: MessageEvent<{ a6?: string; ke?: string } | null>) => {
    if (data?.a6) void kueri.invalidateQueries()
    if (data?.a6 === 'buka' && data.ke) buka(data.ke)
  })
}

const STATUS: Record<Keadaan, string> = { nyala: 'Menyala di perangkat ini', mati: 'Belum menyala di perangkat ini', ditolak: 'Diblokir di browser ini', pasang: 'Pasang aplikasinya dulu', takbisa: APK ? 'Belum ada di aplikasi ini' : 'Browser ini belum mendukung' }

export function BarisNotif() {
  const { data } = useQuery(qNotif)
  const [buka, setBuka] = useState(false)
  if (!data?.kunci) return null
  return (
    <>
      <button className="rw" onClick={() => setBuka(true)}>
        <span className="f1"><h3>Notifikasi</h3><span className="m s">{STATUS[keadaan(data.diSini)]}</span></span><Ikon n="kanan" />
      </button>
      {buka && <LembarNotif tutup={() => setBuka(false)} />}
    </>
  )
}

/** Ajakan di Beranda, sampai dinyalakan atau ditutup orangnya. */
export function AjakNotif() {
  const { data } = useQuery(qNotif)
  const [buka, setBuka] = useState(false)
  const [nanti, setNanti] = useState(() => baca(NANTI) !== null)
  const k = data?.kunci ? keadaan(data.diSini) : null
  return (
    <>
      {!nanti && (k === 'mati' || k === 'pasang') && (
        <div className="rw ajn">
          <button className="f1" onClick={() => setBuka(true)}>
            <span className="ajb"><Ikon n="bel" /></span>
            <span><h3>Nyalakan notifikasi</h3><span className="m s">Info, tugas, dan kuliah besok langsung masuk ke sini</span></span>
          </button>
          <button className="ajx" aria-label="Nanti saja" onClick={() => { simpan(NANTI, '1'); setNanti(true); pesan('Bisa dinyalakan kapan saja dari halaman Profil') }}><Ikon n="hapus" /></button>
        </div>
      )}
      {buka && <LembarNotif tutup={() => setBuka(false)} />}
    </>
  )
}

export function LembarNotif({ tutup }: { tutup: () => void }) {
  const { data } = useQuery(qNotif)
  const { data: saya } = useQuery(qSaya)
  /* izin bisa berubah dari setelan browser selagi lembarnya terbuka */
  const [, cek] = useState(0)
  useEffect(() => {
    const f = () => cek((n) => n + 1)
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  const segar = () => kueri.invalidateQueries({ queryKey: qNotif.queryKey })
  const m = useMutation({
    mutationFn: async (apa: 'nyala' | 'mati' | 'coba') => {
      if (apa === 'nyala') await nyalakan(data!.kunci!, saya!.id)
      else if (apa === 'mati') {
        await minta(api.notifikasi.perangkat.$delete())
        await putuskanNotif()
      } else await minta(api.notifikasi.coba.$post())
    },
    onSuccess: async (_, apa) => {
      await segar()
      if (apa === 'mati') pesan('Notifikasi dimatikan')
      if (apa === 'coba') pesan('Contoh dikirim')
      if (apa === 'nyala' && Notification.permission === 'granted') pesan('Notifikasi menyala')
    },
  })
  const pilih = useMutation({
    mutationFn: (mati: JenisNotif[]) => minta(api.notifikasi.$put({ json: { mati } })),
    onMutate: async (mati) => {
      await kueri.cancelQueries({ queryKey: qNotif.queryKey })
      kueri.setQueryData(qNotif.queryKey, (l) => l && { ...l, mati })
    },
    onError: segar,
  })
  if (!data) return null
  const k = keadaan(data.diSini)
  return (
    <Lembar judul="Notifikasi" tutup={tutup}>
      {k === 'mati' && (
        <>
          <p className="ntp">Info kelas, tugas baru, dan pengingat untuk besok masuk ke perangkat ini walaupun aplikasinya sedang ditutup.</p>
          <button className="kirim" disabled={m.isPending} onClick={() => m.mutate('nyala')}>{m.isPending ? 'Menyalakan...' : 'Nyalakan notifikasi'}</button>
          <p className="m s ktu">Kalau browsernya bertanya, pilih Izinkan.</p>
        </>
      )}
      {k === 'pasang' && (
        <>
          <p className="ntp">Di iPhone, notifikasi hanya bisa menyala kalau aplikasinya dipasang di layar utama.</p>
          <ol className="ntl"><li>Buka halaman ini di Safari, lalu ketuk tombol Bagikan.</li><li>Pilih Tambah ke Layar Utama.</li><li>Buka A-SIX dari layar utama, masuk, lalu nyalakan notifikasinya dari Profil.</li></ol>
        </>
      )}
      {k === 'ditolak' && <p className="ntp">Notifikasi untuk aplikasi ini diblokir. Ketuk ikon di sebelah kiri alamat web, buka izin situs, ubah Notifikasi menjadi Izinkan, lalu muat ulang halamannya. Kalau aplikasinya sudah dipasang, buka info aplikasi A-SIX di setelan HP.</p>}
      {k === 'takbisa' && <p className="ntp">{APK ? 'Notifikasi untuk aplikasi Android ini menyusul. Sementara ini, buka alamat webnya di Chrome dan nyalakan notifikasinya di sana.' : 'Browser ini tidak bisa menerima notifikasi. Buka aplikasinya di Chrome, bukan dari dalam WhatsApp atau Instagram.'}</p>}
      {k === 'nyala' && (
        <>
          <div className="vsw">
            {JENIS_NOTIF.map((j) => (
              <Sakelar key={j} nyala={!data.mati.includes(j)} ubah={(v) => pilih.mutate(v ? data.mati.filter((x) => x !== j) : [...data.mati, j])}>{NAMA_NOTIF[j][0]}<small className="m">{NAMA_NOTIF[j][1]}</small></Sakelar>
            ))}
          </div>
          <button className="lu lw0" disabled={m.isPending} onClick={() => m.mutate('coba')}>Kirim contoh ke perangkat ini</button>
          <button className="hps ubh" disabled={m.isPending} onClick={() => m.mutate('mati')}>Matikan di perangkat ini</button>
        </>
      )}
      <Salah e={(m.error ?? pilih.error)?.message} />
    </Lembar>
  )
}
