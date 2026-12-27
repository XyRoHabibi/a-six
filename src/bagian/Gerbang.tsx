/* Halaman depan: poster A-SIX dengan maskot yang bereaksi pada isian di sebelahnya. */
import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { warnaBilah } from './tema.ts'

/** Yang sedang dilakukan maskot. */
export type Rupa = 'senang' | 'lihat' | 'tutup' | 'intip' | 'salah' | 'tunggu'
const POSE = { berdiri: 'asix-berdiri', tutup: 'asix-tutup', intip: 'asix-intip' } as const
const pose = (r: Rupa): keyof typeof POSE => (r === 'tutup' || r === 'intip' ? r : 'berdiri')

const JALUR = {
  kiri: ['M0 70H64L96 102V150', 'M0 106H40L66 132V196', 'M0 330H52L92 370V470'],
  kanan: ['M200 40H138L112 66V104', 'M200 78H160L136 102V168', 'M200 300H150L108 342V470'],
}
const UJUNG = { kiri: [[96, 160], [66, 206]], kanan: [[112, 114], [136, 178]] }
const Jalur = ({ sisi }: { sisi: keyof typeof JALUR }) => (
  <svg className={`gb-jalur ${sisi}`} viewBox="0 0 200 470">
    {JALUR[sisi].map((d) => <path key={d} d={d} />)}
    {UJUNG[sisi].map(([x, y]) => <circle key={y} cx={x} cy={y} r="9" />)}
    {JALUR[sisi].map((d, i) => <path key={d} className="alir" pathLength={100} d={d} style={{ animationDelay: `${i * 1.3 + (sisi === 'kiri' ? 0 : 0.7)}s` }} />)}
  </svg>
)

/** `maju` 0 sampai 1: seberapa jauh orang sudah mengetik, supaya matanya mengikuti. */
export function Gerbang({ rupa, maju = 0, children }: { rupa: Rupa; maju?: number; children: ReactNode }) {
  useEffect(() => {
    warnaBilah('#eb965f')
    return () => warnaBilah()
  }, [])
  return (
    <div className="gb">
      <div className="gb-adegan" aria-hidden="true">
        <Jalur sisi="kiri" />
        <Jalur sisi="kanan" />
        <b className="gb-nama">A-SIX</b>
        <div className={`gb-maskot ${rupa}`} style={{ '--maju': Math.min(1, maju) } as CSSProperties}>
          {Object.entries(POSE).map(([k, f]) => <img key={k} className={k === pose(rupa) ? 'ada' : ''} src={`/aset/${f}.webp`} alt="" />)}
          <svg viewBox="0 0 640 640">
            <g className="lengkung"><path d="M267.600 321.400A15.400 15.400 0 0 1 298.400 322.500" /><path d="M340.400 324.700A15.300 15.300 0 0 1 370.800 326" /></g>
            <g className="bulat"><ellipse cx="283" cy="317" rx="12" ry="16" /><ellipse cx="355.600" cy="320" rx="12" ry="16" /></g>
            <g className="silang"><path d="M271 304l24 25M295 305l-24 23M344 307l24 25M368 308l-24 23" /></g>
            <path className="senyum" d="M299.500 339A18.800 18.800 0 0 0 336.900 341" />
            <path className="murung" d="M301 354A18.800 18.800 0 0 1 336 356" />
          </svg>
        </div>
        <p className="gb-semboyan"><span>Defined by Code,</span> United by Soul</p>
      </div>
      <section className="gb-isi"><div>{children}</div></section>
    </div>
  )
}
