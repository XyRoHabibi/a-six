package id.asix.a6;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.webkit.CookieManager;
import android.webkit.MimeTypeMap;
import android.webkit.URLUtil;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Lampiran dibuka dengan aplikasi lain di HP; WebView sendiri tidak bisa menampilkan PDF atau mengunduh. */
@CapacitorPlugin(name = "Berkas")
public class Berkas extends Plugin {

    private boolean sibuk;

    @Override
    public Boolean shouldOverrideLoad(Uri u) {
        Uri kita = Uri.parse(getBridge().getServerUrl());
        if (!String.valueOf(kita.getAuthority()).equals(u.getAuthority()) || u.getPath() == null || !u.getPath().startsWith("/api/berkas/")) return null;
        if (!sibuk) {
            sibuk = true;
            kata("Membuka lampiran...");
            new Thread(() -> ambil(u.toString())).start();
        }
        return true;
    }

    private void ambil(String alamat) {
        try {
            HttpURLConnection k = (HttpURLConnection) new URL(alamat).openConnection();
            /* tanda masuknya hanya untuk server kita, jadi pengalihan tidak diikuti */
            k.setInstanceFollowRedirects(false);
            k.setConnectTimeout(15_000);
            k.setReadTimeout(30_000);
            String kue = CookieManager.getInstance().getCookie(alamat);
            if (kue != null) k.setRequestProperty("Cookie", kue);
            if (k.getResponseCode() != 200) throw new java.io.IOException("status " + k.getResponseCode());
            String nama = nama(k.getHeaderField("Content-Disposition"), alamat, k.getContentType());
            File folder = new File(getContext().getCacheDir(), "berkas");
            folder.mkdirs();
            File[] lama = folder.listFiles();
            if (lama != null) for (File f : lama) f.delete();
            File f = new File(folder, nama);
            try (InputStream i = k.getInputStream()) {
                Files.copy(i, f.toPath(), StandardCopyOption.REPLACE_EXISTING);
            }
            String jenis = MimeTypeMap.getSingleton().getMimeTypeFromExtension(nama.substring(nama.lastIndexOf('.') + 1).toLowerCase());
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent t = new Intent(Intent.ACTION_VIEW).setDataAndType(u, jenis == null ? "*/*" : jenis).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().runOnUiThread(() -> {
                try {
                    getActivity().startActivity(t);
                } catch (ActivityNotFoundException e) {
                    kata("Belum ada aplikasi di HP ini yang bisa membuka " + nama);
                }
            });
        } catch (Exception e) {
            kata("Lampirannya gagal dibuka. Periksa internetmu, lalu coba lagi.");
        } finally {
            sibuk = false;
        }
    }

    private static String nama(String kepala, String alamat, String jenis) throws Exception {
        String n = null;
        if (kepala != null) {
            Matcher m = Pattern.compile("filename\\*=UTF-8''([^;]+)", Pattern.CASE_INSENSITIVE).matcher(kepala);
            if (m.find()) n = URLDecoder.decode(m.group(1).replace("+", "%2B"), "UTF-8");
        }
        if (n == null) n = URLUtil.guessFileName(alamat, kepala, jenis);
        n = n.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_");
        return n.startsWith(".") ? "_" + n : n;
    }

    private void kata(String s) {
        getActivity().runOnUiThread(() -> Toast.makeText(getContext(), s, Toast.LENGTH_LONG).show());
    }
}
