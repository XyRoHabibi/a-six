/* Menyusun aplikasi untuk Vercel (Build Output API): tampilan, satu fungsi API, dan jadwal pengingat. */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const HASIL = '.vercel/output'
const FUNGSI = `${HASIL}/functions/api.func`
const jadi = process.env.VERCEL_ENV === 'production'

if (jadi) {
  const kurang = ['DATABASE_URL', 'RAHASIA', 'CRON_SECRET', 'VAPID_PUBLIK', 'VAPID_RAHASIA'].filter((k) => !process.env[k]?.trim())
  if (kurang.length) throw new Error(`Isi dulu di Vercel, Settings > Environment Variables: ${kurang.join(', ')}`)
  if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) console.warn('\nPERHATIAN: Vercel Blob belum tersambung, jadi lampiran belum bisa diunggah.\n')
}

await rm(HASIL, { recursive: true, force: true })
await build({ build: { outDir: `${HASIL}/static` } })
await build({
  configFile: false,
  publicDir: false,
  /* semua paket disatukan, karena node_modules tidak ikut ke fungsinya */
  ssr: { target: 'node', noExternal: true, external: ['@electric-sql/pglite', 'pg-native'] },
  build: { ssr: 'server/vercel.ts', outDir: FUNGSI, target: 'node24', rolldownOptions: { output: { entryFileNames: 'index.js' } } },
})

const tulis = (nama: string, isi: unknown) => writeFile(nama, JSON.stringify(isi, null, 2))
await mkdir(FUNGSI, { recursive: true })
await tulis(`${FUNGSI}/package.json`, { type: 'module' })
await tulis(`${FUNGSI}/.vc-config.json`, {
  runtime: `nodejs${process.versions.node.split('.')[0]}.x`,
  handler: 'index.js',
  launcherType: 'Nodejs',
  /* lampiran bisa lebih besar dari 4,5 MB, jadi harus dialirkan */
  supportsResponseStreaming: true,
  maxDuration: 60,
  /* Singapura, sama dengan databasenya */
  regions: ['sin1'],
})
await tulis(`${HASIL}/config.json`, {
  version: 3,
  routes: [
    { src: '^/.*$', headers: { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' }, continue: true },
    { src: '^/api(?:/.*)?$', dest: '/api' },
    { handle: 'filesystem' },
    { src: '^/assets/.*$', status: 404 },
    { src: '^/.*$', dest: '/index.html' },
    { handle: 'hit' },
    { src: '^/assets/.*$', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
  ],
  /* jam UTC: 07.00 dan 19.00 WITA */
  crons: [
    { path: '/api/pengingat/pagi', schedule: '0 23 * * *' },
    { path: '/api/pengingat/malam', schedule: '0 11 * * *' },
  ],
})

/* terakhir, supaya database tidak berubah kalau penyusunannya gagal */
if (jadi) {
  /* perubahan tabel butuh koneksi langsung, bukan yang lewat pooler Neon */
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL!.replace('-pooler.', '.')
  const { migrasi, tutup } = await import('./db.ts')
  await migrasi()
  await tutup()
  console.log('Tabel database sudah sesuai.')
}
