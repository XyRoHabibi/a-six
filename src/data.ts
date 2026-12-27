import { QueryCache, QueryClient, queryOptions } from '@tanstack/react-query'
import type { InferResponseType } from 'hono/client'
import { api, Galat, minta } from './klien.ts'

export const qSaya = queryOptions({ queryKey: ['saya'], queryFn: () => minta(api.saya.$get()), staleTime: 60_000 })
export const qAnggota = queryOptions({ queryKey: ['anggota'], queryFn: () => minta(api.anggota.$get()), staleTime: 60_000 })
export const qAkun = queryOptions({ queryKey: ['akun'], queryFn: () => minta(api.akun.$get()) })

export const qSandiKelas = queryOptions({ queryKey: ['akun', 'sandi-awal'], queryFn: () => minta(api.akun['sandi-awal'].$get()) })

export const qJadwal = queryOptions({ queryKey: ['jadwal'], queryFn: () => minta(api.jadwal.$get()), staleTime: 60_000 })
export const qInfo = queryOptions({ queryKey: ['info'], queryFn: () => minta(api.info.$get()), staleTime: 15_000 })
export const qTugas = queryOptions({ queryKey: ['tugas'], queryFn: () => minta(api.tugas.$get()), staleTime: 15_000 })
export const qCatatan = queryOptions({ queryKey: ['catatan'], queryFn: () => minta(api.catatan.$get()), staleTime: 15_000 })
export const qLab = queryOptions({ queryKey: ['lab'], queryFn: () => minta(api.lab.$get()), staleTime: 15_000 })
export const qAbsen = queryOptions({ queryKey: ['absen'], queryFn: () => minta(api.absen.$get()), staleTime: 15_000 })
export const qMateri = queryOptions({ queryKey: ['materi'], queryFn: () => minta(api.materi.$get()), staleTime: 15_000 })
export const qKelompok = queryOptions({ queryKey: ['kelompok'], queryFn: () => minta(api.kelompok.$get()), staleTime: 15_000 })
export const qVoting = queryOptions({ queryKey: ['voting'], queryFn: () => minta(api.voting.$get()), staleTime: 15_000 })

export const qNotif = queryOptions({ queryKey: ['notifikasi'], queryFn: () => minta(api.notifikasi.$get()), staleTime: 60_000 })

export type Modul = InferResponseType<typeof api.lab.$get>[number]
export type Absen = InferResponseType<typeof api.absen.$get>
export type Materi = InferResponseType<typeof api.materi.$get>[number]
export type Pembagian = InferResponseType<typeof api.kelompok.$get>[number]
export type Voting = InferResponseType<typeof api.voting.$get>[number]
export type Jadwal = InferResponseType<typeof api.jadwal.$get>
export type Kuliah = Jadwal['kuliah'][number]
export type Ujian = Jadwal['ujian'][number]
export type Info = InferResponseType<typeof api.info.$get>[number]
export type Tugas = InferResponseType<typeof api.tugas.$get>[number]
export type Catatan = InferResponseType<typeof api.catatan.$get>[number]
export type Saya = InferResponseType<typeof api.saya.$get>
export type Teman = InferResponseType<typeof api.anggota.$get>[number]
export type Akun = InferResponseType<typeof api.akun.$get>[number]

let saatKeluar = () => {}
export const padaKeluar = (f: () => void) => void (saatKeluar = f)

export const kueri = new QueryClient({
  defaultOptions: { mutations: { networkMode: 'always' }, queries: { networkMode: 'always', retry: (n, e) => n < 2 && !(e instanceof Galat && e.status >= 400 && e.status < 500) } },
  /* sesi berakhir atau akun dinonaktifkan saat aplikasi terbuka */
  queryCache: new QueryCache({ onError: (e) => e instanceof Galat && e.status === 401 && saatKeluar() }),
})
