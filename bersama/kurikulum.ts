/* Mata kuliah Teknik Informatika UMI menurut https://peta-kurikulum-fikom.vercel.app/ti (diambil 27 Desember 2026).
   Pencerahan Qalbu sengaja tidak dimasukkan. Kodenya tersimpan di database, jadi jangan diganti. */
export type Gaya = 'struktur' | 'basis' | 'aljabar' | 'diskrit' | 'orkom'
type Isi = {
  nama: string
  /** nama di kartu, kalau nama lengkapnya terlalu panjang */
  pendek: string
  sks: number
  semester: number
  pilihan: boolean
  /** warna dan garis latarnya */
  gaya: Gaya
  /** nama file di public/aset */
  gambar: string
  /** pola untuk mengenalinya di pertanyaan ke Asix AI */
  sebut: string
}
type Tambahan = Partial<Pick<Isi, 'pendek' | 'pilihan' | 'gaya' | 'sebut'>>
const URUT: Gaya[] = ['diskrit', 'aljabar', 'basis', 'struktur', 'orkom']
const m = (semester: number, nomor: number, nama: string, sks: number, gambar: string, t: Tambahan = {}): Isi => ({
  nama, pendek: nama, sks, semester, pilihan: false, gaya: URUT[(nomor - 1) % URUT.length]!, gambar, ...t,
  sebut: [nama.toLowerCase(), t.sebut].filter(Boolean).join('|'),
})
const p = { pilihan: true }

export const MATKUL = {
  agama: m(1, 1, 'Agama', 2, 'matkul/agama'),
  pancasila: m(1, 2, 'Pancasila', 2, 'matkul/pancasila'),
  indonesia: m(1, 3, 'Bahasa Indonesia', 2, 'matkul/indonesia', { sebut: ' bindo ' }),
  kalkulus: m(1, 4, 'Kalkulus', 3, 'matkul/kalkulus'),
  logika: m(1, 5, 'Logika Matematika', 3, 'matkul/logika', { sebut: 'logika' }),
  pemrograman: m(1, 6, 'Pengenalan Pemrograman', 4, 'matkul/pemrograman'),
  algoritma: m(1, 7, 'Algoritma Pemrograman', 4, 'matkul/algoritma', { sebut: ' alpro ' }),

  diskrit: m(2, 1, 'Matematika Diskrit', 2, 'diskrit', { sebut: 'diskrit|matdis' }),
  aljabar: m(2, 2, 'Aljabar Linier', 3, 'aljabar', { sebut: 'aljabar| alin |linier|linear' }),
  basis: m(2, 3, 'Basis Data', 4, 'basis', { sebut: 'basdat|database' }),
  struktur: m(2, 4, 'Struktur Data', 3, 'struktur', { sebut: 'struktur|strukdat| strukda ' }),
  orkom: m(2, 5, 'Organisasi dan Arsitektur Komputer', 2, 'orkom', { pendek: 'Arsitektur Komputer', sebut: 'orkom|arkom|organisasi|arsitektur' }),

  dakwah: m(3, 1, 'Ilmu Dakwah', 2, 'i-info', { sebut: 'dakwah' }),
  statistika: m(3, 2, 'Statistika', 3, 'diskrit', { sebut: 'statistik' }),
  rpl: m(3, 3, 'Rekayasa Perangkat Lunak', 3, 'i-lain', { sebut: ' rpl ' }),
  jaringan: m(3, 4, 'Jaringan Komputer', 4, 'orkom', { sebut: 'jarkom|jaringan' }),
  sisop: m(3, 5, 'Sistem Operasi', 4, 'i-ai', { sebut: 'sisop' }),
  hci: m(3, 6, 'Human Computer Interaction', 3, 'asix-berdiri', { sebut: ' hci | imk ' }),
  keamanan: m(3, 7, 'Keamanan Data dan Informasi', 3, 'asix-tutup', { pendek: 'Keamanan Data', sebut: 'keamanan' }),
  etika: m(3, 8, 'Etika dan Profesi', 2, 'asix', { gaya: 'aljabar', sebut: 'etika' }),

  islam: m(4, 1, 'Islam Disiplin Ilmu Komputer', 2, 'i-materi', { sebut: 'islam disiplin| idik ' }),
  pkn: m(4, 2, 'Kewarganegaraan', 2, 'i-voting', { sebut: ' pkn ' }),
  kompleksitas: m(4, 3, 'Kompleksitas Algoritma', 3, 'aljabar', { sebut: 'kompleksitas' }),
  pbo: m(4, 4, 'Pemrograman Berorientasi Objek', 3, 'i-lain', { sebut: ' pbo | oop ' }),
  kecerdasan: m(4, 5, 'Kecerdasan Buatan', 3, 'i-ai'),
  citra: m(4, 6, 'Pengolahan Citra Digital', 3, 'i-galeri', { sebut: ' pcd |citra digital' }),
  ml: m(4, 7, 'Machine Learning', 3, 'asix', { sebut: ' ml ' }),
  magang: m(4, 8, 'Kerja Praktek/Magang', 3, 'i-kelompok', { gaya: 'aljabar', pendek: 'Kerja Praktek', sebut: 'kerja prakt[ei]k|magang' }),

  adpl: m(5, 1, 'Analisis dan Desain Perangkat Lunak', 3, 'i-lain', { pendek: 'Desain Perangkat Lunak', sebut: ' adpl |desain perangkat lunak' }),
  paralel: m(5, 2, 'Komputasi Paralel dan Terdistribusi', 3, 'orkom', { pendek: 'Komputasi Paralel', sebut: 'paralel' }),
  iot: m(5, 3, 'Internet of Things', 3, 'i-ai', { sebut: ' iot ' }),
  metopen: m(5, 4, 'Metodologi Penelitian', 3, 'i-materi', { sebut: 'metopen|metodologi' }),
  proyek: m(5, 5, 'Manajemen Proyek Teknologi Informasi', 3, 'i-absen', { pendek: 'Manajemen Proyek TI', sebut: 'manajemen proyek' }),
  mining: m(5, 6, 'Data Mining', 3, 'basis', p),
  nlp: m(5, 7, 'Natural Language Processing', 3, 'i-info', { ...p, sebut: ' nlp ' }),
  blockchain: m(5, 8, 'Teknologi Blockchain', 3, 'aljabar', { ...p, gaya: 'aljabar', sebut: 'blockchain' }),
  websem: m(5, 9, 'Web Semantic', 3, 'asix-berdiri', { ...p, gaya: 'struktur', sebut: 'web semanti[ck]' }),

  platform: m(6, 1, 'Pemrograman Berbasis Platform', 4, 'i-lain', { sebut: ' pbp |berbasis platform' }),
  cloud: m(6, 2, 'Cloud Computing', 3, 'orkom', { sebut: ' cloud ' }),
  bigdata: m(6, 3, 'Big Data', 3, 'basis'),
  ppl: m(6, 4, 'Proyek Perangkat Lunak', 3, 'i-kelompok', { sebut: ' ppl ' }),
  hukum: m(6, 5, 'Hukum dan Kebijakan Teknologi', 2, 'i-voting', { sebut: 'hukum' }),
  deep: m(6, 6, 'Deep Learning', 3, 'i-ai', p),
  visualisasi: m(6, 7, 'Visualisasi Data', 3, 'struktur', { ...p, sebut: 'visualisasi' }),
  jejaring: m(6, 8, 'Analisis Jejaring Sosial', 3, 'i-info', { ...p, gaya: 'aljabar', sebut: 'jejaring' }),
  forensik: m(6, 9, 'Digital Forensik', 3, 'asix-intip', { ...p, gaya: 'struktur', sebut: 'forensik' }),

  strategi: m(7, 1, 'Strategi Algoritma', 3, 'diskrit', p),
  sensor: m(7, 2, 'Wireless Sensor Network', 3, 'orkom', { ...p, sebut: ' wsn ' }),
  datsci: m(7, 3, 'Data Science', 3, 'asix', { ...p, sebut: 'data sains' }),
  vision: m(7, 4, 'Computer Vision', 3, 'i-galeri', p),

  kkn: m(8, 1, 'KKN', 3, 'i-kelompok', { sebut: ' kkn ' }),
  sempro: m(8, 2, 'Seminar Penelitian', 3, 'i-info', { sebut: 'seminar' }),
  skripsi: m(8, 3, 'Tugas Akhir', 4, 'asix', { sebut: 'skripsi' }),
} satisfies Record<string, Isi>

export type Matkul = keyof typeof MATKUL
export const KODE_MATKUL = Object.keys(MATKUL) as [Matkul, ...Matkul[]]
export const adaMatkul = (v: string): v is Matkul => Object.hasOwn(MATKUL, v)
export const SEMESTER = [1, 2, 3, 4, 5, 6, 7, 8] as const
/** Semester kelas A6 saat aplikasi ini dibuat; dipakai sampai super admin menggantinya. */
export const SEMESTER_AWAL = 1

/** Yang 4 SKS ada labnya, kecuali Tugas Akhir. */
export const punyaLab = (k: Matkul) => MATKUL[k].sks === 4 && k !== 'skripsi'

type Kuliah = { matkul: Matkul }
/** Semua yang ditawarkan di satu semester, wajib dan pilihan. */
export const kodeSemester = (semester: number) => KODE_MATKUL.filter((k) => MATKUL[k].semester === semester)
/** Yang diambil kelas ini: semua yang wajib, ditambah pilihan yang sudah punya jadwal. */
export const matkulAktif = (semester: number, kuliah: Kuliah[]) =>
  kodeSemester(semester).filter((k) => !MATKUL[k].pilihan || kuliah.some((x) => x.matkul === k))
export const jumlahSks = (kode: Matkul[]) => kode.reduce((a, k) => a + MATKUL[k].sks, 0)
