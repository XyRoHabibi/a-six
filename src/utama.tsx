import { StrictMode, useEffect, useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { createRootRoute, createRoute, createRouter, Link, Outlet, redirect, RouterProvider, useLocation, useRouter } from '@tanstack/react-router'
import { Menu } from './bagian/Menu.tsx'
import { catatRiwayat, keMenu } from './bagian/riwayat.ts'
import { Tarik } from './bagian/Tarik.tsx'
import { usePesan } from './bagian/pesan.ts'
import { AjakPerbarui } from './bagian/versi.tsx'
import { adaMatkul, pengurus, type Matkul as KodeMatkul } from '../bersama/aturan.ts'
import { dengarNotif, sambungNotif } from './bagian/notif.tsx'
import { hapusObrolan } from './bagian/obrolan.ts'
import { kosongkanDraf } from './bagian/draf.ts'
import { useKini } from './bagian/kuliah.tsx'
import { jumlahVideo } from './bagian/lab.tsx'
import { pilahTugas } from './bagian/tugas.tsx'
import { kueri, padaKeluar, qAbsen, qAkun, qAnggota, qCatatan, qInfo, qJadwal, qKelompok, qLab, qMateri, qSandiKelas, qSaya, qTugas, qVoting, type Saya } from './data.ts'
import { Galat } from './klien.ts'
import { Absen } from './halaman/Absen.tsx'
import { Akun } from './halaman/Akun.tsx'
import { Beranda } from './halaman/Beranda.tsx'
import { InfoKelas } from './halaman/Info.tsx'
import { Jadwal } from './halaman/Jadwal.tsx'
import { JadwalTetap } from './halaman/JadwalTetap.tsx'
import { Asix } from './halaman/Asix.tsx'
import { Galeri } from './halaman/Galeri.tsx'
import { BagiKelompok, Kelompok, SemuaKelompok } from './halaman/Kelompok.tsx'
import { Lab } from './halaman/Lab.tsx'
import { Masuk, SandiPertama } from './halaman/Masuk.tsx'
import { Materi } from './halaman/Materi.tsx'
import { Matkul } from './halaman/Matkul.tsx'
import { PilihAvatar } from './halaman/PilihAvatar.tsx'
import { Panel } from './halaman/Panel.tsx'
import { Profil, Setelan } from './halaman/Profil.tsx'
import { Orang, Teman } from './halaman/Teman.tsx'
import { Tugas } from './halaman/Tugas.tsx'
import { Ultah } from './halaman/Ultah.tsx'
import { Voting } from './halaman/Voting.tsx'

/* menu bawah */
const MENU = [
  { ke: '/', ikon: 'beranda', nama: 'Beranda' },
  { ke: '/jadwal', ikon: 'jadwal', nama: 'Jadwal' },
  { ke: '/lab', ikon: 'lab', nama: 'Lab' },
  { ke: '/tugas', ikon: 'tugas', nama: 'Tugas' },
  { ke: '/profil', ikon: 'profil', nama: 'Profil' },
] as const
/* akun pengelola (tanpa NIM) bukan anggota kelas, jadi menunya sendiri */
const MENU_KELOLA = [
  { ke: '/panel', ikon: 'beranda', nama: 'Panel' },
  { ke: '/akun', ikon: 'orang', nama: 'Anggota' },
  { ke: '/jadwal-tetap', ikon: 'jadwal', nama: 'Jadwal' },
  { ke: '/setelan', ikon: 'setelan', nama: 'Setelan' },
] as const

/* nama gaya halaman rincian */
const RINCI: Record<string, string> = { teman: 'orang', kelompok: 'keldet' }
/* halaman masuk belum punya isi untuk dimuat ulang, dan obrolan punya gulirannya sendiri */
const TANPA_TARIK = ['/masuk', '/sandi-baru', '/pilih-avatar', '/asix']
const gulir = new Map<string, number>()

function Kerangka() {
  const { pathname } = useLocation()
  const router = useRouter()
  const isi = usePesan()
  /* hanya membaca yang sudah dimuat; pengambilannya diurus rute */
  const { data: saya } = useQuery({ ...qSaya, enabled: false })
  const siap = saya && !saya.sandiAwal ? saya.id : null
  useEffect(() => { if (siap) void sambungNotif(siap) }, [siap])
  const kelola = !!saya && !saya.nim
  const menu = kelola ? MENU_KELOLA : MENU
  const view = useRef<HTMLElement>(null)
  const mundur = useRef(false)
  useEffect(() => router.history.subscribe(({ action }) => void (mundur.current = action.type === 'BACK')), [router])
  /* halaman baru mulai dari atas; saat kembali, posisi gulirnya dipulihkan */
  useLayoutEffect(() => {
    const v = view.current!
    v.scrollTop = mundur.current ? (gulir.get(pathname) ?? 0) : 0
    mundur.current = false
    if (document.activeElement === document.body) v.focus({ preventScroll: true })
    const catat = () => gulir.set(pathname, v.scrollTop)
    v.addEventListener('scroll', catat, { passive: true })
    return () => v.removeEventListener('scroll', catat)
  }, [pathname])
  const nama = pathname === '/sandi-baru' ? 'masuk' : pathname.split('/')[1] || 'beranda'
  const adaMenu = menu.some((m) => m.ke === pathname)
  /* di laptop, menu samping pengelola tetap ada di halaman seperti Info dan Tugas */
  const samping = kelola && !saya.sandiAwal && pathname !== '/masuk'
  const kini = useKini()
  const { data: tugas } = useQuery({ ...qTugas, enabled: !!saya?.nim && adaMenu })
  const { data: lab } = useQuery({ ...qLab, enabled: !!saya?.nim && adaMenu })
  /* angka di menu bawah */
  const sisa: Partial<Record<string, [number, string]>> = saya?.nim ? { '/tugas': [tugas ? pilahTugas(tugas, kini).belum.length : 0, 'belum selesai'], '/lab': [lab ? jumlahVideo(lab) : 0, 'studi kasus perlu video'] } : {}
  return (
    <>
      <main id="view" tabIndex={-1} ref={view} key={pathname} className={`v-${pathname.split('/')[2] ? (RINCI[nama] ?? nama) : nama} masuk`}>
        <Outlet />
      </main>
      {(adaMenu || samping) && <Menu menu={menu} pathname={pathname} angka={sisa} kelas={samping ? (adaMenu ? 'kelola' : 'kelola sub') : undefined} merek={samping} />}
      {!TANPA_TARIK.includes(pathname) && <Tarik view={view} halaman={pathname} />}
      {siap && <AjakPerbarui />}
      <div id="toast" role="status">{isi && <p>{isi}</p>}</div>
    </>
  )
}

function Gangguan({ error }: { error: unknown }) {
  const router = useRouter()
  return (
    <div className="tunggu">
      <div>
        <p role="alert">{error instanceof Galat ? error.message : 'Halaman ini gagal dibuka.'}</p>
        <button className="bt" onClick={() => router.invalidate()}>Coba lagi</button>
      </div>
    </div>
  )
}

const akar = createRootRoute({
  component: Kerangka,
  notFoundComponent: () => (
    <div className="tunggu">
      <div><p>Halaman ini tidak ada.</p><Link to="/" className="bt" style={{ textDecoration: 'none' }}>Ke Beranda</Link></div>
    </div>
  ),
})
const masuk = createRoute({
  getParentRoute: () => akar,
  path: '/masuk',
  component: Masuk,
})
/* semua halaman di bawah ini butuh akun */
const dalam = createRoute({
  getParentRoute: () => akar,
  id: 'dalam',
  beforeLoad: async ({ location }) => {
    let saya: Saya
    try {
      saya = await kueri.ensureQueryData(qSaya)
    } catch (e) {
      if (e instanceof Galat && e.status === 401) throw redirect({ to: '/masuk', replace: true })
      throw e
    }
    /* yang baru pertama masuk membuat kata sandi, lalu memilih avatar (kecuali akun pengelola), baru bisa ke halaman lain */
    const wajib = saya.sandiAwal ? '/sandi-baru' : saya.nim && saya.avatar === null ? '/pilih-avatar' : null
    const diSini = location.pathname
    if (wajib ? diSini !== wajib : diSini === '/sandi-baru' || diSini === '/pilih-avatar') throw redirect({ to: wajib ?? '/', replace: true })
    if (!wajib && !saya.nim && ['/', '/profil', '/jadwal'].includes(diSini)) throw redirect({ to: '/panel', replace: true })
    return { saya }
  },
})
const hanyaAnggota = ({ context }: { context: { saya: Saya } }) => {
  if (!context.saya.nim) throw redirect({ to: '/panel', replace: true })
}
const hanyaSuper = ({ context }: { context: { saya: Saya } }) => {
  if (context.saya.peran !== 'super_admin') throw redirect({ to: '/' })
}
const muat = (...q: { queryKey: readonly unknown[] }[]) => () => Promise.all(q.map((x) => kueri.ensureQueryData(x as typeof qSaya)))
const halaman = [
  createRoute({ getParentRoute: () => dalam, path: '/sandi-baru', component: SandiPertama }),
  createRoute({ getParentRoute: () => dalam, path: '/pilih-avatar', loader: () => kueri.ensureQueryData(qAnggota), component: PilihAvatar }),
  createRoute({ getParentRoute: () => dalam, path: '/', loader: muat(qAnggota, qJadwal, qInfo, qTugas, qLab, qMateri, qVoting), component: Beranda }),
  createRoute({ getParentRoute: () => dalam, path: '/jadwal', loader: muat(qJadwal, qInfo), component: Jadwal }),
  createRoute({ getParentRoute: () => dalam, path: '/tugas', loader: muat(qTugas, qLab, qJadwal), component: Tugas }),
  createRoute({ getParentRoute: () => dalam, path: '/info', loader: muat(qInfo), component: InfoKelas }),
  createRoute({
    getParentRoute: () => dalam,
    path: '/matkul/$kode',
    beforeLoad: ({ params }) => { if (!adaMatkul(params.kode)) throw redirect({ to: '/jadwal', replace: true }) },
    loader: muat(qJadwal, qInfo, qTugas, qCatatan, qAbsen, qLab, qMateri),
    component: Matkul,
  }),
  createRoute({ getParentRoute: () => dalam, path: '/lab', loader: muat(qLab, qJadwal), component: Lab }),
  createRoute({ getParentRoute: () => dalam, path: '/absen', beforeLoad: hanyaAnggota, loader: muat(qAbsen, qJadwal), component: Absen }),
  createRoute({
    getParentRoute: () => dalam,
    path: '/materi',
    validateSearch: (s: Record<string, unknown>): { mk?: KodeMatkul } => (typeof s.mk === 'string' && adaMatkul(s.mk) ? { mk: s.mk } : {}),
    loader: muat(qMateri, qJadwal),
    component: Materi,
  }),
  createRoute({ getParentRoute: () => dalam, path: '/kelompok', loader: muat(qKelompok, qAnggota), component: Kelompok }),
  createRoute({ getParentRoute: () => dalam, path: '/kelompok/$id', loader: muat(qKelompok, qAnggota), component: SemuaKelompok }),
  createRoute({
    getParentRoute: () => dalam,
    path: '/bagi-kelompok',
    validateSearch: (s: Record<string, unknown>): { id?: string } => (typeof s.id === 'string' ? { id: s.id } : {}),
    beforeLoad: ({ context }) => { if (!pengurus(context.saya.peran)) throw redirect({ to: '/kelompok', replace: true }) },
    loader: muat(qKelompok, qAnggota, qJadwal),
    component: BagiKelompok,
  }),
  createRoute({ getParentRoute: () => dalam, path: '/jadwal-tetap', beforeLoad: hanyaSuper, loader: muat(qJadwal), component: JadwalTetap }),
  createRoute({ getParentRoute: () => dalam, path: '/voting', loader: muat(qVoting, qAnggota), component: Voting }),
  createRoute({ getParentRoute: () => dalam, path: '/ultah', loader: muat(qAnggota), component: Ultah }),
  createRoute({ getParentRoute: () => dalam, path: '/galeri', component: Galeri }),
  createRoute({ getParentRoute: () => dalam, path: '/asix', beforeLoad: hanyaAnggota, loader: muat(qAnggota, qJadwal, qInfo, qTugas, qLab, qAbsen, qMateri, qKelompok, qVoting), component: Asix }),
  createRoute({
    getParentRoute: () => dalam,
    path: '/profil',
    /* ?ubah langsung membuka isian profilnya */
    validateSearch: (s: Record<string, unknown>): { ubah?: true } => (s.ubah ? { ubah: true } : {}),
    loader: () => kueri.ensureQueryData(qAnggota),
    component: Profil,
  }),
  createRoute({ getParentRoute: () => dalam, path: '/teman', loader: () => kueri.ensureQueryData(qAnggota), component: Teman }),
  createRoute({ getParentRoute: () => dalam, path: '/teman/$id', loader: () => kueri.ensureQueryData(qAnggota), component: Orang }),
  createRoute({ getParentRoute: () => dalam, path: '/setelan', beforeLoad: ({ context }) => { if (context.saya.nim) throw redirect({ to: '/profil', replace: true }) }, component: Setelan }),
  createRoute({
    getParentRoute: () => dalam,
    path: '/panel',
    beforeLoad: hanyaSuper,
    loader: muat(qAkun, qSandiKelas, qJadwal, qInfo, qTugas, qLab, qMateri, qKelompok, qVoting),
    component: Panel,
  }),
  createRoute({
    getParentRoute: () => dalam,
    path: '/akun',
    validateSearch: (s: Record<string, unknown>): { saring?: 'belum' } => (s.saring === 'belum' ? { saring: 'belum' } : {}),
    beforeLoad: hanyaSuper,
    loader: () => kueri.ensureQueryData(qAkun),
    component: Akun,
  }),
] as const

const router = createRouter({ routeTree: akar.addChildren([masuk, dalam.addChildren(halaman)]), defaultErrorComponent: Gangguan })
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
catatRiwayat(router.history)
dengarNotif((ke) => {
  /* lembar yang terbuka menahan perpindahan halaman, jadi ditutup dulu */
  document.querySelectorAll<HTMLElement>('.tirai').forEach((t) => t.click())
  if (MENU.some((m) => m.ke === ke)) keMenu(router, MENU[0].ke, ke)
  else if (router.history.location.href !== ke) router.history.push(ke, undefined, { ignoreBlocker: true })
})
padaKeluar(() => {
  if (router.state.location.pathname === '/masuk') return
  kueri.clear()
  kosongkanDraf()
  hapusObrolan()
  void router.navigate({ to: '/masuk', replace: true })
})

createRoot(document.getElementById('akar')!).render(
  <StrictMode>
    <QueryClientProvider client={kueri}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
