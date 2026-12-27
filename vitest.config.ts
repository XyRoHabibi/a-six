import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['uji/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: { DATABASE_URL: 'memori', FOLDER_BERKAS: join(tmpdir(), 'a6-uji-berkas'), RAHASIA: 'hanya-untuk-pengujian-0123456789abcdef', ALAMAT: 'http://uji.test', CRON_SECRET: 'rahasia-penjadwal-uji', VAPID_PUBLIK: 'uji', VAPID_RAHASIA: 'uji' },
  },
})
