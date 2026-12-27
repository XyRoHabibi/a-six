/* Pemilih milik aplikasi sendiri untuk daftar, tanggal, dan jam. Semuanya terbuka sebagai lembar di atas formulir. */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type TouchEvent } from 'react'
import { bacaJam, BULAN, HARI, hariKe, selisihHari, tambahHari, tulisJam, wita } from '../../bersama/waktu.ts'
import { IKON } from './gambar.ts'
import { Ikon, Lembar } from './dasar.tsx'

/** Tombol yang tampak seperti isian; diketuk untuk membuka pemilihnya. */
function Isian({ id, judul, tulisan, kosong, ikon, buka }: { id: string; judul: string; tulisan?: string; kosong: string; ikon: keyof typeof IKON; buka: () => void }) {
  return (
    <button type="button" id={id} className="isian" aria-haspopup="dialog" aria-label={`${judul}: ${tulisan ?? kosong}`} onClick={buka}>
      <span className={tulisan ? undefined : 'm'}>{tulisan ?? kosong}</span>
      <Ikon n={ikon} />
    </button>
  )
}

export type Opsi<T extends string> = { v: T; n: string; ket?: string; depan?: ReactNode }
/** Pengganti <select>. */
export function Pilihan<T extends string>({ id, judul, nilai, ubah, opsi, kosong = 'Pilih' }: { id: string; judul: string; nilai: T; ubah: (v: T) => void; opsi: Opsi<T>[]; kosong?: string }) {
  const [buka, setBuka] = useState(false)
  const o = opsi.find((x) => x.v === nilai)
  return (
    <>
      <Isian id={id} judul={judul} tulisan={o && (o.ket ? `${o.n}, ${o.ket}` : o.n)} kosong={kosong} ikon="bawah" buka={() => setBuka(true)} />
      {buka && (
        <Lembar judul={judul} tutup={() => setBuka(false)}>
          <Daftar judul={judul} opsi={opsi} nilai={nilai} pilih={(v) => { ubah(v); setBuka(false) }} />
        </Lembar>
      )}
    </>
  )
}
function Daftar<T extends string>({ judul, opsi, nilai, pilih }: { judul: string; opsi: Opsi<T>[]; nilai: T; pilih: (v: T) => void }) {
  const r = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { r.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }) }, [])
  return (
    <div className="ops" role="group" aria-label={judul} ref={r}>
      {opsi.map((o) => (
        <button key={o.v} type="button" aria-pressed={o.v === nilai} onClick={() => pilih(o.v)}>
          {o.depan}
          <span>{o.n}{o.ket && <small>{o.ket}</small>}</span>
          {o.v === nilai && <Ikon n="centang" />}
        </button>
      ))}
    </div>
  )
}

/* ---------- tanggal ---------- */
const nol = (n: number) => String(n).padStart(2, '0')
const bulanDari = (t: string) => t.slice(0, 7)
const geserBulan = (b: string, n: number) => {
  const x = Number(b.slice(0, 4)) * 12 + Number(b.slice(5)) - 1 + n
  return `${Math.floor(x / 12)}-${nol((x % 12) + 1)}`
}
const namaBulan = (b: string) => `${BULAN[Number(b.slice(5)) - 1]} ${b.slice(0, 4)}`
/** "Kamis, 7 Jan", atau "Rab, 12 Agu 2027" kalau jaraknya jauh sehingga tahunnya perlu disebut. */
const ringkas = (t: string, kini: string) => {
  const hari = HARI[hariKe(t)]!
  const s = `${Number(t.slice(8))} ${BULAN[Number(t.slice(5, 7)) - 1]!.slice(0, 3)}`
  return t.slice(0, 4) === kini.slice(0, 4) || Math.abs(selisihHari(kini, t)) < 150 ? `${hari}, ${s}` : `${hari.slice(0, 3)}, ${s} ${t.slice(0, 4)}`
}

type IsiTanggal = { nilai: string; ubah: (t: string) => void; min?: string; maks?: string; bolehKosong?: boolean; lahir?: boolean }
/** Pengganti <input type="date">. `lahir` mulai dari memilih tahun. */
export function PilihTanggal({ id, judul, ...p }: IsiTanggal & { id: string; judul: string }) {
  const [buka, setBuka] = useState(false)
  const kini = wita().tanggal
  const tulisan = !p.nilai ? undefined : p.lahir ? `${Number(p.nilai.slice(8))} ${namaBulan(bulanDari(p.nilai))}` : ringkas(p.nilai, kini)
  return (
    <>
      <Isian id={id} judul={judul} tulisan={tulisan} kosong="Pilih tanggal" ikon="jadwal" buka={() => setBuka(true)} />
      {buka && (
        <Lembar judul={judul} tutup={() => setBuka(false)}>
          <Kalender {...p} kini={kini} ubah={(t) => { p.ubah(t); setBuka(false) }} />
        </Lembar>
      )}
    </>
  )
}
function Kalender({ nilai, ubah, min = '2020-01-01', maks = '2035-12-31', bolehKosong, lahir, kini }: IsiTanggal & { kini: string }) {
  const jepit = (t: string) => (t < min ? min : t > maks ? maks : t)
  const awal = nilai || jepit(lahir ? `${Number(kini.slice(0, 4)) - 18}-01-01` : kini)
  const [bulan, setBulan] = useState(bulanDari(awal))
  const [cara, setCara] = useState<'hari' | 'bulan' | 'tahun'>(lahir && !nilai ? 'tahun' : 'hari')
  /* tanggal yang sedang disorot tombol panah papan ketik */
  const [sorot, setSorot] = useState(awal)
  const pindah = useRef(false)
  const wadah = useRef<HTMLDivElement>(null)
  const sentuh = useRef<{ x: number; y: number } | null>(null)
  const tahun = bulan.slice(0, 4)

  useEffect(() => {
    if (pindah.current) wadah.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
    pindah.current = false
  }, [sorot])
  useLayoutEffect(() => {
    if (cara === 'tahun') wadah.current?.querySelector('.kini')?.scrollIntoView({ block: 'center' })
  }, [cara])

  const langkah = cara === 'hari' ? 1 : 12
  const bisa = (n: number) => {
    const b = geserBulan(bulan, n * langkah)
    return cara === 'hari' ? b >= bulanDari(min) && b <= bulanDari(maks) : b.slice(0, 4) >= min.slice(0, 4) && b.slice(0, 4) <= maks.slice(0, 4)
  }
  const geser = (n: number) => bisa(n) && setBulan(geserBulan(bulan, n * langkah))
  const panah = (e: KeyboardEvent) => {
    const n = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key]
    if (!n) return
    e.preventDefault()
    const t = jepit(tambahHari(sorot, n))
    pindah.current = true
    setSorot(t)
    setBulan(bulanDari(t))
  }
  const usap = (e: TouchEvent) => {
    const a = sentuh.current
    sentuh.current = null
    if (!a) return
    const dx = e.changedTouches[0]!.clientX - a.x
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(e.changedTouches[0]!.clientY - a.y)) geser(dx < 0 ? 1 : -1)
  }

  const pertama = `${bulan}-01`
  const jumlah = Number(tambahHari(`${geserBulan(bulan, 1)}-01`, -1).slice(8))
  const hari = Array.from({ length: jumlah }, (_, i) => `${bulan}-${nol(i + 1)}`)
  const tab = hari.includes(sorot) ? sorot : hari.find((t) => t >= min && t <= maks)
  const cepat = lahir ? [] : [['Kemarin', -1], ['Hari ini', 0], ['Besok', 1], ['Minggu depan', 7]].map(([n, h]) => [n as string, tambahHari(kini, h as number)] as const)
    .filter(([n, t]) => t >= min && t <= maks && (n !== 'Kemarin' || maks === kini))
  return (
    <div className="kal">
      <div className="kal-atas">
        <button type="button" className="kal-j" onClick={() => setCara(cara === 'hari' ? 'bulan' : cara === 'bulan' ? 'tahun' : 'hari')} aria-label={cara === 'hari' ? `${namaBulan(bulan)}, pilih bulan` : cara === 'bulan' ? `${tahun}, pilih tahun` : 'Kembali ke tanggal'}>
          <b aria-live="polite">{cara === 'hari' ? namaBulan(bulan) : cara === 'bulan' ? tahun : 'Pilih tahun'}</b><Ikon n="bawah" />
        </button>
        {cara !== 'tahun' && (
          <>
            <button type="button" className="bul" disabled={!bisa(-1)} onClick={() => geser(-1)} aria-label={cara === 'hari' ? 'Bulan sebelumnya' : 'Tahun sebelumnya'}><Ikon n="kiri" /></button>
            <button type="button" className="bul" disabled={!bisa(1)} onClick={() => geser(1)} aria-label={cara === 'hari' ? 'Bulan berikutnya' : 'Tahun berikutnya'}><Ikon n="maju" /></button>
          </>
        )}
      </div>
      <div ref={wadah}>
        {cara === 'hari' && (
          <div onKeyDown={panah} onTouchStart={(e) => { sentuh.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY } }} onTouchEnd={usap}>
            <div className="kal-h" aria-hidden="true">{HARI.map((h) => <span key={h}>{h.slice(0, 3)}</span>)}</div>
            <div className="kal-t" key={bulan}>
              {hari.map((t, i) => (
                <button key={t} type="button" disabled={t < min || t > maks} tabIndex={t === tab ? 0 : -1} aria-pressed={t === nilai} aria-current={t === kini ? 'date' : undefined}
                  aria-label={`${HARI[hariKe(t)]}, ${i + 1} ${namaBulan(bulan)}`} style={i ? undefined : { gridColumnStart: hariKe(pertama) + 1 }} onClick={() => ubah(t)}>
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
        )}
        {cara === 'bulan' && (
          <div className="kal-b">
            {BULAN.map((n, i) => {
              const b = `${tahun}-${nol(i + 1)}`
              return <button key={n} type="button" disabled={b < bulanDari(min) || b > bulanDari(maks)} aria-pressed={b === bulan} aria-label={n} onClick={() => { setBulan(b); setCara('hari') }}>{n.slice(0, 3)}</button>
            })}
          </div>
        )}
        {cara === 'tahun' && (
          <div className="kal-b kal-y">
            {Array.from({ length: Number(maks.slice(0, 4)) - Number(min.slice(0, 4)) + 1 }, (_, i) => String(Number(min.slice(0, 4)) + i)).map((y) => (
              <button key={y} type="button" className={y === tahun ? 'kini' : undefined} aria-pressed={y === nilai.slice(0, 4)} onClick={() => { setBulan(`${y}-${bulan.slice(5)}`); setCara('bulan') }}>{y}</button>
            ))}
          </div>
        )}
      </div>
      {cara === 'hari' && (cepat.length > 0 || (bolehKosong && nilai)) && (
        <div className="cp">
          {cepat.map(([n, t]) => <button key={n} type="button" aria-pressed={t === nilai} onClick={() => ubah(t)}>{n}</button>)}
          {bolehKosong && nilai && <button type="button" onClick={() => ubah('')}>Kosongkan</button>}
        </div>
      )}
    </div>
  )
}

/* ---------- jam ---------- */
const TINGGI = 48
const jamTitik = (v: string) => v.replace(':', '.')
/** Jam yang sering dipakai, supaya cukup sekali ketuk. */
export const JAM_BATAS = ['08:00', '12:00', '17:00', '23:59']
export const JAM_KULIAH = ['07:00', '08:00', '10:00', '13:00', '15:30']
/** Jam selesai untuk 2, 3, dan 4 SKS (50 menit per SKS) sejak jam mulainya. */
export const jamSelesai = (mulai: string) => {
  const m = bacaJam(mulai)
  return m === null ? ['09:40', '12:00', '15:00', '17:30'] : [100, 150, 200].filter((n) => m + n < 1440).map((n) => tulisJam(m + n, ':'))
}

/** Pengganti <input type="time">, nilainya tetap "HH:MM". Saat masih kosong, rodanya mulai dari `cepat` yang pertama. */
export function PilihJam({ id, judul, nilai, ubah, cepat }: { id: string; judul: string; nilai: string; ubah: (v: string) => void; cepat: string[] }) {
  const [buka, setBuka] = useState(false)
  return (
    <>
      <Isian id={id} judul={judul} tulisan={nilai ? jamTitik(nilai) : undefined} kosong="Jam" ikon="jam" buka={() => setBuka(true)} />
      {buka && (
        <Lembar judul={judul} tutup={() => setBuka(false)}>
          <RodaJam awal={nilai || cepat[0] || '08:00'} cepat={cepat} ubah={(v) => { ubah(v); setBuka(false) }} />
        </Lembar>
      )}
    </>
  )
}
function RodaJam({ awal, cepat, ubah }: { awal: string; cepat: string[]; ubah: (v: string) => void }) {
  const [j, setJ] = useState(Number(awal.slice(0, 2)))
  const [m, setM] = useState(Number(awal.slice(3)))
  const v = tulisJam(j * 60 + m, ':')
  return (
    <>
      <div className="roda">
        <Roda nama="Jam" banyak={24} nilai={j} ubah={setJ} />
        <b aria-hidden="true">.</b>
        <Roda nama="Menit" banyak={60} nilai={m} ubah={setM} />
      </div>
      <div className="cp">
        {cepat.map((c) => <button key={c} type="button" aria-pressed={c === v} onClick={() => ubah(c)}>{jamTitik(c)}</button>)}
      </div>
      <button type="button" className="kirim" onClick={() => ubah(v)}>Pakai jam {jamTitik(v)}</button>
    </>
  )
}
/* isinya diulang beberapa kali supaya rodanya berputar terus: sesudah 23 kembali ke 00 */
const ULANG = 5
function Roda({ nama, banyak, nilai, ubah }: { nama: string; banyak: number; nilai: number; ubah: (n: number) => void }) {
  const r = useRef<HTMLDivElement>(null)
  const diam = useRef(0)
  const ketik = useRef({ teks: '', saat: 0 })
  const tengah = banyak * Math.floor(ULANG / 2)
  useLayoutEffect(() => {
    r.current!.scrollTop = (tengah + nilai) * TINGGI
    return () => clearTimeout(diam.current)
  }, [])
  const baris = () => Math.round(r.current!.scrollTop / TINGGI)
  const ke = (i: number, halus: boolean) =>
    r.current!.scrollTo({ top: i * TINGGI, behavior: halus && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' })
  const gulir = () => {
    const n = baris() % banyak
    if (n !== nilai) ubah(n)
    /* setelah berhenti, dikembalikan ke ulangan tengah tanpa terlihat */
    clearTimeout(diam.current)
    diam.current = window.setTimeout(() => {
      const el = r.current!
      const geser = tengah + (baris() % banyak) - baris()
      if (geser && Math.abs(el.scrollTop % TINGGI) < 1) el.scrollTop += geser * TINGGI
    }, 160)
  }
  const tombol = (e: KeyboardEvent) => {
    const n = ({ ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 } as Record<string, number>)[e.key]
    if (n) { e.preventDefault(); return ke(baris() + n, false) }
    if (!/^\d$/.test(e.key)) return
    /* dua angka yang diketik berurutan dibaca sebagai satu bilangan */
    const k = ketik.current
    const teks = e.timeStamp - k.saat < 1200 && k.teks.length === 1 ? k.teks + e.key : e.key
    ketik.current = { teks, saat: e.timeStamp }
    if (Number(teks) < banyak) ke(tengah + Number(teks), false)
  }
  return (
    <div className="rd" ref={r} role="spinbutton" tabIndex={0} aria-label={nama} aria-valuemin={0} aria-valuemax={banyak - 1} aria-valuenow={nilai} aria-valuetext={nol(nilai)} onKeyDown={tombol} onScroll={gulir}>
      {Array.from({ length: banyak * ULANG }, (_, i) => <span key={i} className={i % banyak === nilai ? 'pas' : undefined} onClick={() => ke(i, true)}>{nol(i % banyak)}</span>)}
    </div>
  )
}
