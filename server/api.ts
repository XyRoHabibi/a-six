import { randomUUID } from 'node:crypto'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { and, eq, sql } from 'drizzle-orm'
import {
  isianAkun, isianAvatar, isianMasuk, isianProfil, isianSandi, isianSandiKelas, isianSandiPertama, isianUbahAkun,
  MAKS_BERKAS, nimSah, type Peran, type Tautan,
} from '../bersama/aturan.ts'
import { belajar } from './belajar.ts'
import { rute as voting } from './voting.ts'
import { galat, isian, kembar, wajibSuper, type Env } from './dasar.ts'
import { db } from './db.ts'
import { kelas } from './kelas.ts'
import { notifikasi } from './notifikasi.ts'
import { rutePengingat } from './pengingat.ts'
import { auth, bolehCoba, buatSandiAwal, keluarkan, lupakanCoba, pasangSandi, pasangSandiKelas, sandiKelas, sandiSama, UMUR_SANDI_AWAL_HARI } from './login.ts'
import { akun, anggota, pengguna } from './tabel.ts'

const surelDari = (nim: string) => `${nim}@student.umi.ac.id`

const salinCookie = (c: Context, h: Headers) => h.getSetCookie().forEach((k) => c.header('Set-Cookie', k, { append: true }))

const wajibMasuk = createMiddleware<Env>(async (c, next) => {
  const { headers, response } = await auth.api.getSession({ headers: c.req.raw.headers, returnHeaders: true })
  if (!response) throw galat(401, 'Kamu perlu masuk dulu.')
  /* peran dan status dibaca dari database setiap kali, jadi perubahan langsung berlaku */
  const [a] = await db
    .select({ id: anggota.id, peran: anggota.peran, aktif: anggota.aktif, sampai: anggota.sandiAwalSampai })
    .from(anggota)
    .where(eq(anggota.id, response.user.id))
  if (!a?.aktif) throw galat(401, 'Akunmu sedang dinonaktifkan. Hubungi super admin.')
  salinCookie(c, headers)
  c.set('saya', { id: a.id, sesiId: response.session.id, peran: a.peran, sandiAwal: a.sampai !== null, sampai: a.sampai, anggotaKelas: /^\d+$/.test(response.user.username ?? '') })
  await next()
})
/** Selama masih memakai kata sandi awal, data kelas belum bisa dibuka. */
const wajibSandiSendiri = createMiddleware<Env>(async (c, next) => {
  if (c.get('saya').sandiAwal) throw galat(403, 'Buat kata sandi barumu dulu.')
  await next()
})
const kolomProfil = {
  id: anggota.id,
  nama: pengguna.name,
  panggilan: anggota.panggilan,
  username: pengguna.username,
  peran: anggota.peran,
  avatar: anggota.avatar,
  tanggalLahir: anggota.tanggalLahir,
  tentang: anggota.tentang,
  fokus: anggota.fokus,
  tautan: anggota.tautan,
}
type BarisProfil = {
  id: string; nama: string; panggilan: string; username: string | null; peran: Peran; avatar: number | null
  tanggalLahir: string | null; tentang: string; fokus: string[]; tautan: Tautan[]
}
/** NIM kosong berarti akun pengelola, bukan anggota kelas. */
const bentukProfil = ({ username, ...p }: BarisProfil) => {
  const nim = username && nimSah(username) ? username : null
  return { ...p, nim, surel: nim && surelDari(nim) }
}
const ambilProfil = () => db.select(kolomProfil).from(anggota).innerJoin(pengguna, eq(pengguna.id, anggota.id))

const alamatIp = (c: Context) => c.req.header('x-real-ip') ?? 'lokal'
/* satu wifi kampus dipakai banyak orang, jadi batas per alamat dibuat longgar */
async function jagaPercobaan(c: Context, jenis: string, nim: string) {
  const kunci = [`${jenis}:${nim}`, `ip:${alamatIp(c)}`]
  const boleh = [await bolehCoba(kunci[0]!, 8), await bolehCoba(kunci[1]!, 120)]
  if (boleh.includes(false)) throw galat(429, 'Terlalu banyak percobaan. Tunggu 15 menit, lalu coba lagi.')
  return () => lupakanCoba([kunci[0]!])
}

const masukkan = async (c: Context, username: string, sandi: string) => {
  const h = await auth.api
    .signInUsername({ body: { username, password: sandi, rememberMe: true }, headers: c.req.raw.headers, returnHeaders: true })
    .catch(() => null)
  if (!h?.response) throw galat(401, 'NIM atau kata sandinya salah.')
  const [a] = await db
    .select({ aktif: anggota.aktif, sampai: anggota.sandiAwalSampai })
    .from(anggota)
    .where(eq(anggota.id, h.response.user.id))
  if (!a?.aktif) {
    await keluarkan(h.response.user.id)
    throw galat(401, 'Akunmu sedang dinonaktifkan. Hubungi super admin.')
  }
  if (a.sampai && a.sampai < new Date()) {
    await keluarkan(h.response.user.id)
    throw galat(401, 'Kata sandi awalnya sudah tidak berlaku. Minta yang baru ke super admin.')
  }
  salinCookie(c, h.headers)
}

export const api = new Hono<Env>()
  .basePath('/api')
  .use(async (c, next) => {
    await next()
    c.header('Cache-Control', 'no-store')
  })
  .use((c, next) => {
    const unggah = c.req.path === '/api/berkas'
    return bodyLimit({
      maxSize: unggah ? MAKS_BERKAS + 64 * 1024 : 64 * 1024,
      onError: () => { throw galat(413, unggah ? 'Filenya lebih dari 10 MB.' : 'Isiannya terlalu besar.') },
    })(c, next)
  })
  .use(async (c, next) => {
    /* permintaan yang mengubah data hanya diterima dari halaman aplikasi ini sendiri */
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      const asal = c.req.header('origin')
      const tujuan = c.req.header('x-forwarded-host') ?? c.req.header('host')
      if (!asal || !URL.canParse(asal) || new URL(asal).host !== tujuan) throw galat(403, 'Permintaan ditolak.')
    }
    await next()
  })

  /* ---------- masuk dan keluar ---------- */
  .post('/masuk', isian(isianMasuk), async (c) => {
    const { nim, sandi } = c.req.valid('json')
    const lupakan = await jagaPercobaan(c, 'masuk', nim)
    await masukkan(c, nim, sandi)
    await lupakan()
    return c.json({ ok: true })
  })
  .post('/keluar', async (c) => {
    const h = await auth.api.signOut({ headers: c.req.raw.headers, returnHeaders: true }).catch(() => null)
    if (h) salinCookie(c, h.headers)
    return c.json({ ok: true })
  })

  /* dipanggil penjadwal, bukan orang; memakai rahasianya sendiri */
  .route('/', rutePengingat)

  .use(wajibMasuk)

  /* ---------- profil sendiri ---------- */
  .get('/saya', async (c) => {
    const [p] = await ambilProfil().where(eq(anggota.id, c.get('saya').id))
    return c.json({ ...bentukProfil(p!), sandiAwal: c.get('saya').sandiAwal })
  })
  .post('/saya/sandi-pertama', isian(isianSandiPertama), async (c) => {
    const { baru } = c.req.valid('json')
    const { id, sampai } = c.get('saya')
    if (!sampai) throw galat(409, 'Kata sandimu sudah pernah diganti.')
    const [p] = await db.select({ username: pengguna.username }).from(pengguna).where(eq(pengguna.id, id))
    if (baru.toLowerCase() === p!.username) throw galat(400, 'Kata sandinya jangan sama dengan NIM.')
    if (baru === (await sandiKelas()) || (await sandiSama(id, baru))) throw galat(400, 'Kata sandi barunya harus berbeda dari yang diberikan.')
    /* sandi dulu, baru tandanya dilepas: kalau terputus di tengah, kewajiban menggantinya tetap ada */
    await pasangSandi(id, baru)
    /* kalau super admin memasang sandi awal lagi tepat saat ini, tandanya tidak boleh ikut terlepas */
    const lepas = await db
      .update(anggota)
      .set({ sandiAwalSampai: null })
      .where(and(eq(anggota.id, id), eq(anggota.sandiAwalSampai, sampai)))
      .returning({ id: anggota.id })
    if (!lepas.length) throw galat(409, 'Kata sandi awalnya baru saja diganti super admin. Masuk lagi dulu.')
    await masukkan(c, p!.username!, baru)
    return c.json({ ok: true })
  })
  .use(wajibSandiSendiri)
  .put('/saya', isian(isianProfil), async (c) => {
    await db.update(anggota).set(c.req.valid('json')).where(eq(anggota.id, c.get('saya').id))
    return c.json({ ok: true })
  })
  .put('/saya/avatar', isian(isianAvatar), async (c) => {
    const [p] = await db.select({ username: pengguna.username }).from(pengguna).where(eq(pengguna.id, c.get('saya').id))
    if (!nimSah(p?.username ?? '')) throw galat(403, 'Akun pengelola tidak memakai avatar.')
    try {
      await db.update(anggota).set(c.req.valid('json')).where(eq(anggota.id, c.get('saya').id))
    } catch (e) {
      if (kembar(e)) throw galat(409, 'Avatar itu baru saja dipakai teman. Pilih yang lain.')
      throw e
    }
    return c.json({ ok: true })
  })
  .post('/saya/sandi', isian(isianSandi), async (c) => {
    const { lama, baru } = c.req.valid('json')
    if (baru === (await sandiKelas())) throw galat(400, 'Itu kata sandi awal kelas. Pilih yang hanya kamu tahu.')
    const lupakan = await jagaPercobaan(c, 'sandi', c.get('saya').id)
    const h = await auth.api
      .changePassword({
        body: { currentPassword: lama, newPassword: baru, revokeOtherSessions: true },
        headers: c.req.raw.headers,
        returnHeaders: true,
      })
      .catch(() => null)
    if (!h) throw galat(400, 'Kata sandi yang sekarang salah.')
    salinCookie(c, h.headers)
    await lupakan()
    return c.json({ ok: true })
  })

  /* ---------- teman sekelas ---------- */
  .get('/anggota', async (c) => {
    const semua = await ambilProfil().where(eq(anggota.aktif, true)).orderBy(anggota.panggilan)
    return c.json(
      semua.map((b) => {
        const { tanggalLahir, ...p } = bentukProfil(b)
        /* teman hanya mendapat tanggal dan bulan, tahunnya tidak pernah dikirim */
        return { ...p, ultah: tanggalLahir?.slice(5) ?? null }
      }),
    )
  })

  /* ---------- jadwal, info, tugas; lab, absen, materi, kelompok; voting; notifikasi ---------- */
  .route('/', kelas)
  .route('/', belajar)
  .route('/', voting)
  .route('/', notifikasi)

  /* ---------- akun, khusus super admin ---------- */
  .use('/akun/*', wajibSuper)
  .get('/akun', async (c) => {
    const semua = await db
      .select({
        id: anggota.id, nama: pengguna.name, panggilan: anggota.panggilan, username: pengguna.username,
        peran: anggota.peran, avatar: anggota.avatar, aktif: anggota.aktif,
        sudahMasuk: sql<boolean>`${akun.id} is not null and ${anggota.sandiAwalSampai} is null`,
        sandiAwalSampai: anggota.sandiAwalSampai,
      })
      .from(anggota)
      .innerJoin(pengguna, eq(pengguna.id, anggota.id))
      .leftJoin(akun, and(eq(akun.userId, anggota.id), eq(akun.providerId, 'credential')))
      .orderBy(pengguna.name)
    return c.json(semua.map(({ username, ...a }) => ({ ...a, nim: username && nimSah(username) ? username : null })))
  })
  .get('/akun/sandi-awal', async (c) => c.json({ sandi: await sandiKelas(), hari: UMUR_SANDI_AWAL_HARI }))
  .put('/akun/sandi-awal', isian(isianSandiKelas), async (c) => c.json({ jumlah: await pasangSandiKelas(c.req.valid('json').sandi) }))
  .post('/akun', isian(isianAkun), async (c) => {
    const { nama, panggilan, nim, peran } = c.req.valid('json')
    const id = randomUUID()
    try {
      await db.transaction(async (tx) => {
        await tx.insert(pengguna).values({ id, name: nama, email: surelDari(nim), username: nim })
        await tx.insert(anggota).values({ id, panggilan, peran })
      })
    } catch (e) {
      if (kembar(e)) throw galat(409, 'NIM ini sudah dipakai anggota lain.')
      throw e
    }
    const sandi = peran === 'super_admin' ? null : await sandiKelas()
    if (sandi) await buatSandiAwal(id, sandi)
    return c.json({ id })
  })
  .put('/akun/:id', isian(isianUbahAkun), async (c) => {
    const id = c.req.param('id')
    const { nama, panggilan, nim, peran, aktif } = c.req.valid('json')
    try {
      await db.transaction(async (tx) => {
        /* dikunci supaya dua perubahan bersamaan tidak bisa menghabiskan super admin */
        const penjaga = await tx
          .select({ id: anggota.id })
          .from(anggota)
          .where(and(eq(anggota.peran, 'super_admin'), eq(anggota.aktif, true)))
          .for('update')
        const [lama] = await tx
          .select({ username: pengguna.username, peran: anggota.peran, sampai: anggota.sandiAwalSampai })
          .from(pengguna)
          .innerJoin(anggota, eq(anggota.id, pengguna.id))
          .where(eq(pengguna.id, id))
        if (!lama) throw galat(404, 'Akunnya tidak ditemukan.')
        if (!aktif && id === c.get('saya').id) throw galat(409, 'Kamu tidak bisa menonaktifkan akunmu sendiri.')
        if (penjaga.length === 1 && penjaga[0]!.id === id && (peran !== 'super_admin' || !aktif))
          throw galat(409, 'Harus ada paling sedikit satu super admin. Jadikan orang lain super admin dulu.')
        /* kata sandi awal kelas diketahui semua orang, jadi tidak boleh membuka akun super admin */
        if (peran === 'super_admin' && lama.peran !== 'super_admin' && lama.sampai)
          throw galat(409, `${panggilan} harus masuk dan membuat kata sandinya sendiri dulu sebelum jadi super admin.`)
        if (!nim && lama.username && nimSah(lama.username)) throw galat(400, 'NIM harus angka, 8 sampai 15 digit.')
        await tx
          .update(pengguna)
          .set({ name: nama, updatedAt: new Date(), ...(nim ? { username: nim, email: surelDari(nim) } : {}) })
          .where(eq(pengguna.id, id))
        await tx.update(anggota).set({ panggilan, peran, aktif, ...(aktif ? {} : { avatar: null }) }).where(eq(anggota.id, id))
      })
    } catch (e) {
      if (kembar(e)) throw galat(409, 'NIM ini sudah dipakai anggota lain.')
      throw e
    }
    if (!aktif) await keluarkan(id)
    return c.json({ ok: true })
  })
  .post('/akun/:id/sandi', async (c) => {
    const [a] = await db.select({ aktif: anggota.aktif, peran: anggota.peran }).from(anggota).where(eq(anggota.id, c.req.param('id')))
    if (!a) throw galat(404, 'Akunnya tidak ditemukan.')
    if (!a.aktif) throw galat(409, 'Aktifkan akunnya dulu.')
    if (c.req.param('id') === c.get('saya').id) throw galat(409, 'Untuk akunmu sendiri, pakai Ganti kata sandi di profil.')
    const kelas = a.peran === 'super_admin' ? undefined : await sandiKelas()
    if (kelas === null) throw galat(409, 'Tentukan kata sandi awal kelas dulu di Panel.')
    return c.json({ sandi: await buatSandiAwal(c.req.param('id'), kelas), hari: UMUR_SANDI_AWAL_HARI })
  })

api.notFound((c) => c.json({ galat: 'Tidak ditemukan.' }, 404))
api.onError((e, c) => {
  if (e instanceof HTTPException) return c.json({ galat: e.status === 400 && !e.message ? 'Isiannya belum benar.' : e.message }, e.status)
  console.error(e)
  return c.json({ galat: 'Ada gangguan di server. Coba lagi sebentar.' }, 500)
})

export type Api = typeof api
