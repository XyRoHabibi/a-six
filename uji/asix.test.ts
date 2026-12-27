import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { dariWita } from '../bersama/waktu.ts'
import { jawab, type DataKelas } from '../src/bagian/asix.ts'

/* jawabannya tidak mengambil apa pun dari server */
vi.mock('../src/klien.ts', () => ({ api: {}, minta: () => Promise.reject(new Error('tidak dipakai')) }))

/* Selasa, 6 April 2027 jam 09.10 WITA; semua datanya karangan */
beforeAll(() => void vi.useFakeTimers({ now: dariWita('2027-04-06', '09:10') }))
afterAll(() => void vi.useRealTimers())
const iso = (t: string, j: string) => dariWita(t, j).toISOString()
const kuliah = (matkul: string, hari: number, mulai: number, ruang: string, praktikum = false) => ({ id: matkul, matkul, hari, mulai, selesai: mulai + 100, ruang, online: false, praktikum })
const orang = (id: string, panggilan: string, peran = 'anggota', ultah: string | null = null) => ({ id, nim: '1' + id, nama: panggilan + ' Karangan', panggilan, peran, ultah, fokus: [], avatar: 1 })
const d = {
  kini: { tanggal: '2027-04-06', menit: 550 },
  saya: orang('1', 'Budi'),
  anggota: [orang('1', 'Budi'), orang('2', 'Citra', 'keti', '04-09'), orang('3', 'Dewi', 'admin')],
  jadwal: { semester: 2, kuliah: [kuliah('diskrit', 0, 480, 'Ruang 201'), kuliah('basis', 1, 600, 'Lab 1', true), kuliah('aljabar', 2, 480, 'Ruang 202')], dosen: { basis: 'Hendra Contoh' }, ujian: [] },
  info: [{ id: 'i', isi: 'Aljabar pindah ke Ruang 305.', matkul: 'aljabar', tanggal: '2027-04-07', penting: false, baru: true, dibuat: iso('2027-04-06', '08:00'), penulis: { nama: 'Citra', peran: 'keti' } }],
  tugas: [
    { id: 'a', nama: 'Laporan lama', matkul: 'basis', batas: iso('2027-04-05', '23:59'), selesai: false, pribadi: false, berkas: [] },
    { id: 'b', nama: 'Latihan graf', matkul: 'diskrit', batas: iso('2027-04-07', '20:00'), selesai: false, pribadi: false, berkas: [] },
    { id: 'c', nama: 'Sudah beres', matkul: 'diskrit', batas: iso('2027-04-07', '10:00'), selesai: true, pribadi: false, berkas: [] },
  ],
  lab: [{ id: 'm', matkul: 'basis', nomor: 2, judul: 'Relasi', jumlah: 3, batasVideo: iso('2027-04-09', '23:59'), tanda: [1, 2, 2] }],
  absen: { catatan: [{ id: 'x', matkul: 'diskrit', tanggal: '2027-03-01', alasan: 'izin', keterangan: '' }], sekelas: { diskrit: { jatah: 3, dihitung: ['izin'], catatan: '' } }, sendiri: {} },
  materi: [{ id: 'p', judul: 'Slide normalisasi', matkul: 'basis', tautan: '', catatan: '', berkas: [], baru: false, dibuat: iso('2027-04-01', '08:00'), penulis: { nama: 'Citra', peran: 'keti' } }],
  kelompok: [{ id: 'k', nama: 'Makalah', matkul: 'basis', kelompok: [{ ketua: '2', anggota: ['1', '2'] }, { ketua: null, anggota: ['3'] }] }],
  voting: [{ id: 'v', pertanyaan: 'Kapan?', ditutup: false, tutup: iso('2027-04-07', '20:00'), pilihanku: null }],
} as unknown as DataKelas
const t = (q: string, lalu?: string) => jawab(q, d, lalu)

describe('Asix AI', () => {
  it.each([
    ['Besok kuliah jam berapa?', /^Besok ada 1 kuliah, mulai jam 08\.00\..*pemberitahuan untuk Aljabar/],
    ['kuliah berikutnya apa', /^Berikutnya Basis Data, hari ini jam 10\.00 di Lab 1\./],
    ['jadwal hari minggu', /^Minggu, 11 April tidak ada kuliah/],
    ['kapan basdat?', /^Basis Data ada 1 kali seminggu\. Yang berikutnya hari ini jam 10\.00/],
    ['tgs apa yang paling dekat', /^Ada 2 tugas yang belum selesai\. Yang paling dekat Latihan graf, dikumpul besok jam 20\.00\./],
    ['ada tugas aljabar?', /^Tidak ada tugas Aljabar/],
    ['sisa jatah absen matdis', /tinggal 2 kali lagi/],
    ['absen basis data', /tidak hadir 0 kali di Basis Data\. Jatahnya belum diisi/],
    ['Aku kelompok berapa?', /^Kamu masuk 1 kelompok/],
    ['Video apa yang belum aku kirim?', /^Ada 2 studi kasus yang perlu video/],
    ['kapan praktikum', /^Praktikum berikutnya Basis Data, hari ini jam 10\.00/],
    ['ada lab diskrit?', /tidak punya lab/],
    ['Ada info baru apa?', /^Ini infonya/],
    ['siapa dosen basis data', /^Dosen Basis Data adalah Hendra Contoh/],
    ['dosen aljabar siapa', /belum diisi/],
    ['Siapa yang ulang tahun berikutnya?', /^Yang paling dekat Citra, 3 hari lagi/],
    ['ultah dewi kapan', /^Tanggal lahir Dewi belum diisi/],
    ['ketua tingkat siapa', /^Ketua tingkat A6 Citra\. Adminnya Dewi\./],
    ['ada voting?', /^Ada 1 voting yang belum kamu isi/],
    ['materi normalisasi', /^Ada 1 materi yang cocok/],
    ['jelaskan normalisasi', /belum bisa menjelaskan pelajaran\. Tapi ada materi/],
    ['besok ada apa', /^Besok ada 1 kuliah.*Ada 1 tugas yang dikumpul/],
    ['jam berapa sekarang?', /^Sekarang Selasa, 6 April, jam 09\.10/],
    ['berapa sks semuanya', /SKS di semester 2/],
    ['foto kelas mana', /Coming soon/],
    ['siapa citra', /^Citra Karangan, dipanggil Citra\. Ketua tingkat/],
    ['resep nasi goreng', /^Aku belum tahu jawabannya/],
    ['???', /^Aku belum tahu jawabannya/],
  ])('%s', (q, benar) => expect(t(q).teks).toMatch(benar))
  it('jadwal ujian', () => {
    const U = (matkul: string, tanggal: string, mulai: number, ruang: string) => ({ id: matkul, matkul, jenis: 'uas', tanggal, mulai, selesai: mulai + 120, ruang })
    const u = { ...d, jadwal: { ...d.jadwal, ujian: [U('orkom', '2027-04-05', 480, 'U1'), U('basis', '2027-04-07', 480, 'U3_04'), U('aljabar', '2027-04-07', 615, 'U4_01'), U('struktur', '2027-04-14', 480, 'U2')] } } as DataKelas
    const kosong = { ...u, jadwal: { ...u.jadwal, kuliah: [] } } as DataKelas
    const T = (q: string, x = u) => jawab(q, x)
    expect(T('jadwal uas').teks).toMatch(/^Masih ada 3 UAS\. Yang paling dekat UAS Basis Data besok jam 08\.00 di U3_04\./)
    expect(T('jadwal uas').daftar).toHaveLength(3)
    expect(T('besok ujian apa').teks).toMatch(/^Besok ada 2 ujian/)
    expect(T('besok ada apa').teks).toMatch(/^Besok ada 2 ujian/)
    expect(T('uas aljabar dimana').teks).toBe('UAS Aljabar Linier besok jam 10.15–12.15 di U4_01. Jangan lupa kartu ujiannya.')
    expect(T('lusa ada ujian?').teks).toMatch(/^Kamis, 8 April tidak ada ujian\. Yang paling dekat UAS Basis Data/)
    expect(T('uts kapan').teks).toBe('Jadwal UTS belum ada.')
    expect(T('jadwal', kosong).teks).toMatch(/^Masih ada 3 ujian/)
    expect(T('besok kuliah apa', { ...d }).teks).toMatch(/^Besok ada 1 kuliah/)
  })
  it('mengingat topik sebelumnya', () => {
    expect(t('kalau besok?', 'tugas').teks).toMatch(/Latihan graf, dikumpul besok/)
    expect(t('kalau diskrit?', 'absen').teks).toMatch(/tinggal 2 kali/)
  })
})
