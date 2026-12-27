/* Notifikasi ke aplikasi Android (folder apk/) lewat Firebase. Tanpa FIREBASE_KUNCI, bagian ini mati dan yang lain tetap jalan. */
import { createSign } from 'node:crypto'

type Kunci = { project_id: string; client_email: string; private_key: string }
function baca(isi: string | undefined): Kunci | null {
  if (!isi) return null
  try {
    const k = JSON.parse(isi) as Partial<Kunci>
    if (k.project_id && k.client_email && k.private_key) return k as Kunci
  } catch { /* dilaporkan di bawah */ }
  console.error('FIREBASE_KUNCI tidak bisa dibaca. Isinya harus seluruh isi file kunci akun layanan.')
  return null
}
const kunci = baca(process.env.FIREBASE_KUNCI)
export const adaFirebase = kunci !== null

const MASUK = 'https://oauth2.googleapis.com/token'
let izin: { nilai: Promise<string>; sampai: number } | null = null
/** Tanda masuk ke Google, berlaku satu jam dan dipakai bersama semua kiriman. */
function tandaMasuk(k: Kunci): Promise<string> {
  if (izin && izin.sampai > Date.now()) return izin.nilai
  const kini = Math.floor(Date.now() / 1000)
  const b = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const isi = `${b({ alg: 'RS256', typ: 'JWT' })}.${b({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: MASUK, iat: kini, exp: kini + 3600 })}`
  const nilai = (async () => {
    const assertion = `${isi}.${createSign('RSA-SHA256').update(isi).sign(k.private_key, 'base64url')}`
    const r = await fetch(MASUK, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(5000) })
    if (!r.ok) throw new Error(`Google menolak kunci Firebase (${r.status})`)
    return ((await r.json()) as { access_token: string }).access_token
  })()
  const baru = { nilai, sampai: Date.now() + 50 * 60_000 }
  izin = baru
  nilai.catch(() => { if (izin === baru) izin = null })
  return nilai
}

/** 'hilang' berarti aplikasinya sudah dihapus dari HP itu, jadi alamatnya boleh dibuang. */
export async function kirimHp(fid: string, { judul, isi, ke }: { judul: string; isi: string; ke: string }): Promise<'ok' | 'hilang' | 'gagal'> {
  if (!kunci) return 'gagal'
  try {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${kunci.project_id}/messages:send`, {
      method: 'POST',
      headers: { authorization: `Bearer ${await tandaMasuk(kunci)}`, 'content-type': 'application/json' },
      /* sengaja `data`, bukan `notification`: yang kedua saling menimpa selama HP-nya offline, jadi hanya kabar terakhir yang sampai */
      body: JSON.stringify({ message: { fid, data: { judul, isi, ke }, android: { priority: 'HIGH', ttl: '43200s' } } }),
      signal: AbortSignal.timeout(5000),
    })
    if (r.ok) return 'ok'
    if (r.status === 401) izin = null
    const g = (await r.json().catch(() => null)) as { error?: { status?: string; details?: { errorCode?: string }[] } } | null
    const kode = g?.error?.details?.find((d) => d.errorCode)?.errorCode
    if (kode === 'UNREGISTERED' || kode === 'SENDER_ID_MISMATCH') return 'hilang'
    console.error('Notifikasi Firebase gagal dikirim:', r.status, kode ?? g?.error?.status)
  } catch (e) {
    console.error('Notifikasi Firebase gagal dikirim:', (e as Error).message)
  }
  return 'gagal'
}
