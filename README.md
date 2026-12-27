# Aplikasi kelas A-SIX

React + Hono + PostgreSQL. Tampilannya mengikuti `../prototipe/v9`.

## Menjalankan di laptop

1. Nyalakan Docker Desktop, lalu `docker compose up -d`
2. `npm run dev`, lalu buka http://localhost:5173

Pertama kali di laptop baru: `npm install`, salin `.env.contoh` menjadi `.env` dan isi, lalu `npm run db:isi`.

## Perintah lain

| Perintah | Gunanya |
|---|---|
| `npm run uji` | Pengujian otomatis login dan izin |
| `npm run build` | Memeriksa kode dan membuat versi jadi |
| `npm run build:vercel` | Versi jadi untuk Vercel, di `.vercel/output` |
| `npm run db:isi` | Mengisi akun dari `../data`; yang sudah ada tidak diubah |
| `npm run db:isi -- --sandi-baru` | Kata sandi awal baru kalau super admin lupa kata sandi |
| `npm run db:rancang` | Membuat migrasi setelah `server/tabel.ts` diubah |

## Mengeluarkan APK baru

Perubahan tampilan cukup di-push. APK baru hanya untuk ikon, nama, layar pembuka, dan fitur bawaan HP:

1. Naikkan `versionCode` dan `versionName` di `apk/android/app/build.gradle`, dan samakan `AsixAPK/<versionCode>` di `apk/capacitor.config.json`
2. Di `apk/`: `npm run samakan`, lalu di `apk/android/`: `gradlew assembleRelease`
3. `node apk/rilis.mjs "Hal baru pertama" "Hal baru kedua"`, lalu push

Aplikasi yang terpasang membaca `public/unduh/versi.json` saat dibuka dan menawarkan pembaruannya sendiri.

## Isi folder

- `bersama/aturan.ts`: peran dan aturan isian, dipakai server dan tampilan
- `server/`: tabel, login, rute API
- `src/`: tampilan
- `uji/`: pengujian otomatis

Asix AI masih versi awal: `src/bagian/asix.ts` mencocokkan kata kunci dengan data yang sudah ada di aplikasi, tidak ada yang dikirim ke luar. Galeri baru berisi tulisan "Coming soon".

Notifikasi (`server/notifikasi.ts`) memakai Web Push dengan kunci `VAPID_*` di `.env`. Jangan ganti kuncinya setelah dipakai, karena semua orang harus menyalakan notifikasinya lagi. Pengingat harian ada di `server/pengingat.ts`; di laptop hanya terkirim kalau servernya sedang menyala.

Lampiran tugas dan file materi disimpan di `.data/berkas` (diatur di `server/berkas.ts`), terpisah dari database. Kalau Vercel Blob tersambung, file disimpan di sana.

## Di Vercel

`npm run build:vercel` (`server/bangun-vercel.ts`) menyusun tampilan, satu fungsi API di Singapura, dan dua jadwal pengingat (07.00 dan 19.00 WITA; di paket gratis bisa terlambat sampai satu jam). Saat diunggah ke Production, tabel database ikut disesuaikan.

Yang diisi di Settings > Environment Variables, untuk Production:

| Nama | Isi |
|---|---|
| `DATABASE_URL` | alamat database Neon (yang pooled) |
| `RAHASIA` | acak, minimal 32 karakter; jangan sama dengan yang di laptop |
| `CRON_SECRET` | acak, minimal 16 karakter |
| `VAPID_PUBLIK`, `VAPID_RAHASIA` | kunci notifikasi |
| `ALAMAT` | boleh kosong; isi kalau memakai domain sendiri, misalnya `https://contoh.com` |

Untuk lampiran: tab Storage > Create Storage > Blob, pilih **Private**, lalu sambungkan ke proyek ini dan unggah ulang.

`.env`, `.data`, dan `../data` berisi rahasia dan data pribadi. Jangan diunggah atau dibagikan.
