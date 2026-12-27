import { useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from '@tanstack/react-router'
import { NAMA_PERAN, type Peran } from '../../bersama/aturan.ts'
import { Avatar, Kepala } from '../bagian/dasar.tsx'
import { IsiProfil } from '../bagian/IsiProfil.tsx'
import { qAnggota, qSaya } from '../data.ts'

const URUT: Record<Peran, number> = { keti: 0, admin: 1, super_admin: 2, anggota: 2 }

export function Teman() {
  const ke = useNavigate()
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qAnggota)
  const kelas = semua.filter((a) => a.nim).sort((a, b) => URUT[a.peran] - URUT[b.peran] || a.panggilan.localeCompare(b.panggilan))
  return (
    <>
      <Kepala ke="/" judul={<h1>Teman <mark>sekelas</mark></h1>} />
      <div className="gt">
        {kelas.map((a) => (
          <button key={a.id} onClick={() => ke({ to: '/teman/$id', params: { id: a.id } })} aria-label={`${a.nama}, ${NAMA_PERAN[a.peran]}`}>
            <Avatar a={a.avatar} nama={a.panggilan} besar />
            <b>{a.panggilan}</b>
            <span className="m">{a.id === saya.id ? 'Kamu' : a.peran === 'anggota' ? (a.fokus[0] ?? 'Anggota') : NAMA_PERAN[a.peran]}</span>
          </button>
        ))}
      </div>
    </>
  )
}

export function Orang() {
  const { id } = useParams({ strict: false })
  const { data: semua } = useSuspenseQuery(qAnggota)
  const a = semua.find((x) => x.id === id)
  return (
    <>
      <Kepala ke="/teman" judul={<h2>Profil teman</h2>} />
      {a ? <IsiProfil p={{ ...a, lahir: a.ultah }} /> : <p className="tunggu">Profil ini tidak ditemukan.</p>}
    </>
  )
}
