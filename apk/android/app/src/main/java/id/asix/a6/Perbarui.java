package id.asix.a6;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.function.IntConsumer;

/**
 * Mengunduh APK terbaru dari situs kelas, lalu menyerahkannya ke pemasang bawaan Android.
 * Android sendiri menolak APK yang kuncinya berbeda, dan orangnya tetap harus menyetujui pemasangannya.
 */
final class Perbarui {

    private static final int PALING_BESAR = 60_000_000;

    private Perbarui() {}

    private static File berkas(Context c) {
        return new File(new File(c.getCacheDir(), "pembaruan"), "A-SIX.apk");
    }

    /** Nomor versi di dalam file APK, atau 0 kalau filenya rusak atau bukan aplikasi ini. */
    private static long versi(Context c, File f) {
        PackageInfo p = f.exists() ? c.getPackageManager().getPackageArchiveInfo(f.getPath(), 0) : null;
        return p != null && c.getPackageName().equals(p.packageName) ? kode(p) : 0;
    }

    @SuppressWarnings("deprecation")
    private static long kode(PackageInfo p) {
        return android.os.Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
    }

    /** File yang versinya sudah terpasang tidak diperlukan lagi. */
    static void bersihkan(Context c) {
        File f = berkas(c);
        if (!f.exists()) return;
        try {
            if (versi(c, f) <= kode(c.getPackageManager().getPackageInfo(c.getPackageName(), 0))) f.delete();
        } catch (Exception ignored) {}
    }

    /** Menghasilkan niat untuk membuka pemasangnya. File yang sudah selesai diunduh dipakai lagi. */
    static Intent siapkan(Context c, String situs, long kode, IntConsumer maju) throws IOException {
        File f = berkas(c);
        if (versi(c, f) != kode) {
            unduh(situs + "/unduh/A-SIX.apk?v=" + kode, f, maju);
            if (versi(c, f) != kode) {
                f.delete();
                throw new IOException("bukan APK versi " + kode);
            }
        }
        Uri u = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", f);
        return new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    }

    private static void unduh(String alamat, File f, IntConsumer maju) throws IOException {
        f.getParentFile().mkdirs();
        File separuh = new File(f.getPath() + ".unduh");
        HttpURLConnection k = (HttpURLConnection) new URL(alamat).openConnection();
        try {
            k.setInstanceFollowRedirects(false);
            k.setConnectTimeout(15_000);
            k.setReadTimeout(30_000);
            /* tanpa dimampatkan, supaya panjangnya diketahui */
            k.setRequestProperty("Accept-Encoding", "identity");
            if (k.getResponseCode() != 200) throw new IOException("status " + k.getResponseCode());
            long panjang = k.getContentLengthLong(), sudah = 0;
            int terakhir = -1;
            try (InputStream i = k.getInputStream(); OutputStream o = Files.newOutputStream(separuh.toPath())) {
                byte[] b = new byte[32_768];
                for (int n; (n = i.read(b)) > 0; ) {
                    o.write(b, 0, n);
                    sudah += n;
                    if (sudah > PALING_BESAR) throw new IOException("terlalu besar");
                    int p = panjang > 0 ? (int) Math.min(100, sudah * 100 / panjang) : 0;
                    if (p != terakhir) maju.accept(terakhir = p);
                }
            }
            if (panjang > 0 && sudah != panjang) throw new IOException("terputus");
            Files.move(separuh.toPath(), f.toPath(), StandardCopyOption.REPLACE_EXISTING);
        } finally {
            k.disconnect();
            separuh.delete();
        }
    }
}
