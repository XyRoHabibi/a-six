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
| `npm run db:isi` | Mengisi akun dari `../data`; yang sudah ada tidak diubah |
| `npm run db:isi -- --sandi-baru` | Kata sandi awal baru kalau super admin lupa kata sandi |
| `npm run db:rancang` | Membuat migrasi setelah `server/tabel.ts` diubah |

## Isi folder

- `bersama/aturan.ts`: peran dan aturan isian, dipakai server dan tampilan
- `server/`: tabel, login, rute API
- `src/`: tampilan
- `uji/`: pengujian otomatis

Asix AI masih versi awal: `src/bagian/asix.ts` mencocokkan kata kunci dengan data yang sudah ada di aplikasi, tidak ada yang dikirim ke luar. Galeri baru berisi tulisan "Coming soon".

Notifikasi (`server/notifikasi.ts`) memakai Web Push dengan kunci `VAPID_*` di `.env`. Jangan ganti kuncinya setelah dipakai, karena semua orang harus menyalakan notifikasinya lagi. Pengingat harian ada di `server/pengingat.ts`; di laptop hanya terkirim kalau servernya sedang menyala.

Lampiran tugas dan file materi disimpan di `.data/berkas` (diatur di `server/berkas.ts`), terpisah dari database.

`.env`, `.data`, dan `../data` berisi rahasia dan data pribadi. Jangan diunggah atau dibagikan.
