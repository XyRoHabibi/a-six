import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { PotretAvatar, Salah } from '../bagian/dasar.tsx'
import { pesan } from '../bagian/pesan.ts'
import { PilihanAvatar, usePakaiAvatar, usePemakai } from '../bagian/PilihanAvatar.tsx'
import { qSaya } from '../data.ts'

/** Muncul sekali setelah membuat kata sandi. Yang masuk duluan bebas memilih duluan. */
export function PilihAvatar() {
  const ke = useNavigate()
  const { data: saya } = useSuspenseQuery(qSaya)
  const pemakai = usePemakai()
  const [dipilih, setDipilih] = useState<number | null>(null)
  const m = usePakaiAvatar(async () => {
    await ke({ to: '/', replace: true })
    pesan('Avatarmu sudah dipasang')
  })
  /* bisa saja keburu diambil teman saat masih menimbang */
  const diambil = dipilih !== null && !m.isPending && !m.isSuccess ? pemakai(dipilih) : undefined
  const kini = diambil ? null : dipilih
  return (
    <div className="pav">
      <header>
        <h1>Pilih <mark>avatarmu</mark></h1>
        <p className="m">Satu gaya hanya untuk satu orang, siapa cepat dia dapat. Nanti masih bisa diganti di Profil.</p>
      </header>
      <section className="pr0"><PotretAvatar key={kini} a={kini} nama={saya.panggilan} /></section>
      <PilihanAvatar pemakai={pemakai} dipilih={kini} tanda="Dipilih" kunci={m.isPending} pilih={(i) => { m.reset(); setDipilih(i) }} />
      <footer>
        <Salah e={diambil ? `Yang tadi baru saja diambil ${diambil}. Pilih yang lain.` : m.error?.message} />
        <button className="kirim" disabled={kini === null || m.isPending} onClick={() => kini !== null && m.mutate(kini)}>
          {m.isPending ? 'Memasang...' : kini === null ? 'Pilih salah satu dulu' : 'Pakai avatar ini'}
        </button>
      </footer>
    </div>
  )
}
