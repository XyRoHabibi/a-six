import type { CSSProperties } from 'react'
import { Kepala, Sirkuit } from '../bagian/dasar.tsx'

export const Galeri = () => (
  <>
    <Kepala ke="/" judul={<h1>Galeri <mark style={{ '--w': 'var(--bi)' } as CSSProperties}>kelas</mark></h1>} />
    <div className="ks glr">
      <span className="ad"><Sirkuit n="aljabar" /><img src="/aset/i-galeri.webp" alt="" /></span>
      <h2>Coming soon</h2>
      <p className="m">Foto dan video kelas nanti ada di sini.</p>
    </div>
  </>
)
