import { useState, type CSSProperties } from 'react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { isianModul, gambarMatkul, MATKUL, pengurus, STATUS_LAB, STATUS_LAB_PENDEK, type Matkul } from '../../bersama/aturan.ts'
import { tulisJam, wita } from '../../bersama/waktu.ts'
import { Hapus, Hitung, Ikon, Kepala, Lembar, Salah, Sirkuit } from '../bagian/dasar.tsx'
import { Lonceng } from '../bagian/info.tsx'
import { opsiMatkul, useMatkul } from '../bagian/kuliah.tsx'
import { JAM_BATAS, Pilihan, PilihJam, PilihTanggal } from '../bagian/Pilih.tsx'
import { batasVideo, gabung, jumlahVideo, perluVideo } from '../bagian/lab.tsx'
import { pesan } from '../bagian/pesan.ts'
import { kueri, qLab, qSaya, type Modul } from '../data.ts'
import { api, minta } from '../klien.ts'

const beres = (s: number) => s === 1 || s === 3

export function Lab() {
  const { data: saya } = useSuspenseQuery(qSaya)
  const { data: semua } = useSuspenseQuery(qLab)
  const [saring, setSaring] = useState<Matkul | null>(null)
  const [buka, setBuka] = useState<{ id: string; kasus: number } | null>(null)
  const [ubah, setUbah] = useState<string | null>(null)
  const n = jumlahVideo(semua)
  const kelola = !saya.nim
  const urus = pengurus(saya.peran)
  const { semester, lab } = useMatkul()
  const matkul = [...new Set(semua.map((m) => m.matkul))]
  const tampil = semua.filter((m) => !saring || m.matkul === saring)
  const dibuka = semua.find((m) => m.id === buka?.id)
  const judul = <h1>Lab <mark style={{ '--w': 'var(--hi)' } as CSSProperties}>{lab.length === 1 ? MATKUL[lab[0]!].pendek : `semester ${semester}`}</mark></h1>
  const tanda = useMutation({
    mutationFn: (t: { id: string; kasus: number; status: number }) => minta(api.lab[':id'][':kasus'].$put({ param: { id: t.id, kasus: String(t.kasus) }, json: { status: t.status } })),
    /* langsung berubah di layar; dikembalikan kalau gagal tersimpan */
    onMutate: async (t) => {
      await kueri.cancelQueries({ queryKey: qLab.queryKey })
      const lama = kueri.getQueryData(qLab.queryKey)
      kueri.setQueryData(qLab.queryKey, (l) => l?.map((m) => (m.id === t.id ? { ...m, tanda: m.tanda.map((s, i) => (i === t.kasus - 1 ? t.status : s)) } : m)))
      setBuka(null)
      pesan(`Studi kasus ${t.kasus}: ${STATUS_LAB[t.status]!.toLowerCase()}`)
      return lama
    },
    onError: (e, _, lama) => {
      kueri.setQueryData(qLab.queryKey, lama)
      pesan(e.message)
    },
    onSettled: () => kueri.invalidateQueries({ queryKey: qLab.queryKey }),
  })
  return (
    <>
      {kelola ? <Kepala ke="/panel" judul={judul} /> : <div className="jd">{judul}<Lonceng /></div>}
      {!kelola && semua.length > 0 && (
        <section className={n ? 'ls' : 'ls ok'}>
          <Sirkuit n={n ? 'diskrit' : 'orkom'} />
          <img src={`/aset/${n ? 'video' : 'tidur'}.webp`} alt="" />
          <div><h2>{n ? `${n} studi kasus perlu video` : 'Tidak ada video yang tersisa'}</h2><p>Ketuk nomornya untuk mengubah status.</p></div>
        </section>
      )}
      {matkul.length > 1 && (
        <div className="fr">
          {[null, ...matkul].map((k) => <button key={k ?? 'semua'} aria-pressed={saring === k} onClick={() => setSaring(k)}>{k ? MATKUL[k].pendek : 'Semua'}</button>)}
        </div>
      )}
      {urus && lab.length > 0 && <button className="rw ctn ksg tb tbl" onClick={() => setUbah('baru')}><span><h3>Tambah modul</h3></span><Ikon n="tambah" /></button>}
      <div className="lbd">
        {tampil.map((m) => {
          const v = perluVideo(m)
          const b = m.tanda.filter(beres).length
          return (
            <article key={m.id} className={`md ${MATKUL[m.matkul].gaya}`}>
              <header>
                <span className={`ad th ${MATKUL[m.matkul].gaya}`}><img src={gambarMatkul(m.matkul)} alt="" /></span>
                <div>
                  <h3>Modul {m.nomor}: {m.judul}</h3>
                  <p className="m s">{lab.length > 1 && `${MATKUL[m.matkul].pendek}, `}{kelola ? `${m.jumlah} studi kasus` : `${b} dari ${m.jumlah} beres`}</p>
                  {!kelola && <div className="pr"><i style={{ width: `${(b / m.jumlah) * 100}%` }} /></div>}
                </div>
                {urus && <button className="mu0" onClick={() => setUbah(m.id)} aria-label={`Ubah modul ${m.nomor}`}>Ubah</button>}
              </header>
              {!kelola && (
                <div className="no">
                  {m.tanda.map((s, i) => (
                    <button key={i} className={`s${s}`} onClick={() => setBuka({ id: m.id, kasus: i + 1 })} aria-label={`Studi kasus ${i + 1}, ${STATUS_LAB[s]!.toLowerCase()}`}><b>{i + 1}</b>{STATUS_LAB_PENDEK[s]}</button>
                  ))}
                </div>
              )}
              {(v.length > 0 || kelola) && (
                <div className="bw"><p className="s">{!kelola && <><b style={{ fontWeight: 700 }}>Studi kasus {gabung(v)} perlu video</b><br /></>}<span className="m">{batasVideo(m)}</span></p></div>
              )}
            </article>
          )
        })}
      </div>
      {!semua.length && (
        <div className="ks">
          <span className="ad"><Sirkuit n="aljabar" /><img src="/aset/tidur.webp" alt="" /></span>
          <h2>{lab.length ? 'Belum ada modul' : 'Tidak ada lab'}</h2><p className="m">{lab.length ? 'Modul lab dari ketua tingkat dan admin muncul di sini.' : `Tidak ada mata kuliah semester ${semester} yang punya lab.`}</p>
        </div>
      )}
      {buka && dibuka && (
        <Lembar judul={`Studi kasus ${buka.kasus}`} tutup={() => setBuka(null)}>
          <p className="m" style={{ margin: '-6px 0 12px' }}>{MATKUL[dibuka.matkul].pendek}, modul {dibuka.nomor}: {dibuka.judul}</p>
          {STATUS_LAB.map((l, i) => (
            <button key={l} className="pil" aria-pressed={dibuka.tanda[buka.kasus - 1] === i} onClick={() => tanda.mutate({ ...buka, status: i })}><i className={`tt s${i}`} />{l}</button>
          ))}
        </Lembar>
      )}
      {ubah && (ubah === 'baru' || semua.some((m) => m.id === ubah)) && <UbahModul key={ubah} m={semua.find((m) => m.id === ubah)} semua={semua} lab={lab} tutup={() => setUbah(null)} />}
    </>
  )
}

function UbahModul({ m, semua, lab, tutup }: { m?: Modul; semua: Modul[]; lab: Matkul[]; tutup: () => void }) {
  const batas = m?.batasVideo ? wita(new Date(m.batasVideo)) : null
  const [s, setS] = useState({
    matkul: m?.matkul ?? (lab.length === 1 ? lab[0]! : ('' as Matkul | '')),
    nomor: String(m?.nomor ?? Math.min(30, Math.max(0, ...semua.map((x) => x.nomor)) + 1)),
    judul: m?.judul ?? '', jumlah: m?.jumlah ?? 5, tanggal: batas?.tanggal ?? '', jam: batas ? tulisJam(batas.menit, ':') : '23:59',
  })
  const ganti = (b: Partial<typeof s>) => { setS({ ...s, ...b }); simpan.reset() }
  const beres = async (kata: string) => {
    await kueri.invalidateQueries({ queryKey: qLab.queryKey })
    tutup()
    pesan(kata)
  }
  const simpan = useMutation({
    mutationFn: () => {
      const h = isianModul.safeParse({ ...s, nomor: /^\d+$/.test(s.nomor) ? Number(s.nomor) : null, tanggal: s.tanggal || null })
      if (!h.success) throw new Error(h.error.issues[0]!.message)
      return minta(api.lab[':id'].$put({ param: { id: m?.id ?? 'baru' }, json: h.data }))
    },
    onSuccess: () => beres(m ? 'Modul diubah' : 'Modul ditambahkan'),
  })
  const buang = useMutation({ mutationFn: () => minta(api.lab[':id'].$delete({ param: { id: m!.id } })), onSuccess: () => beres('Modul dihapus') })
  const sibuk = simpan.isPending || buang.isPending
  return (
    <Lembar judul={m ? 'Ubah modul' : 'Modul baru'} tutup={tutup}>
      <form className="isi" noValidate onSubmit={(e) => { e.preventDefault(); simpan.mutate() }}>
        {lab.length > 1 && (
          <>
            <label htmlFor="dk">Mata kuliah</label>
            <Pilihan id="dk" judul="Mata kuliah" kosong="Pilih mata kuliah" nilai={s.matkul} ubah={(matkul) => ganti({ matkul })} opsi={lab.map(opsiMatkul)} />
          </>
        )}
        <div className="wk w3">
          <div><label htmlFor="dn">Nomor</label><input id="dn" inputMode="numeric" maxLength={2} autoComplete="off" value={s.nomor} onChange={(e) => ganti({ nomor: e.target.value })} /></div>
          <div><label htmlFor="dj">Judul modul</label><input id="dj" maxLength={40} autoComplete="off" placeholder="Misalnya: Relasi tabel" value={s.judul} onChange={(e) => ganti({ judul: e.target.value })} /></div>
        </div>
        <p className="la">Jumlah studi kasus</p>
        <Hitung nilai={s.jumlah} min={1} maks={15} ubah={(jumlah) => ganti({ jumlah })} />
        <div className="wk">
          <div><label htmlFor="dw">Batas video <span className="m">(boleh kosong)</span></label><PilihTanggal bolehKosong id="dw" judul="Batas video" nilai={s.tanggal} ubah={(tanggal) => ganti({ tanggal })} /></div>
          <div><label htmlFor="dt">Jam</label><PilihJam id="dt" judul="Jam batas video" cepat={JAM_BATAS} nilai={s.jam} ubah={(jam) => ganti({ jam })} /></div>
        </div>
        <Salah e={(simpan.error ?? buang.error)?.message} />
        <button className="kirim" disabled={sibuk}>{simpan.isPending ? 'Menyimpan...' : m ? 'Simpan' : 'Bagikan ke sekelas'}</button>
        {m && <Hapus sibuk={sibuk} jalan={() => buang.mutate()} yakin="Ketuk sekali lagi, tanda teman-teman ikut hilang">Hapus modul</Hapus>}
      </form>
    </Lembar>
  )
}
