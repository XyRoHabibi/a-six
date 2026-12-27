/* Aturan yang dipakai server dan tampilan, supaya keduanya tidak pernah berbeda. */
import { z } from 'zod'
import { bacaJam, tanggalAda } from './waktu.ts'

export const PERAN = ['super_admin', 'keti', 'admin', 'anggota'] as const
export type Peran = (typeof PERAN)[number]
export const NAMA_PERAN: Record<Peran, string> = {
  super_admin: 'Super admin',
  keti: 'Ketua tingkat',
  admin: 'Admin',
  anggota: 'Anggota',
}
/** Pengurus boleh menulis tugas, info, dan materi untuk sekelas. */
export const pengurus = (p: Peran) => p !== 'anggota'

/* semester 2; nama dosennya diisi super admin */
export const KODE_MATKUL = ['diskrit', 'aljabar', 'basis', 'struktur', 'orkom'] as const
export type Matkul = (typeof KODE_MATKUL)[number]
export const MATKUL: Record<Matkul, { nama: string; pendek: string; sks: number }> = {
  diskrit: { nama: 'Matematika Diskrit', pendek: 'Matematika Diskrit', sks: 2 },
  aljabar: { nama: 'Aljabar Linier', pendek: 'Aljabar Linier', sks: 3 },
  basis: { nama: 'Basis Data', pendek: 'Basis Data', sks: 4 },
  struktur: { nama: 'Struktur Data', pendek: 'Struktur Data', sks: 3 },
  orkom: { nama: 'Organisasi dan Arsitektur Komputer', pendek: 'Arsitektur Komputer', sks: 2 },
}
/** mata kuliah yang punya lab */
export const LAB: readonly Matkul[] = ['basis']
/** Tanda tiap studi kasus; nomornya yang disimpan. */
export const STATUS_LAB = ['Belum ditandai', 'Selesai di lab', 'Perlu video', 'Video terkirim'] as const
export const STATUS_LAB_PENDEK = ['Belum', 'Selesai', 'Video', 'Terkirim'] as const
export const ALASAN = ['sakit', 'izin', 'alpa'] as const
export type Alasan = (typeof ALASAN)[number]
export const NAMA_ALASAN: Record<Alasan, string> = { sakit: 'Sakit', izin: 'Izin', alpa: 'Tanpa kabar' }
export const MAKS_KELOMPOK = 9
export const adaMatkul = (v: string): v is Matkul => (KODE_MATKUL as readonly string[]).includes(v)
export const MAKS_LAMPIRAN = 5
export const MAKS_BERKAS = 10 * 1024 * 1024
export const isianBerkas = z.object({
  nama: z.string().min(1).max(500),
  ukuran: z.int().min(1, 'Filenya kosong.').max(MAKS_BERKAS, 'Filenya lebih dari 10 MB.'),
})

export const JUMLAH_AVATAR = 24
export const FOKUS = ['Web', 'Mobile', 'UI/UX', 'Data', 'AI', 'Jaringan', 'Keamanan siber', 'Game', 'IoT', 'Multimedia']
export const MAKS_FOKUS = 3
export const MAKS_TAUTAN = 6
export const MIN_SANDI = 8
export const MAKS_SANDI = 128

export const JENIS_TAUTAN = ['web', 'github', 'linkedin', 'instagram', 'lain'] as const
export type JenisTautan = (typeof JENIS_TAUTAN)[number]
export const INFO_TAUTAN: Record<JenisTautan, { nama: string; contoh: string; benar: string }> = {
  web: { nama: 'Website', contoh: 'https://nama-kamu.com', benar: 'https://nama-kamu.com' },
  github: { nama: 'GitHub', contoh: 'Nama pengguna atau link', benar: 'github.com/nama' },
  linkedin: { nama: 'LinkedIn', contoh: 'Nama pengguna atau link', benar: 'linkedin.com/in/nama' },
  instagram: { nama: 'Instagram', contoh: 'Nama pengguna atau link', benar: 'instagram.com/nama' },
  lain: { nama: 'Lainnya', contoh: 'https://', benar: 'https://nama-kamu.com' },
}
export type Tautan = { jenis: JenisTautan; url: string }

const DOMAIN: Partial<Record<JenisTautan, { awalan: string; domain: string }>> = {
  github: { awalan: 'github.com/', domain: 'github.com' },
  linkedin: { awalan: 'www.linkedin.com/in/', domain: 'linkedin.com' },
  instagram: { awalan: 'www.instagram.com/', domain: 'instagram.com' },
}

/** Merapikan tautan. Hanya http dan https yang diterima; null berarti tidak sah. */
export function rapikanTautan(jenis: JenisTautan, mentah: string): string | null {
  let v = mentah.trim()
  if (!v) return null
  const d = DOMAIN[jenis]
  const namaPengguna = /^@?[\w.-]+$/.test(v) && !/\.(com|id|io|dev|net|org)$/i.test(v)
  if (d && namaPengguna) v = d.awalan + v.replace(/^@/, '')
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v
  try {
    const u = new URL(v)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    if (!u.hostname.includes('.') || u.username || u.password) return null
    if (d && u.hostname !== d.domain && !u.hostname.endsWith('.' + d.domain)) return null
    return u.href
  } catch {
    return null
  }
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export function tanggalSah(v: string): boolean {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v)
  if (!m) return false
  const d = new Date(v + 'T00:00:00Z')
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === v && m[1]! >= '1970' && m[1]! <= '2015'
}
/** "YYYY-MM-DD" menjadi "3 April 2007", atau "MM-DD" menjadi "3 April". */
export function tulisTanggal(v: string | null): string {
  if (!v) return ''
  const b = v.split('-')
  const [thn, bln, tgl] = b.length === 3 ? b : [undefined, ...b]
  return `${Number(tgl)} ${BULAN[Number(bln) - 1]}${thn ? ' ' + thn : ''}`
}

/* ---------- bentuk isian ---------- */
export const nimSah = (v: string) => /^\d{8,15}$/.test(v)
const nim = z.string().trim().refine(nimSah, 'NIM harus angka, 8 sampai 15 digit.')
/** Yang diketik di halaman masuk: NIM, atau "superadmin" untuk akun pengelola. */
const idMasuk = z.string().trim().toLowerCase().min(1, 'Isi NIM kamu dulu.').max(30, 'NIM-nya terlalu panjang.')
const sandiBaru = z
  .string()
  .min(MIN_SANDI, `Kata sandi paling sedikit ${MIN_SANDI} karakter.`)
  .max(MAKS_SANDI, `Kata sandi paling banyak ${MAKS_SANDI} karakter.`)

export const isianMasuk = z.object({
  nim: idMasuk,
  sandi: z.string().min(1, 'Isi kata sandinya dulu.').max(MAKS_SANDI, 'NIM atau kata sandinya salah.'),
})
/** Kata sandi pertama buatan sendiri, setelah masuk dengan kata sandi awal. */
export const isianSandiPertama = z.object({ baru: sandiBaru })
/** Kata sandi awal yang dibagikan super admin ke semua anggota. */
export const isianSandiKelas = z.object({ sandi: z.string().trim().pipe(sandiBaru) })
export const isianSandi = z.object({
  lama: z.string().min(1, 'Isi kata sandi yang sekarang.').max(MAKS_SANDI, 'Kata sandi yang sekarang salah.'),
  baru: sandiBaru,
})
export const isianAvatar = z.object({ avatar: z.number().int().min(0).max(JUMLAH_AVATAR - 1) })

const tautan = z
  .object({ jenis: z.enum(JENIS_TAUTAN), url: z.string().max(200, 'Tautannya terlalu panjang.') })
  .transform((t, ctx): Tautan => {
    const url = rapikanTautan(t.jenis, t.url)
    if (url) return { jenis: t.jenis, url }
    const i = INFO_TAUTAN[t.jenis]
    ctx.addIssue({ code: 'custom', message: `Tautan ${i.nama} belum benar. Contoh: ${i.benar}` })
    return z.NEVER
  })
export const isianProfil = z.object({
  tanggalLahir: z.string().refine(tanggalSah, 'Tanggal lahirnya belum benar. Periksa lagi tahunnya.').nullable(),
  tentang: z.string().trim().max(300, 'Tentang paling banyak 300 huruf.'),
  fokus: z
    .array(z.string().trim().min(1).max(24, 'Nama fokus paling banyak 24 huruf.'))
    .max(MAKS_FOKUS, `Paling banyak ${MAKS_FOKUS} fokus.`)
    .refine((a) => new Set(a.map((f) => f.toLowerCase())).size === a.length, 'Ada fokus yang sama.'),
  tautan: z.array(tautan).max(MAKS_TAUTAN, `Paling banyak ${MAKS_TAUTAN} tautan.`),
})
export const isianAkun = z.object({
  nama: z.string().trim().min(1, 'Isi nama lengkapnya dulu.').max(60, 'Namanya terlalu panjang.'),
  panggilan: z.string().trim().min(1, 'Isi nama panggilannya dulu.').max(14, 'Nama panggilan paling banyak 14 huruf.'),
  nim,
  peran: z.enum(PERAN),
})
/** Akun pengelola tidak punya NIM, jadi saat mengubah data NIM boleh dikosongkan. */
export const isianUbahAkun = isianAkun.extend({ nim: nim.optional(), aktif: z.boolean() })

/* ---------- jadwal, tugas, info ---------- */
const matkul = z.enum(KODE_MATKUL, 'Pilih mata kuliahnya.')
const tanggal = (pesan: string) => z.string().refine(tanggalAda, pesan)
const menit = (pesan: string) => z.number(pesan).int().min(0, pesan).max(1439, pesan)
export const isianKuliah = z
  .object({
    matkul,
    hari: z.number().int().min(0).max(6),
    mulai: menit('Isi jam mulainya.'),
    selesai: menit('Isi jam selesainya.'),
    ruang: z.string().trim().max(30, 'Nama ruangannya terlalu panjang.'),
    online: z.boolean(),
    praktikum: z.boolean(),
  })
  .refine((k) => k.selesai > k.mulai, 'Jam selesainya harus setelah jam mulai.')
  .refine((k) => k.online || k.ruang, 'Isi ruangannya, atau pilih Selalu online.')
export const isianDosen = z.object({ dosen: z.string().trim().min(1, 'Isi nama dosennya.').max(80, 'Nama dosennya terlalu panjang.') })
export const isianTugas = z.object({
  nama: z.string().trim().min(1, 'Isi nama tugasnya dulu.').max(60, 'Nama tugas paling banyak 60 huruf.'),
  matkul: z.enum(KODE_MATKUL).nullable(),
  tanggal: tanggal('Pilih tanggal batas kumpulnya.'),
  jam: z.string().refine((v) => bacaJam(v) !== null, 'Isi jam batas kumpulnya.'),
  deskripsi: z.string().trim().max(2000, 'Deskripsinya terlalu panjang.'),
  pribadi: z.boolean(),
  berkas: z.array(z.uuid()).max(MAKS_LAMPIRAN, `Paling banyak ${MAKS_LAMPIRAN} lampiran.`),
})
export const isianSelesai = z.object({ selesai: z.boolean() })
export const isianInfo = z
  .object({
    isi: z.string().trim().min(1, 'Tulis dulu infonya.').max(1000, 'Infonya paling banyak 1000 huruf.'),
    penting: z.boolean(),
    /** kalau infonya tentang satu kuliah di satu hari, info ini tampil di jadwal hari itu */
    matkul: z.enum(KODE_MATKUL).nullable(),
    tanggal: tanggal('Tanggal kuliahnya belum benar.').nullable(),
  })
  .refine((i) => i.matkul || !i.tanggal, 'Pilih mata kuliahnya.')
export const isianCatatan = z.object({ isi: z.string().trim().min(1, 'Tulis dulu catatannya.').max(1000, 'Catatannya paling banyak 1000 huruf.') })
export const isianDibaca = z.object({ sampai: z.iso.datetime() })

/* ---------- lab, absen, materi, kelompok ---------- */
export const isianModul = z.object({
  matkul: matkul.refine((k) => LAB.includes(k), 'Mata kuliah ini tidak punya lab.'),
  nomor: z.number('Isi nomor modulnya, 1 sampai 30.').int('Isi nomor modulnya, 1 sampai 30.').min(1, 'Isi nomor modulnya, 1 sampai 30.').max(30, 'Isi nomor modulnya, 1 sampai 30.'),
  judul: z.string().trim().min(1, 'Isi judul modulnya.').max(40, 'Judulnya paling banyak 40 huruf.'),
  jumlah: z.number().int().min(1).max(15),
  /** batas mengirim video; boleh belum ada */
  tanggal: tanggal('Tanggal batas videonya belum benar.').nullable(),
  jam: z.string().refine((v) => bacaJam(v) !== null, 'Isi jam batas videonya.'),
})
export const isianTanda = z.object({ status: z.number().int().min(0).max(STATUS_LAB.length - 1) })
export const isianAbsen = z.object({
  matkul,
  tanggal: tanggal('Pilih tanggalnya dulu.'),
  alasan: z.enum(ALASAN, 'Pilih alasannya dulu.'),
  keterangan: z.string().trim().max(80, 'Keterangannya paling banyak 80 huruf.'),
})
export const isianAturanAbsen = z.object({
  jatah: z.number().int().min(0).max(16),
  dihitung: z.array(z.enum(ALASAN)).transform((a) => ALASAN.filter((x) => a.includes(x))),
  catatan: z.string().trim().max(200, 'Catatannya paling banyak 200 huruf.'),
  /** true: aturan untuk semua orang; false: hanya untuk diri sendiri */
  sekelas: z.boolean(),
})
export const isianMateri = z
  .object({
    judul: z.string().trim().min(1, 'Isi judul materinya dulu.').max(70, 'Judulnya paling banyak 70 huruf.'),
    matkul: z.enum(KODE_MATKUL).nullable(),
    tautan: z
      .string()
      .max(500, 'Tautannya terlalu panjang.')
      .transform((v, ctx) => {
        if (!v.trim()) return ''
        const u = rapikanTautan('lain', v)
        if (u) return u
        ctx.addIssue({ code: 'custom', message: 'Tautannya belum benar. Contoh: https://drive.google.com/...' })
        return z.NEVER
      }),
    catatan: z.string().trim().max(500, 'Catatannya paling banyak 500 huruf.'),
    berkas: z.array(z.uuid()).max(MAKS_LAMPIRAN, `Paling banyak ${MAKS_LAMPIRAN} file.`),
  })
  .refine((m) => m.berkas.length || m.tautan, 'Tambahkan file atau tautannya dulu.')
export type Kelompok = { ketua: string | null; anggota: string[] }
export const isianKelompok = z
  .object({
    nama: z.string().trim().min(1, 'Isi nama tugas atau kegiatannya dulu.').max(50, 'Namanya paling banyak 50 huruf.'),
    matkul: z.enum(KODE_MATKUL).nullable(),
    kelompok: z.array(z.object({ ketua: z.string().nullable(), anggota: z.array(z.string()).max(100) })).min(2).max(MAKS_KELOMPOK),
  })
  .superRefine((k, ctx) => {
    const salah = (message: string) => ctx.addIssue({ code: 'custom', message })
    const semua = k.kelompok.flatMap((g) => g.anggota)
    const kosong = k.kelompok.findIndex((g) => !g.anggota.length)
    if (!semua.length) salah('Kelompoknya masih kosong. Acak atau isi dulu.')
    else if (kosong >= 0) salah(`Kelompok ${kosong + 1} masih kosong. Isi, atau kurangi jumlah kelompoknya.`)
    if (new Set(semua).size !== semua.length) salah('Ada orang yang masuk dua kelompok.')
    if (k.kelompok.some((g) => g.ketua !== null && !g.anggota.includes(g.ketua))) salah('Ketua harus anggota kelompoknya sendiri.')
  })

/* ---------- voting ---------- */
export const MAKS_PILIHAN = 8
export const isianVoting = z.object({
  pertanyaan: z.string().trim().min(1, 'Tulis dulu pertanyaannya.').max(120, 'Pertanyaannya paling banyak 120 huruf.'),
  /* isian yang dikosongkan diabaikan */
  pilihan: z
    .array(z.string().trim().max(60, 'Tiap pilihan paling banyak 60 huruf.'))
    .transform((a) => a.filter(Boolean))
    .refine((a) => a.length >= 2, 'Isi paling sedikit dua pilihan.')
    .refine((a) => a.length <= MAKS_PILIHAN, `Paling banyak ${MAKS_PILIHAN} pilihan.`)
    .refine((a) => new Set(a.map((x) => x.toLowerCase())).size === a.length, 'Ada pilihan yang sama. Ubah salah satunya.'),
  /** boleh memilih lebih dari satu */
  banyak: z.boolean(),
  /** nama pemilih tidak ditampilkan ke siapa pun */
  rahasia: z.boolean(),
  tanggal: tanggal('Pilih tanggal penutupannya.'),
  jam: z.string().refine((v) => bacaJam(v) !== null, 'Isi jam penutupannya.'),
})
export const isianSuara = z.object({ pilihan: z.array(z.number().int().min(0)).min(1, 'Pilih dulu salah satu.').max(MAKS_PILIHAN) })

/* ---------- notifikasi ---------- */
export const JENIS_NOTIF = ['info', 'tugas', 'pengingat', 'lain', 'ultah'] as const
export type JenisNotif = (typeof JENIS_NOTIF)[number]
export const NAMA_NOTIF: Record<JenisNotif, [string, string]> = {
  info: ['Info kelas', 'Setiap ada info baru'],
  tugas: ['Tugas', 'Tugas baru dan batas kumpul yang berubah'],
  pengingat: ['Pengingat', 'Sekitar jam 7 malam untuk besok, jam 7 pagi untuk tugas hari itu'],
  lain: ['Materi, lab, kelompok, voting', 'Setiap ada yang baru'],
  ultah: ['Ulang tahun', 'Pagi hari, di hari ulang tahunnya'],
}
/* hanya layanan pengirim milik browser; server tidak boleh disuruh menghubungi alamat lain */
const PENGIRIM = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/
export const alamatPengirim = (v: string) => {
  if (!URL.canParse(v)) return false
  const u = new URL(v)
  return u.protocol === 'https:' && !u.port && !u.username && PENGIRIM.test(u.hostname)
}
export const isianPerangkat = z.object({
  endpoint: z.string().max(1000).refine(alamatPengirim, 'Browser ini belum didukung untuk notifikasi.'),
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{80,100}=*$/), auth: z.string().regex(/^[\w-]{20,30}=*$/) }),
})
export const isianNotif = z.object({ mati: z.array(z.enum(JENIS_NOTIF)).max(JENIS_NOTIF.length) })
export const isianMasa = z
  .object({ mulai: tanggal('Pilih tanggal kuliah pertama.'), selesai: tanggal('Pilih tanggal kuliah terakhir.') })
  .refine((m) => m.mulai <= m.selesai, 'Tanggal terakhirnya harus setelah tanggal pertama.')
