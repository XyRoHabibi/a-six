/* Asix AI versi awal: pertanyaannya dicocokkan dengan kata kunci, jawabannya diambil dari data yang sudah ada di aplikasi.
   Tidak ada yang dikirim ke luar. Kalau nanti memakai AI sungguhan, cukup `jawab` yang diganti. */
import { JENIS_UJIAN, jumlahSks, KODE_MATKUL, MATKUL, type Matkul } from '../../bersama/aturan.ts'
import { HARI, hariKe, namaBulan, sebutHari, selisihHari, tambahHari, tanggalAda, tulisHari, tulisJam, ultahBerikut, wita } from '../../bersama/waktu.ts'
import type { Absen, Info, Jadwal, Kuliah, Materi, Modul, Pembagian, Saya, Teman, Tugas, Voting } from '../data.ts'
import { hitungAbsen, tulisSisa } from './absen.ts'
import { namaPenulis } from './info.tsx'
import { diHari, infoUntuk, jam, matkulDi, namaUjian, sisaUjian, tempat, type Kini } from './kuliah.tsx'
import { batasVideo, gabung, perluVideo } from './lab.tsx'
import { batasVoting, sudahTutup } from './voting.ts'

export type DataKelas = { kini: Kini; saya: Saya; anggota: Teman[]; jadwal: Jadwal; info: Info[]; tugas: Tugas[]; lab: Modul[]; absen: Absen; materi: Materi[]; kelompok: Pembagian[]; voting: Voting[] }
export type Jawaban = { teks: string; daftar?: [string, string][]; buka?: [string, string][]; /** topiknya, dipakai untuk pertanyaan lanjutan seperti "kalau besok?" */ topik?: string }

const nama = (k: Matkul | null) => (k ? MATKUL[k].pendek : 'Tanpa mata kuliah')
const besar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/* ---------- memahami pertanyaan ---------- */
const SINGKATAN: Record<string, string> = { bsk: 'besok', bsok: 'besok', skrg: 'sekarang', skrng: 'sekarang', jm: 'jam', brp: 'berapa', brpa: 'berapa', tgs: 'tugas', kpn: 'kapan', hr: 'hari', ahad: 'minggu', sy: 'saya', klmpk: 'kelompok', klp: 'kelompok', ultah: 'ulang tahun' }
const rapikan = (q: string) =>
  ` ${q.toLowerCase().replace(/jum'at/g, 'jumat').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).map((w) => SINGKATAN[w] ?? w).join(' ')} `
const SEBUTAN = Object.fromEntries(KODE_MATKUL.map((k) => [k, new RegExp(MATKUL[k].sebut)])) as Record<Matkul, RegExp>
/** Mata kuliah semester ini didahulukan; yang lain tetap dikenali, misalnya untuk mencari materi lama. */
const cariMatkul = (q: string, d: DataKelas) => [...matkulDi(d.jadwal).aktif, ...KODE_MATKUL].find((k) => SEBUTAN[k].test(q)) ?? null

type Waktu = { tanggal: string } | { minggu: 0 | 1 }
function cariWaktu(q: string, kini: Kini): Waktu | null {
  if (/ minggu (ini|depan) |seminggu|mingguan/.test(q)) return { minggu: / minggu depan /.test(q) ? 1 : 0 }
  const n = / lusa /.test(q) ? 2 : / besok /.test(q) ? 1 : / kemarin /.test(q) ? -1 : / (hari ini|sekarang|nanti malam|tadi) /.test(q) ? 0 : null
  if (n !== null) return { tanggal: tambahHari(kini.tanggal, n) }
  const t = / (\d{1,2}) (\p{L}{3,}) /u.exec(q)
  if (t) {
    const tahun = Number(kini.tanggal.slice(0, 4))
    for (let b = 1; b <= 12; b++) {
      const bulan = String(b).padStart(2, '0')
      if (!namaBulan(`2000-${bulan}-01`).toLowerCase().startsWith(t[2]!.slice(0, 3))) continue
      const di = (y: number) => `${y}-${bulan}-${t[1]!.padStart(2, '0')}`
      const x = tanggalAda(di(tahun)) && selisihHari(kini.tanggal, di(tahun)) < -90 ? di(tahun + 1) : di(tahun)
      if (tanggalAda(x)) return { tanggal: x }
    }
  }
  const h = HARI.findIndex((x) => q.includes(` ${x.toLowerCase()} `))
  return h < 0 ? null : { tanggal: tambahHari(kini.tanggal, (h - hariKe(kini.tanggal) + 7) % 7) }
}
const cariOrang = (q: string, d: DataKelas) => d.anggota.find((o) => o.nim && q.includes(` ${o.panggilan.toLowerCase()} `))
/* kata yang tidak membantu mencari judul materi */
const UMUM = new Set('ada apa yang mana di ke dari untuk buat tentang soal materi slide bahan referensi ppt pdf file link minta cari carikan kasih tolong dong ya yah sih nih kah aku saya kamu kita kelas kuliah matkul bisa boleh mau ingin dan atau ini itu kalau terus gimana bagaimana jelaskan jelasin pengertian definisi rumus kerjakan kerjain buatkan bikinin bikinkan apakah berapa kapan siapa data struktur basis aljabar linier linear matematika diskrit arsitektur organisasi komputer orkom basdat strukdat matdis besok hari'.split(' '))
const kataPenting = (q: string) => q.trim().split(' ').filter((w) => w.length > 2 && !UMUM.has(w))

const TOPIK: [string, RegExp][] = [
  ['ultah', /ulang tahun|hbd| lahir/],
  ['ujian', / uas | uts |ujian/],
  ['makasih', /makasih|terima kasih|thanks| mksh /],
  ['dosen', /dosen/],
  ['sks', / sks /],
  ['pengurus', /ketua (tingkat|kelas)| keti | admin(nya)? |pengurus/],
  ['absen', /absen|jatah| alpa| bolos|(tidak|gak|nggak) hadir|kehadiran/],
  ['voting', /voting| vote| polling/],
  ['tugas', /(tugas|kelompok).*(kapan|kumpul|deadline)|(kapan|kumpul|deadline).*tugas/],
  ['kelompok', /kelompok/],
  ['materi', /materi| slide| ppt | pdf |bahan|referensi/],
  ['lab', / lab |praktikum| modul|studi kasus| video/],
  ['galeri', /galeri| foto| album/],
  ['info', / info(nya)? |pengumuman|pindah|kabar/],
  ['tugas', /tugas|deadline|kumpul| pr |dikerjakan|dikerjain/],
  ['jam', /^ (sekarang )?(jam berapa|hari apa)( sekarang| ini| sekarang ini)? $/],
  ['jadwal', /jadwal|kuliah| kelas | jam |ruang| masuk| kapan |berikut|selanjutnya|matkul| online /],
  ['siapa', /siapa (kamu|namamu)|kamu siapa|asix ai|bisa apa|bantu apa/],
  ['sapa', /^ (halo|hai|hi|hey|hei|assalamu|assalamualaikum|pagi|siang|sore|malam|selamat|p) /],
]

/* ---------- jawaban ---------- */
type Tanya = { q: string; k: Matkul | null; w: Waktu | null; d: DataKelas }

/** Kuliah pertama yang belum mulai, dihitung dari `mulai` hari ke depan. */
function setelah(d: DataKelas, k: Matkul | null, mulai = 0, boleh: (x: Kuliah) => boolean = () => true) {
  for (let n = mulai; n < mulai + 8; n++) {
    const tanggal = tambahHari(d.kini.tanggal, n)
    const x = diHari(d.jadwal, tanggal).find((x) => (!k || x.matkul === k) && boleh(x) && (n > 0 || x.mulai > d.kini.menit))
    if (x) return { x, tanggal }
  }
  return null
}
const adaInfo = (d: DataKelas, k: Matkul, tanggal: string) => (infoUntuk(d.info, k, tanggal, d.kini).length ? ` Cek infonya juga, ada pemberitahuan untuk ${nama(k)}.` : '')
const letak = (x: Kuliah) => (x.online ? ', online' : x.ruang ? ` di ${x.ruang}` : '')

function ujian({ q, k, w, d }: Tanya): Jawaban {
  const { kini } = d
  const buka: [string, string][] = [['Jadwal ujian', '/jadwal']]
  const jenis = / uas /.test(q) ? 'uas' : / uts /.test(q) ? 'uts' : null
  const sebut = jenis ? JENIS_UJIAN[jenis] : 'ujian'
  const semua = d.jadwal.ujian.filter((u) => (!k || u.matkul === k) && (!jenis || u.jenis === jenis))
  if (!semua.length) return { teks: `Jadwal ${sebut}${k ? ` ${nama(k)}` : ''} belum ada.`, buka }
  const akhir = tambahHari(kini.tanggal, 6 - hariKe(kini.tanggal))
  const sisa = sisaUjian({ ...d.jadwal, ujian: semua }, kini)
  const L = !w ? (sisa.length ? sisa : semua) : semua.filter((u) => ('tanggal' in w ? u.tanggal === w.tanggal : w.minggu ? u.tanggal > akhir && u.tanggal <= tambahHari(akhir, 7) : u.tanggal >= kini.tanggal && u.tanggal <= akhir))
  const N = sisa[0]
  const dekat = N ? `${namaUjian(N)} ${sebutHari(N.tanggal, kini.tanggal)} jam ${tulisJam(N.mulai)} di ${N.ruang}` : ''
  const kapan = w ? besar('tanggal' in w ? sebutHari(w.tanggal, kini.tanggal) : w.minggu ? 'minggu depan' : 'minggu ini') : ''
  return {
    teks: !sisa.length && !w ? `Semua ${sebut} sudah selesai.`
      : !L.length ? `${kapan} tidak ada ${sebut}. ${dekat && `Yang paling dekat ${dekat}.`}`.trim()
      : k && L.length === 1 ? `${namaUjian(L[0]!)} ${sebutHari(L[0]!.tanggal, kini.tanggal)} jam ${jam(L[0]!)} di ${L[0]!.ruang}. Jangan lupa kartu ujiannya.`
      : w ? `${kapan} ada ${L.length} ${sebut}. Jangan lupa kartu ujiannya.` : `Masih ada ${L.length} ${sebut}. Yang paling dekat ${dekat}. Jangan lupa kartu ujiannya.`,
    daftar: k && L.length === 1 ? [] : L.map((u) => [`${tulisHari(u.tanggal)}, ${jam(u)}`, `${namaUjian(u)}, ${u.ruang}`]),
    buka,
  }
}

function jadwal({ q, k, w, d }: Tanya): Jawaban {
  const { kini } = d
  const buka: [string, string][] = [['Jadwal', '/jadwal']]
  /* di hari ujian, atau selama jadwal kuliahnya kosong, yang dicari pasti ujiannya */
  if (w && 'tanggal' in w ? d.jadwal.ujian.some((u) => u.tanggal === w.tanggal) : !d.jadwal.kuliah.length && sisaUjian(d.jadwal, kini).length) return ujian({ q, k, w, d })
  if (!d.jadwal.kuliah.length) return { teks: 'Jadwalnya belum diisi super admin.', buka }
  const maju = w && 'tanggal' in w ? selisihHari(kini.tanggal, w.tanggal) : 0
  const N = setelah(d, k, maju > 0 ? maju + 1 : 0)
  const lanjut = N ? `${k ? 'Yang berikutnya' : maju > 0 ? `Setelah itu ada ${nama(N.x.matkul)},` : `Berikutnya ${nama(N.x.matkul)},`} ${sebutHari(N.tanggal, kini.tanggal)} jam ${tulisJam(N.x.mulai)}${letak(N.x)}.${adaInfo(d, N.x.matkul, N.tanggal)}` : ''
  const mingguan = (L: Kuliah[]): [string, string][] => [...L].sort((a, b) => a.hari - b.hari || a.mulai - b.mulai).map((x) => [`${HARI[x.hari]}, ${jam(x)}`, [k ? '' : nama(x.matkul), tempat(x), x.praktikum ? 'praktikum' : ''].filter(Boolean).join(', ')])
  if (w && 'minggu' in w) {
    const L = d.jadwal.kuliah.filter((x) => !k || x.matkul === k)
    return { teks: `${w.minggu ? 'Jadwal minggu depan sama dengan minggu ini, kecuali ada info baru.' : `Ini jadwal minggu ini${k ? ` untuk ${nama(k)}` : ''}.`}`, daftar: mingguan(L), buka }
  }
  if (!w && !k && / online /.test(q)) {
    const L = d.jadwal.kuliah.filter((x) => x.online)
    return { teks: L.length ? `Yang online ${L.length} kali seminggu.` : 'Tidak ada kuliah online di jadwal tetap.', daftar: mingguan(L), buka }
  }
  if (!w && /berikut|selanjutnya|habis ini|setelah ini| nanti /.test(q)) return { teks: lanjut || 'Belum ada kuliah berikutnya.', buka }
  if (k && !w) {
    const L = d.jadwal.kuliah.filter((x) => x.matkul === k)
    return { teks: L.length ? `${nama(k)} ada ${L.length} kali seminggu. ${lanjut}` : `${nama(k)} belum ada di jadwal.`, daftar: mingguan(L), buka: [[nama(k), `/matkul/${k}`]] }
  }
  const tanggal = w ? w.tanggal : kini.tanggal
  const n = selisihHari(kini.tanggal, tanggal)
  const L = diHari(d.jadwal, tanggal).filter((x) => (!k || x.matkul === k) && (!/ online /.test(q) || x.online))
  const kapan = besar(sebutHari(tanggal, kini.tanggal))
  if (!L.length) return { teks: `${kapan} tidak ada ${k ? nama(k) : 'kuliah'}. ${n >= 0 ? lanjut : ''}`.trim(), buka }
  const nanti = L.find((x) => x.mulai > kini.menit)
  return {
    teks: `${kapan} ada ${L.length} kuliah${n > 0 ? `, mulai jam ${tulisJam(L[0]!.mulai)}` : n === 0 && nanti ? `, berikutnya jam ${tulisJam(nanti.mulai)}` : ''}.${L.map((x) => adaInfo(d, x.matkul, tanggal)).join('')}`,
    daftar: L.map((x) => [`${jam(x)}, ${nama(x.matkul)}`, [tempat(x), x.praktikum ? 'praktikum' : '', n === 0 && x.selesai <= kini.menit ? 'sudah selesai' : n === 0 && x.mulai <= kini.menit ? 'sedang berlangsung' : ''].filter(Boolean).join(', ')]),
    buka,
  }
}

const waktuTugas = (t: Tugas) => wita(new Date(t.batas))
function tugas({ k, w, d }: Tanya): Jawaban {
  const { kini } = d
  const buka: [string, string][] = [['Tugas', '/tugas']]
  const semua = d.tugas.filter((t) => !t.selesai && (!k || t.matkul === k)).sort((a, b) => a.batas.localeCompare(b.batas))
  const akhir = tambahHari(kini.tanggal, 6 - hariKe(kini.tanggal))
  const L = semua.filter((t) => {
    if (!w) return true
    const x = waktuTugas(t).tanggal
    return 'tanggal' in w ? x === w.tanggal : w.minggu ? x > akhir && x <= tambahHari(akhir, 7) : x >= kini.tanggal && x <= akhir
  })
  const mk = k ? ` ${nama(k)}` : ''
  if (!L.length) {
    if (!w || !semua.length) return { teks: `Tidak ada tugas${mk} yang belum selesai.`, buka }
    return { teks: `Tidak ada tugas${mk} yang dikumpul ${'tanggal' in w ? sebutHari(w.tanggal, kini.tanggal) : w.minggu ? 'minggu depan' : 'minggu ini'}. Masih ada ${semua.length} tugas lain yang belum selesai.`, buka }
  }
  /* yang paling dekat adalah yang batasnya belum lewat */
  const lewat = (t: Tugas) => Date.parse(t.batas) <= Date.now()
  const t = L.find((x) => !lewat(x)) ?? L.at(-1)!
  const b = waktuTugas(t)
  const kapan = lewat(t) ? 'batasnya sudah lewat' : `dikumpul ${sebutHari(b.tanggal, kini.tanggal)} jam ${tulisJam(b.menit)}`
  return {
    teks: L.length === 1 ? `Ada 1 tugas${mk} yang belum selesai: ${t.nama}, ${kapan}.` : `Ada ${L.length} tugas${mk} yang belum selesai. Yang ${lewat(t) ? 'terakhir' : 'paling dekat'} ${t.nama}, ${kapan}.`,
    daftar: [...L.filter((x) => !lewat(x)), ...L.filter(lewat)].slice(0, 4).map((t) => [t.nama, [nama(t.matkul), lewat(t) ? 'sudah lewat' : `${tulisHari(waktuTugas(t).tanggal)}, ${tulisJam(waktuTugas(t).menit)}`, t.pribadi ? 'pribadi' : ''].filter(Boolean).join(', ')]),
    buka,
  }
}

function absen({ k, d }: Tanya): Jawaban {
  const buka: [string, string][] = [['Absen', '/absen']]
  if (k) {
    const { sisa, pakai } = hitungAbsen(d.absen, k)
    return {
      teks: sisa === null ? `Kamu tercatat tidak hadir ${pakai} kali di ${nama(k)}. Jatahnya belum diisi, jadi sisanya belum bisa kuhitung.`
        : sisa > 0 ? `Jatah tidak hadirmu di ${nama(k)} tinggal ${sisa} kali lagi.`
        : sisa === 0 ? `Jatah tidak hadirmu di ${nama(k)} sudah habis.` : `Kamu sudah lewat ${-sisa} kali di ${nama(k)}. Tanyakan ke dosennya.`,
      buka,
    }
  }
  const L = matkulDi(d.jadwal).aktif.map((k) => ({ k, ...hitungAbsen(d.absen, k) })).sort((a, b) => (a.sisa ?? 99) - (b.sisa ?? 99))
  return {
    teks: L.some((x) => x.sisa !== null) ? 'Ini sisa jatah tidak hadirmu, mulai dari yang paling sedikit.' : 'Jatahnya belum diisi, jadi baru ini yang tercatat.',
    daftar: L.map((x) => [nama(x.k), x.sisa === null ? `Tidak hadir ${x.pakai} kali, jatah belum diisi` : tulisSisa(x.sisa)]),
    buka,
  }
}

function info({ q, k, d }: Tanya): Jawaban {
  const L = d.info.filter((i) => (!k || i.matkul === k) && (!/pindah/.test(q) || /pindah/i.test(i.isi)))
  return {
    teks: L.length ? (L.length === 1 ? 'Ini infonya.' : 'Ini info terbarunya.') : 'Belum ada info tentang itu.',
    daftar: L.slice(0, 3).map((i) => [i.isi, `Dari ${namaPenulis(i.penulis)}, ${sebutHari(wita(new Date(i.dibuat)).tanggal, d.kini.tanggal)}`]),
    buka: [['Info kelas', '/info']],
  }
}

const cocok = (m: Materi, kata: string[]) => kata.some((c) => [m.judul, m.catatan, ...m.berkas.map((f) => f.nama)].join(' ').toLowerCase().includes(c))
const barisMateri = (L: Materi[]): [string, string][] => L.slice(0, 4).map((m) => [m.judul, `${nama(m.matkul)}, dari ${namaPenulis(m.penulis)}`])
function materi({ q, k, d }: Tanya): Jawaban {
  const kata = kataPenting(q)
  const semua = d.materi.filter((m) => !k || m.matkul === k)
  const pas = kata.length ? semua.filter((m) => cocok(m, kata)) : semua
  const L = pas.length ? pas : semua
  const mk = k ? ` ${nama(k)}` : ''
  return {
    teks: !L.length ? `Belum ada materi${mk} yang dibagikan.` : pas.length ? `Ada ${L.length} materi${mk}${kata.length ? ' yang cocok' : ''}.` : `Yang persis itu tidak ada. Ini materi${mk} yang ada.`,
    daftar: barisMateri(L),
    buka: [['Materi', k ? `/materi?mk=${k}` : '/materi']],
  }
}

function lab({ q, k, d }: Tanya): Jawaban {
  const buka: [string, string][] = [['Lab', '/lab']]
  const L = matkulDi(d.jadwal).lab
  if (!L.length) return { teks: 'Semester ini tidak ada mata kuliah yang punya lab.', buka }
  if (k && !L.includes(k)) return { teks: `${nama(k)} tidak punya lab. Yang ada labnya ${gabung(L.map(nama))}.`, buka }
  const M = d.lab.filter((m) => (!k || m.matkul === k) && perluVideo(m).length)
  const n = M.reduce((a, m) => a + perluVideo(m).length, 0)
  const N = setelah(d, k, 0, (x) => x.praktikum)
  const kapan = N && `Praktikum berikutnya ${nama(N.x.matkul)}, ${sebutHari(N.tanggal, d.kini.tanggal)} jam ${tulisJam(N.x.mulai)}${letak(N.x)}.`
  const video = n ? `Ada ${n} studi kasus yang perlu video.` : 'Tidak ada studi kasus yang perlu video.'
  const soalWaktu = / kapan | jam | hari /.test(q) && !!kapan
  return {
    teks: (soalWaktu ? [kapan, video] : [video, kapan]).filter(Boolean).join(' '),
    daftar: soalWaktu ? [] : M.map((m) => [`${nama(m.matkul)}, modul ${m.nomor}`, `Studi kasus ${gabung(perluVideo(m))}. ${batasVideo(m)}`]),
    buka,
  }
}

function kelompok({ k, d }: Tanya): Jawaban {
  const orang = new Map(d.anggota.map((a) => [a.id, a.panggilan]))
  const L = d.kelompok.filter((x) => (!k || x.matkul === k) && x.kelompok.some((g) => g.anggota.includes(d.saya.id)))
  return {
    teks: L.length ? `Kamu masuk ${L.length} kelompok.` : `Kamu belum masuk kelompok${k ? ` ${nama(k)}` : ''}. Tanyakan ke ketua tingkat atau admin.`,
    daftar: L.map((x) => {
      const i = x.kelompok.findIndex((g) => g.anggota.includes(d.saya.id))
      const g = x.kelompok[i]!
      const teman = g.anggota.flatMap((p) => (p !== d.saya.id && orang.get(p)) || [])
      const ketua = g.ketua === d.saya.id ? '. Kamu ketuanya' : g.ketua && orang.has(g.ketua) ? `. Ketuanya ${orang.get(g.ketua)}` : ''
      return [`${x.nama}: kelompok ${i + 1}`, `${teman.length ? `Bersama ${gabung(teman)}` : 'Baru kamu sendiri'}${ketua}`]
    }),
    buka: [['Kelompok', '/kelompok']],
  }
}

function voting({ d }: Tanya): Jawaban {
  const jalan = d.voting.filter((v) => !sudahTutup(v))
  const belum = jalan.filter((v) => !v.pilihanku)
  return {
    teks: belum.length ? `Ada ${belum.length} voting yang belum kamu isi.` : jalan.length ? 'Semua voting yang berjalan sudah kamu isi.' : 'Tidak ada voting yang sedang berjalan.',
    daftar: (belum.length ? belum : jalan).slice(0, 3).map((v) => [v.pertanyaan, batasVoting(v, d.kini)]),
    buka: [['Voting', '/voting']],
  }
}

export const daftarUltah = (anggota: Teman[], kini: Kini) =>
  anggota.flatMap((o) => (o.nim && o.ultah ? [{ o, tanggal: ultahBerikut(o.ultah, kini.tanggal) }] : []))
    .map((x) => ({ ...x, lagi: selisihHari(kini.tanggal, x.tanggal) }))
    .sort((a, b) => a.lagi - b.lagi || a.o.panggilan.localeCompare(b.o.panggilan))
export const tulisLagi = (n: number) => (n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : `${n} hari lagi`)
/** "6 April", tanpa nama harinya. */
export const tanggalUltah = (ultah: string) => `${Number(ultah.slice(3))} ${namaBulan(`2000-${ultah.slice(0, 2)}-01`)}`

function ultah({ q, d }: Tanya): Jawaban {
  const buka: [string, string][] = [['Ulang tahun', '/ultah']]
  const semua = daftarUltah(d.anggota, d.kini)
  const o = cariOrang(q, d)
  if (o) {
    const x = semua.find((x) => x.o.id === o.id)
    return { teks: !x ? `Tanggal lahir ${o.panggilan} belum diisi.` : x.lagi ? `${o.panggilan} ulang tahun ${tanggalUltah(o.ultah!)}, ${tulisLagi(x.lagi).toLowerCase()}.` : `Hari ini ${o.panggilan} ulang tahun. Jangan lupa ucapkan selamat.`, buka }
  }
  const kini = semua.filter((x) => !x.lagi)
  const lain = semua.find((x) => x.lagi)
  return {
    teks: !semua.length ? 'Belum ada tanggal lahir yang diisi.'
      : `${kini.length ? `Hari ini ${gabung(kini.map((x) => x.o.panggilan))} ulang tahun.` : ''}${lain ? ` ${kini.length ? 'Berikutnya' : 'Yang paling dekat'} ${lain.o.panggilan}, ${tulisLagi(lain.lagi).toLowerCase()}.` : ''}`.trim(),
    daftar: semua.slice(0, 3).map((x) => [x.o.panggilan, tanggalUltah(x.o.ultah!)]),
    buka,
  }
}

function dosen({ k, d }: Tanya): Jawaban {
  if (k) return { teks: d.jadwal.dosen[k] ? `Dosen ${nama(k)} adalah ${d.jadwal.dosen[k]}.` : `Nama dosen ${nama(k)} belum diisi.`, buka: [[nama(k), `/matkul/${k}`]] }
  const { semester, aktif } = matkulDi(d.jadwal)
  const L = aktif.filter((k) => d.jadwal.dosen[k])
  return { teks: L.length ? `Ini dosen semester ${semester}.` : 'Nama dosennya belum diisi.', daftar: L.map((k) => [d.jadwal.dosen[k]!, nama(k)]), buka: [['Jadwal', '/jadwal']] }
}

function hari(t: Tanya): Jawaban {
  const { d } = t
  const tanggal = (t.w as { tanggal: string }).tanggal
  const J = jadwal({ ...t, k: null })
  const T = d.tugas.filter((x) => !x.selesai && waktuTugas(x).tanggal === tanggal)
  const U = daftarUltah(d.anggota, d.kini).filter((x) => x.tanggal === tanggal)
  return {
    teks: `${J.teks}${T.length ? ` Ada ${T.length} tugas yang dikumpul.` : ' Tidak ada tugas yang dikumpul.'}${U.length ? ` ${gabung(U.map((x) => x.o.panggilan))} ulang tahun.` : ''}`,
    daftar: [...(J.daftar ?? []), ...T.map((x): [string, string] => [x.nama, `${nama(x.matkul)}, dikumpul jam ${tulisJam(waktuTugas(x).menit)}`])],
    buka: [...(J.buka ?? []), ...(T.length ? ([['Tugas', '/tugas']] as [string, string][]) : [])],
  }
}

const JAWAB: Record<string, (t: Tanya) => Jawaban> = {
  jadwal, ujian, tugas, absen, info, materi, lab, kelompok, voting, ultah, dosen, hari,
  matkul(t) {
    const J = jadwal(t)
    const n = t.d.tugas.filter((x) => !x.selesai && x.matkul === t.k).length
    const m = t.d.materi.filter((x) => x.matkul === t.k).length
    return { ...J, teks: `${J.teks} ${n ? `Ada ${n} tugas yang belum selesai.` : 'Tidak ada tugas yang belum selesai.'} ${m ? `Ada ${m} materi.` : 'Materinya belum ada.'}` }
  },
  jam: ({ d }) => ({ teks: `Sekarang ${tulisHari(d.kini.tanggal)}, jam ${tulisJam(d.kini.menit)} WITA.` }),
  galeri: () => ({ teks: 'Galerinya belum dibuka. Coming soon.' }),
  sks({ k, d }) {
    if (k) return { teks: `${nama(k)} ${MATKUL[k].sks} SKS.` }
    const { semester, aktif } = matkulDi(d.jadwal)
    return { teks: `Totalnya ${jumlahSks(aktif)} SKS di semester ${semester}.`, daftar: aktif.map((k) => [nama(k), `${MATKUL[k].sks} SKS`]) }
  },
  pengurus({ d }) {
    const siapa = (p: Teman['peran']) => d.anggota.filter((a) => a.nim && a.peran === p).map((a) => a.panggilan)
    const [keti, admin] = [siapa('keti'), siapa('admin')]
    return { teks: `${keti.length ? `Ketua tingkat A6 ${gabung(keti)}.` : 'Ketua tingkatnya belum ditentukan di aplikasi.'} ${admin.length ? `Adminnya ${gabung(admin)}.` : 'Adminnya belum ada.'}`, buka: [['Teman sekelas', '/teman']] }
  },
  orang({ q, d }) {
    const o = cariOrang(q, d)!
    return { teks: `${o.nama}, dipanggil ${o.panggilan}. ${o.peran === 'keti' ? 'Ketua tingkat' : o.peran === 'admin' ? 'Admin' : 'Anggota'} kelas A6${o.fokus.length ? `, fokusnya ${gabung(o.fokus)}` : ''}.`, buka: [[`Profil ${o.panggilan}`, o.id === d.saya.id ? '/profil' : `/teman/${o.id}`]] }
  },
  sapa: ({ d }) => ({ teks: `Halo, ${d.saya.panggilan}. Mau tanya soal jadwal, tugas, atau yang lain di kelas?` }),
  makasih: () => ({ teks: 'Sama-sama.' }),
  siapa: () => ({ teks: 'Aku Asix AI, asisten kelas A6. Aku mencari jawaban dari data di aplikasi ini: jadwal, ujian, dosen, tugas, lab, absen, info, materi, kelompok, voting, dan ulang tahun.' }),
}
const BISA_LANJUT = new Set(['jadwal', 'ujian', 'tugas', 'absen', 'materi', 'lab', 'kelompok', 'dosen', 'sks'])

export function jawab(tanya: string, d: DataKelas, topikLalu?: string): Jawaban {
  const q = rapikan(tanya)
  const k = cariMatkul(q, d)
  const w = cariWaktu(q, d.kini)
  const kata = q.trim().split(' ').length
  const pelajaran = / (jelaskan|jelasin|pengertian|definisi|rumus|kerjakan|kerjain|buatkan|bikinin|bikinkan) | apa itu /.test(q)
  const topik = pelajaran ? undefined
    : (TOPIK.find((x) => x[1].test(q))?.[0]
      ?? (topikLalu && BISA_LANJUT.has(topikLalu) && (w || k) && kata < 6 ? topikLalu
        : cariOrang(q, d) ? 'orang' : w ? ('tanggal' in w ? 'hari' : 'jadwal') : k && kata < 4 ? 'matkul' : undefined))
  if (topik) return { ...JAWAB[topik]!({ q, k, w, d }), topik }
  const penting = kataPenting(q)
  const M = penting.length ? d.materi.filter((m) => cocok(m, penting)) : []
  if (M.length || k)
    return {
      teks: `Aku belum bisa menjelaskan pelajaran. ${M.length ? 'Tapi ada materi yang mirip dengan pertanyaanmu.' : 'Coba lihat halaman mata kuliahnya.'}`,
      daftar: barisMateri(M),
      buka: [M.length ? ['Materi', '/materi'] : [nama(k), `/matkul/${k}`]],
    }
  return { teks: 'Aku belum tahu jawabannya. Aku baru bisa menjawab dari data kelas di aplikasi ini. Untuk hal lain, tanya ketua tingkat atau admin.' }
}
