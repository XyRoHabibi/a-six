/* Notifikasi: izin browser atau HP, lembar pengaturannya, dan ajakan di Beranda. */
import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { JENIS_NOTIF, NAMA_NOTIF, type JenisNotif } from '../../bersama/aturan.ts'
import { kueri, qNotif, qSaya } from '../data.ts'
import { api, minta } from '../klien.ts'
import { Ikon, Lembar, Sakelar, Salah } from './dasar.tsx'
import { APK, apkNotif, bukaSetelan, cekIzin, daftarHp, dengarHp, lepasHp, mintaIzin, useIzinHp, type IzinHp } from './hp.ts'
import { pesan } from './pesan.ts'

/* pemilik notifikasi di perangkat ini, supaya orang lain yang masuk di sini tidak ikut dinyalakan */
const KUNCI = 'a6-notif'
const NANTI = 'a6-notif-nanti'
const simpan = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* mode pribadi */ } }
const baca = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }

const bisa = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const terpasang = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

type Keadaan = 'nyala' | 'mati' | 'ditolak' | 'pasang' | 'takbisa'
/** Server sudah punya kunci pengirim untuk perangkat ini. */
const tersedia = (d?: { kunci: string | null; apk: boolean }) => !!d && (APK ? d.apk : !!d.kunci)
function keadaan(diSini: boolean, izinHp: IzinHp | null): Keadaan {
  if (apkNotif) return izinHp === 'blokir' ? 'ditolak' : diSini && izinHp !== 'belum' ? 'nyala' : 'mati'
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
async function daftarkanHp(id: string) {
  const fid = await daftarHp()
  await minta(api.notifikasi.hp.$put({ json: { fid } }))
  simpan(KUNCI, id)
}
/** Menghasilkan apakah notifikasinya jadi menyala. */
async function nyalakan(kunci: string | null, id: string): Promise<boolean> {
  if (apkNotif) {
    if ((await mintaIzin()) !== 'ya') return false
    await daftarkanHp(id)
    return true
  }
  /* izin harus diminta langsung setelah diketuk, sebelum menunggu yang lain */
  if ((await Notification.requestPermission()) !== 'granted') return false
  await daftarkan(kunci!, id)
  return true
}
/** Memutus notifikasi di perangkat ini. Di server, ikut terhapus bersama sesinya. */
export async function putuskanNotif() {
  simpan(KUNCI, null)
  if (apkNotif) return lepasHp()
  if (!bisa()) return
  const l = await navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).catch(() => null)
  await l?.unsubscribe().catch(() => {})
}
/** Setelah masuk lagi atau ganti kata sandi, sesinya baru; perangkat yang tadinya menyala disambungkan lagi. */
export async function sambungNotif(id: string) {
  if (baca(KUNCI) !== id || (!apkNotif && (!bisa() || Notification.permission !== 'granted'))) return
  try {
    if (apkNotif) {
      if ((await cekIzin()) !== 'ya') return
      await daftarkanHp(id)
      return void (await kueri.invalidateQueries({ queryKey: qNotif.queryKey }))
    }
    const { kunci } = await kueri.fetchQuery(qNotif)
    if (!kunci) return
    await daftarkan(kunci, id)
    await kueri.invalidateQueries({ queryKey: qNotif.queryKey })
  } catch { /* dicoba lagi saat aplikasi dibuka berikutnya */ }
}
/** Pesan dari notifikasi yang masuk atau diketuk saat aplikasinya terbuka. */
export function dengarNotif(buka: (ke: string) => void) {
  const terima = (data: { a6?: string; ke?: string } | null) => {
    if (data?.a6) void kueri.invalidateQueries()
    if (data?.a6 === 'buka' && data.ke) buka(data.ke)
  }
  dengarHp(terima)
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e: MessageEvent<{ a6?: string; ke?: string } | null>) => terima(e.data))
}

const STATUS: Record<Keadaan, string> = { nyala: 'Menyala di perangkat ini', mati: 'Belum menyala di perangkat ini', ditolak: APK ? 'Dimatikan di setelan HP' : 'Diblokir di browser ini', pasang: 'Pasang aplikasinya dulu', takbisa: APK ? 'Perlu versi aplikasi terbaru' : 'Browser ini belum mendukung' }

export function BarisNotif() {
  const { data } = useQuery(qNotif)
  const [buka, setBuka] = useState(false)
  const izinHp = useIzinHp()
  if (!data || !tersedia(data)) return null
  return (
    <>
      <button className="rw" onClick={() => setBuka(true)}>
        <span className="f1"><h3>Notifikasi</h3><span className="m s">{STATUS[keadaan(data.diSini, izinHp)]}</span></span><Ikon n="kanan" />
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
  const izinHp = useIzinHp()
  const k = data && tersedia(data) ? keadaan(data.diSini, izinHp) : null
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
  const izinHp = useIzinHp()
  useEffect(() => {
    const f = () => cek((n) => n + 1)
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  const segar = () => kueri.invalidateQueries({ queryKey: qNotif.queryKey })
  const m = useMutation({
    mutationFn: async (apa: 'nyala' | 'mati' | 'coba') => {
      if (apa === 'nyala') return nyalakan(data!.kunci, saya!.id)
      if (apa === 'mati') {
        await minta(api.notifikasi.perangkat.$delete())
        await putuskanNotif()
      } else await minta(api.notifikasi.coba.$post())
    },
    onSuccess: async (jadi, apa) => {
      await segar()
      if (apa === 'mati') pesan('Notifikasi dimatikan')
      if (apa === 'coba') pesan('Contoh dikirim')
      if (jadi) pesan('Notifikasi menyala')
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
  const k = keadaan(data.diSini, izinHp)
  return (
    <Lembar judul="Notifikasi" tutup={tutup}>
      {k === 'mati' && (
        <>
          <p className="ntp">Info kelas, tugas baru, dan pengingat untuk besok masuk ke perangkat ini walaupun aplikasinya sedang ditutup.</p>
          <button className="kirim" disabled={m.isPending} onClick={() => m.mutate('nyala')}>{m.isPending ? 'Menyalakan...' : 'Nyalakan notifikasi'}</button>
          <p className="m s ktu">Kalau {APK ? 'HP' : 'browser'}-nya bertanya, pilih Izinkan.</p>
        </>
      )}
      {k === 'pasang' && (
        <>
          <p className="ntp">Di iPhone, notifikasi hanya bisa menyala kalau aplikasinya dipasang di layar utama.</p>
          <ol className="ntl"><li>Buka halaman ini di Safari, lalu ketuk tombol Bagikan.</li><li>Pilih Tambah ke Layar Utama.</li><li>Buka A-SIX dari layar utama, masuk, lalu nyalakan notifikasinya dari Profil.</li></ol>
        </>
      )}
      {k === 'ditolak' && APK && (
        <>
          <p className="ntp">Notifikasi A-SIX sedang dimatikan di setelan HP. Buka setelannya, izinkan notifikasinya, lalu kembali ke sini.</p>
          <button className="kirim" onClick={bukaSetelan}>Buka setelan HP</button>
        </>
      )}
      {k === 'ditolak' && !APK && <p className="ntp">Notifikasi untuk aplikasi ini diblokir. Ketuk ikon di sebelah kiri alamat web, buka izin situs, ubah Notifikasi menjadi Izinkan, lalu muat ulang halamannya. Kalau aplikasinya sudah dipasang, buka info aplikasi A-SIX di setelan HP.</p>}
      {k === 'takbisa' && <p className="ntp">{APK ? 'Aplikasi yang terpasang di HP ini versi lama. Pasang file A-SIX.apk yang terbaru supaya bisa menerima notifikasi.' : 'Browser ini tidak bisa menerima notifikasi. Buka aplikasinya di Chrome, bukan dari dalam WhatsApp atau Instagram.'}</p>}
      {k === 'nyala' && (
        <>
          <div className="vsw">
            {JENIS_NOTIF.map((j) => (
              <Sakelar key={j} nyala={!data.mati.includes(j)} ubah={(v) => pilih.mutate(v ? data.mati.filter((x) => x !== j) : [...data.mati, j])}>{NAMA_NOTIF[j][0]}<small className="m">{NAMA_NOTIF[j][1]}</small></Sakelar>
            ))}
          </div>
          {APK && <p className="m s ktu">Kalau notifikasinya sering terlambat, matikan penghemat baterai untuk A-SIX di setelan HP.</p>}
          <button className="lu lw0" disabled={m.isPending} onClick={() => m.mutate('coba')}>Kirim contoh ke perangkat ini</button>
          <button className="hps ubh" disabled={m.isPending} onClick={() => m.mutate('mati')}>Matikan di perangkat ini</button>
        </>
      )}
      <Salah e={(m.error ?? pilih.error)?.message} />
    </Lembar>
  )
}
