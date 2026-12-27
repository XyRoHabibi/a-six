import { boolean, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, smallint, text, timestamp, unique } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { PERAN, SEMESTER_AWAL, type Alasan, type JenisNotif, type JenisUjian, type Kelompok, type Matkul, type Tautan } from '../bersama/aturan.ts'

const waktu = (n: string) => timestamp(n, { withTimezone: true })

/* ---------- login (kolomnya mengikuti Better Auth) ---------- */
export const pengguna = pgTable('pengguna', {
  id: text('id').primaryKey(),
  name: text('nama').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_terverifikasi').notNull().default(false),
  image: text('gambar'),
  /** NIM; akun pengelola memakai "superadmin" */
  username: text('username').unique(),
  displayUsername: text('username_tampil'),
  createdAt: waktu('dibuat').notNull().defaultNow(),
  updatedAt: waktu('diubah').notNull().defaultNow(),
})
export const sesi = pgTable(
  'sesi',
  {
    id: text('id').primaryKey(),
    token: text('token').notNull().unique(),
    expiresAt: waktu('kedaluwarsa').notNull(),
    ipAddress: text('ip'),
    userAgent: text('perangkat'),
    userId: text('pengguna_id').notNull().references(() => pengguna.id, { onDelete: 'cascade' }),
    createdAt: waktu('dibuat').notNull().defaultNow(),
    updatedAt: waktu('diubah').notNull().defaultNow(),
  },
  (t) => [index('sesi_pengguna').on(t.userId)],
)
export const akun = pgTable(
  'akun',
  {
    id: text('id').primaryKey(),
    accountId: text('akun_id').notNull(),
    providerId: text('penyedia').notNull(),
    userId: text('pengguna_id').notNull().references(() => pengguna.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: waktu('access_token_habis'),
    refreshTokenExpiresAt: waktu('refresh_token_habis'),
    scope: text('scope'),
    /** kata sandi yang sudah diacak, tidak pernah aslinya */
    password: text('sandi'),
    createdAt: waktu('dibuat').notNull().defaultNow(),
    updatedAt: waktu('diubah').notNull().defaultNow(),
  },
  (t) => [index('akun_pengguna').on(t.userId)],
)
export const verifikasi = pgTable('verifikasi', {
  id: text('id').primaryKey(),
  identifier: text('penanda').notNull(),
  value: text('nilai').notNull(),
  expiresAt: waktu('kedaluwarsa').notNull(),
  createdAt: waktu('dibuat').notNull().defaultNow(),
  updatedAt: waktu('diubah').notNull().defaultNow(),
})

/* ---------- anggota kelas ---------- */
export const peran = pgEnum('peran', PERAN)
export const anggota = pgTable('anggota', {
  id: text('id').primaryKey().references(() => pengguna.id, { onDelete: 'cascade' }),
  panggilan: text('panggilan').notNull(),
  peran: peran('peran').notNull().default('anggota'),
  /** satu gaya hanya untuk satu orang; kosong sampai orangnya memilih sendiri, dan selalu kosong untuk akun pengelola */
  avatar: smallint('avatar').unique(),
  tanggalLahir: date('tanggal_lahir', { mode: 'string' }),
  tentang: text('tentang').notNull().default(''),
  fokus: text('fokus').array().notNull().default(sql`'{}'::text[]`),
  tautan: jsonb('tautan').$type<Tautan[]>().notNull().default([]),
  aktif: boolean('aktif').notNull().default(true),
  /** terisi selama masih memakai kata sandi awal dari super admin; wajib diganti sebelum batas ini */
  sandiAwalSampai: waktu('sandi_awal_sampai'),
  /** info yang ditulis setelah ini masih baru bagi orang ini */
  infoDibaca: waktu('info_dibaca').notNull().defaultNow(),
  materiDibaca: waktu('materi_dibaca').notNull().defaultNow(),
  /** jenis notifikasi yang dimatikan orangnya */
  notifMati: jsonb('notif_mati').$type<JenisNotif[]>().notNull().default([]),
})
/** Selalu satu baris, untuk seluruh kelas. */
export const pengaturan = pgTable('pengaturan', {
  id: smallint('id').primaryKey().default(1),
  /** kata sandi awal yang sama untuk semua anggota; disimpan apa adanya supaya super admin bisa melihatnya lagi */
  sandiAwal: text('sandi_awal'),
  /** kuliah pertama dan terakhir semester ini; di luar itu pengingat kuliah tidak dikirim */
  kuliahMulai: date('kuliah_mulai', { mode: 'string' }),
  kuliahSelesai: date('kuliah_selesai', { mode: 'string' }),
  /** jadwal semester lain tetap tersimpan, hanya tidak ditampilkan */
  semester: smallint('semester').notNull().default(SEMESTER_AWAL),
})
/** Penghitung percobaan masuk, supaya kata sandi tidak bisa ditebak terus-menerus. */
export const percobaan = pgTable('percobaan', {
  kunci: text('kunci').primaryKey(),
  jumlah: integer('jumlah').notNull(),
  mulai: waktu('mulai').notNull().defaultNow(),
})

/* ---------- jadwal ---------- */
export const dosen = pgTable('dosen', { matkul: text('matkul').$type<Matkul>().primaryKey(), nama: text('nama').notNull() })
/** Jadwal tetap, berulang tiap minggu. Perubahan sementara tidak ditulis di sini, tapi diumumkan lewat info. */
export const kuliah = pgTable('kuliah', {
  id: text('id').primaryKey(),
  matkul: text('matkul').$type<Matkul>().notNull(),
  /** 0 = Senin sampai 6 = Minggu */
  hari: smallint('hari').notNull(),
  /** menit sejak tengah malam, WITA */
  mulai: smallint('mulai').notNull(),
  selesai: smallint('selesai').notNull(),
  ruang: text('ruang').notNull().default(''),
  online: boolean('online').notNull().default(false),
  praktikum: boolean('praktikum').notNull().default(false),
})
/** Ujian bertanggal; satu mata kuliah punya paling banyak satu UTS dan satu UAS. */
export const ujian = pgTable(
  'ujian',
  {
    id: text('id').primaryKey(),
    matkul: text('matkul').$type<Matkul>().notNull(),
    jenis: text('jenis').$type<JenisUjian>().notNull(),
    tanggal: date('tanggal', { mode: 'string' }).notNull(),
    /** menit sejak tengah malam, WITA */
    mulai: smallint('mulai').notNull(),
    selesai: smallint('selesai').notNull(),
    ruang: text('ruang').notNull(),
  },
  (t) => [unique('ujian_satu').on(t.matkul, t.jenis)],
)
const penulis = () => text('penulis_id').references(() => anggota.id, { onDelete: 'set null' })
export const info = pgTable(
  'info',
  {
    id: text('id').primaryKey(),
    isi: text('isi').notNull(),
    penting: boolean('penting').notNull().default(false),
    matkul: text('matkul').$type<Matkul>(),
    tanggal: date('tanggal', { mode: 'string' }),
    penulisId: penulis(),
    dibuat: waktu('dibuat').notNull().defaultNow(),
  },
  (t) => [index('info_dibuat').on(t.dibuat)],
)
export const catatan = pgTable('catatan', {
  id: text('id').primaryKey(),
  matkul: text('matkul').$type<Matkul>().notNull(),
  isi: text('isi').notNull(),
  penulisId: penulis(),
  dibuat: waktu('dibuat').notNull().defaultNow(),
})

/* ---------- tugas ---------- */
export const tugas = pgTable(
  'tugas',
  {
    id: text('id').primaryKey(),
    nama: text('nama').notNull(),
    /** kosong = tanpa mata kuliah */
    matkul: text('matkul').$type<Matkul>(),
    batas: waktu('batas').notNull(),
    deskripsi: text('deskripsi').notNull().default(''),
    /** terisi untuk tugas pribadi: hanya pemiliknya yang boleh melihat */
    pemilikId: text('pemilik_id').references(() => anggota.id, { onDelete: 'cascade' }),
    penulisId: penulis(),
    dibuat: waktu('dibuat').notNull().defaultNow(),
  },
  (t) => [index('tugas_batas').on(t.batas)],
)
/** Tanda selesai milik masing-masing orang. */
export const tugasSelesai = pgTable(
  'tugas_selesai',
  {
    tugasId: text('tugas_id').notNull().references(() => tugas.id, { onDelete: 'cascade' }),
    anggotaId: text('anggota_id').notNull().references(() => anggota.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.tugasId, t.anggotaId] })],
)
/* ---------- materi ---------- */
export const materi = pgTable('materi', {
  id: text('id').primaryKey(),
  judul: text('judul').notNull(),
  matkul: text('matkul').$type<Matkul>(),
  tautan: text('tautan').notNull().default(''),
  catatan: text('catatan').notNull().default(''),
  penulisId: penulis(),
  dibuat: waktu('dibuat').notNull().defaultNow(),
})
/** Data file lampiran; isinya disimpan di luar database (lihat berkas.ts). */
export const berkas = pgTable(
  'berkas',
  {
    id: text('id').primaryKey(),
    nama: text('nama').notNull(),
    ukuran: integer('ukuran').notNull(),
    pengunggahId: text('pengunggah_id').notNull().references(() => anggota.id, { onDelete: 'cascade' }),
    /** keduanya kosong selama tugas atau materinya belum disimpan */
    tugasId: text('tugas_id').references(() => tugas.id, { onDelete: 'set null' }),
    materiId: text('materi_id').references(() => materi.id, { onDelete: 'set null' }),
    dibuat: waktu('dibuat').notNull().defaultNow(),
  },
  (t) => [index('berkas_tugas').on(t.tugasId), index('berkas_materi').on(t.materiId)],
)

/* ---------- lab ---------- */
export const modul = pgTable(
  'modul',
  {
    id: text('id').primaryKey(),
    matkul: text('matkul').$type<Matkul>().notNull(),
    nomor: smallint('nomor').notNull(),
    judul: text('judul').notNull(),
    /** banyaknya studi kasus */
    jumlah: smallint('jumlah').notNull(),
    batasVideo: waktu('batas_video'),
  },
  (t) => [unique('modul_nomor').on(t.matkul, t.nomor)],
)
/** Tanda tiap studi kasus milik masing-masing orang; yang belum ditandai tidak disimpan. */
export const modulTanda = pgTable(
  'modul_tanda',
  {
    modulId: text('modul_id').notNull().references(() => modul.id, { onDelete: 'cascade' }),
    anggotaId: text('anggota_id').notNull().references(() => anggota.id, { onDelete: 'cascade' }),
    kasus: smallint('kasus').notNull(),
    status: smallint('status').notNull(),
  },
  (t) => [primaryKey({ columns: [t.modulId, t.anggotaId, t.kasus] })],
)

/* ---------- absen ---------- */
/** Dicatat sendiri dan hanya terlihat oleh orangnya. */
export const absen = pgTable(
  'absen',
  {
    id: text('id').primaryKey(),
    anggotaId: text('anggota_id').notNull().references(() => anggota.id, { onDelete: 'cascade' }),
    matkul: text('matkul').$type<Matkul>().notNull(),
    tanggal: date('tanggal', { mode: 'string' }).notNull(),
    alasan: text('alasan').$type<Alasan>().notNull(),
    keterangan: text('keterangan').notNull().default(''),
  },
  (t) => [unique('absen_sekali').on(t.anggotaId, t.matkul, t.tanggal)],
)
/** Aturan absen dosen. anggotaId kosong = berlaku sekelas; terisi = dipakai orang itu saja, menggantikan yang sekelas. */
export const aturanAbsen = pgTable(
  'aturan_absen',
  {
    id: text('id').primaryKey(),
    matkul: text('matkul').$type<Matkul>().notNull(),
    anggotaId: text('anggota_id').references(() => anggota.id, { onDelete: 'cascade' }),
    jatah: smallint('jatah').notNull(),
    dihitung: jsonb('dihitung').$type<Alasan[]>().notNull(),
    catatan: text('catatan').notNull().default(''),
  },
  (t) => [unique('aturan_absen_satu').on(t.matkul, t.anggotaId).nullsNotDistinct()],
)

/* ---------- kelompok ---------- */
export const kelompok = pgTable('kelompok', {
  id: text('id').primaryKey(),
  nama: text('nama').notNull(),
  matkul: text('matkul').$type<Matkul>(),
  isi: jsonb('isi').$type<Kelompok[]>().notNull(),
  penulisId: penulis(),
  dibuat: waktu('dibuat').notNull().defaultNow(),
})

/* ---------- voting ---------- */
export const voting = pgTable('voting', {
  id: text('id').primaryKey(),
  pertanyaan: text('pertanyaan').notNull(),
  pilihan: jsonb('pilihan').$type<string[]>().notNull(),
  banyak: boolean('banyak').notNull(),
  rahasia: boolean('rahasia').notNull(),
  tutup: waktu('tutup').notNull(),
  /** ditutup lebih awal oleh pembuat atau pengurus */
  ditutup: boolean('ditutup').notNull().default(false),
  pembuatId: penulis(),
  dibuat: waktu('dibuat').notNull().defaultNow(),
})
export const suara = pgTable(
  'suara',
  {
    votingId: text('voting_id').notNull().references(() => voting.id, { onDelete: 'cascade' }),
    anggotaId: text('anggota_id').notNull().references(() => anggota.id, { onDelete: 'cascade' }),
    /** nomor urut pilihannya, mulai dari 0 */
    pilihan: jsonb('pilihan').$type<number[]>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.votingId, t.anggotaId] })],
)

/* ---------- notifikasi ---------- */
/** Browser yang boleh dikirimi notifikasi. Ikut terhapus bersama sesinya, jadi berhenti begitu orangnya keluar akun. */
export const perangkat = pgTable(
  'perangkat',
  {
    endpoint: text('endpoint').primaryKey(),
    sesiId: text('sesi_id').notNull().references(() => sesi.id, { onDelete: 'cascade' }),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    dibuat: waktu('dibuat').notNull().defaultNow(),
  },
  (t) => [index('perangkat_sesi').on(t.sesiId)],
)
/** Pengingat harian yang sudah dikirim, supaya tidak terkirim dua kali. */
export const pengingatTerkirim = pgTable('pengingat_terkirim', { kunci: text('kunci').primaryKey(), dibuat: waktu('dibuat').notNull().defaultNow() })
