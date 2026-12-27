import { useState, type FocusEvent, type FormEvent } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { MIN_SANDI } from '../../bersama/aturan.ts'
import { IsianSandi, Salah } from '../bagian/dasar.tsx'
import { Gerbang, type Rupa } from '../bagian/Gerbang.tsx'
import { kueri, qSaya } from '../data.ts'
import { api, minta } from '../klien.ts'

/** Maskot melihat NIM diketik, menutup mata untuk kata sandi, dan mengintip kalau sandinya ditampilkan. */
function useRupa(m: { isPending: boolean; isError: boolean; reset: () => void }) {
  const [di, setDi] = useState<'nim' | 'sandi' | null>(null)
  const [lihat, setLihat] = useState(false)
  const rupa: Rupa = m.isPending ? 'tunggu' : m.isError ? 'salah' : di === 'sandi' ? (lihat ? 'intip' : 'tutup') : di === 'nim' ? 'lihat' : 'senang'
  return {
    rupa,
    saatLihat: setLihat,
    form: {
      onFocus: (e: FocusEvent<HTMLFormElement>) => {
        const t = e.target as HTMLElement
        setDi(t.id === 'nim' ? 'nim' : t.closest('.sd') ? 'sandi' : null)
      },
      onBlur: (e: FocusEvent<HTMLFormElement>) => !e.currentTarget.contains(e.relatedTarget) && setDi(null),
      onInput: () => m.isError && m.reset(),
      noValidate: true,
    },
  }
}

export function Masuk() {
  const ke = useNavigate()
  const [nim, setNim] = useState('')
  const m = useMutation({
    mutationFn: (json: { nim: string; sandi: string }) => minta(api.masuk.$post({ json })),
    onSuccess: async () => {
      kueri.clear()
      await ke({ to: '/', replace: true })
    },
  })
  const r = useRupa(m)
  const kirim = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!m.isPending) m.mutate({ nim, sandi: String(new FormData(e.currentTarget).get('sandi')) })
  }
  return (
    <Gerbang rupa={r.rupa} maju={nim.length / 11}>
      <h1>Halo, <mark>anak A6</mark></h1>
      <p className="m mst">Masuk pakai NIM dan kata sandimu.</p>
      <form onSubmit={kirim} {...r.form}>
        <label htmlFor="nim">NIM</label>
        <input id="nim" name="nim" autoComplete="username" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={30} enterKeyHint="next" value={nim} onChange={(e) => setNim(e.target.value)} />
        <IsianSandi id="sandi" label="Kata sandi" autoComplete="current-password" enterKeyHint="go" saatLihat={r.saatLihat} />
        <Salah e={m.error?.message} />
        <button className="kirim" disabled={m.isPending}>{m.isPending ? 'Sebentar...' : 'Masuk'}</button>
      </form>
      <p className="m s gb-lupa">Lupa kata sandi? Hubungi super admin.</p>
    </Gerbang>
  )
}

/** Muncul sekali, tepat setelah masuk dengan kata sandi awal. */
export function SandiPertama() {
  const ke = useNavigate()
  const { data: saya } = useSuspenseQuery(qSaya)
  const m = useMutation({
    mutationFn: (json: { baru: string }) => minta(api.saya['sandi-pertama'].$post({ json })),
    onSuccess: async () => {
      kueri.clear()
      await ke({ to: '/', replace: true })
    },
  })
  const keluar = useMutation({
    mutationFn: () => minta(api.keluar.$post()),
    onSuccess: () => location.replace('/masuk?langsung=1'),
  })
  const r = useRupa(m)
  const kirim = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!m.isPending) m.mutate({ baru: String(new FormData(e.currentTarget).get('baru')) })
  }
  return (
    <Gerbang rupa={r.rupa}>
      <h1>Halo, <mark>{saya.panggilan}</mark></h1>
      <p className="m mst">Sebelum mulai, ganti kata sandi awalmu dengan yang hanya kamu tahu.</p>
      <form onSubmit={kirim} {...r.form}>
        {/* supaya pengelola kata sandi di HP menyimpannya untuk akun yang benar */}
        <input className="vh" type="text" name="username" autoComplete="username" value={saya.nim ?? 'superadmin'} readOnly tabIndex={-1} aria-hidden="true" />
        <IsianSandi id="baru" label="Kata sandi baru" autoComplete="new-password" enterKeyHint="go" placeholder={`Paling sedikit ${MIN_SANDI} karakter`} saatLihat={r.saatLihat} />
        <Salah e={m.error?.message ?? keluar.error?.message} />
        <button className="kirim" disabled={m.isPending}>{m.isPending ? 'Menyimpan...' : 'Simpan dan lanjut'}</button>
      </form>
      <button className="hps ubh" onClick={() => keluar.mutate()}>Keluar</button>
    </Gerbang>
  )
}
