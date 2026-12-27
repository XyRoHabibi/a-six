import { generateKeyPairSync } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'

/* kunci sekali pakai, hanya untuk pengujian */
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } })

export default defineConfig({
  test: {
    include: ['uji/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: { DATABASE_URL: 'memori', FOLDER_BERKAS: join(tmpdir(), 'a6-uji-berkas'), RAHASIA: 'hanya-untuk-pengujian-0123456789abcdef', ALAMAT: 'http://uji.test', CRON_SECRET: 'rahasia-penjadwal-uji', VAPID_PUBLIK: 'uji', VAPID_RAHASIA: 'uji', FIREBASE_KUNCI: JSON.stringify({ project_id: 'proyek-uji', client_email: 'pengirim@uji.test', private_key: privateKey }) },
  },
})
