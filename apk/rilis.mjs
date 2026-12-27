/*
 * Menyiapkan APK yang sudah ditandatangani untuk dibagikan lewat situs:
 *   node apk/rilis.mjs "Hal baru yang pertama" "Hal baru yang kedua"
 * Setelah di-push, aplikasi di HP teman-teman menawarkan pembaruannya sendiri.
 */
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'

const di = (p) => new URL(p, import.meta.url)
const isi = process.argv.slice(2)
if (!isi.length) throw new Error('Tulis dulu apa yang baru, satu kalimat per tanda kutip.')
const rilis = JSON.parse(readFileSync(di('android/app/build/outputs/apk/release/output-metadata.json'), 'utf8')).elements[0]
const gradle = readFileSync(di('android/app/build.gradle'), 'utf8')
const [kode, nama] = [Number(/versionCode (\d+)/.exec(gradle)[1]), /versionName "([^"]+)"/.exec(gradle)[1]]
if (rilis.versionCode !== kode || rilis.versionName !== nama) throw new Error(`APK-nya masih versi ${rilis.versionName}. Buat ulang dengan gradlew assembleRelease.`)
/* halaman mengenali versi yang terpasang dari sini */
if (!readFileSync(di('capacitor.config.json'), 'utf8').includes(`AsixAPK/${kode}"`)) throw new Error(`appendUserAgent di capacitor.config.json harus AsixAPK/${kode}, lalu jalankan npm run samakan.`)
if (!readFileSync(di('android/app/src/main/assets/capacitor.config.json'), 'utf8').includes(`AsixAPK/${kode}"`)) throw new Error('Jalankan npm run samakan, lalu buat ulang APK-nya.')
const apk = di(`android/app/build/outputs/apk/release/${rilis.outputFile}`)
mkdirSync(di('../public/unduh/'), { recursive: true })
copyFileSync(apk, di('../public/unduh/A-SIX.apk'))
writeFileSync(di('../public/unduh/versi.json'), JSON.stringify({ kode, nama, ukuran: statSync(apk).size, isi }, null, 2) + '\n')
console.log(`Versi ${nama} (${kode}) siap di public/unduh`)
