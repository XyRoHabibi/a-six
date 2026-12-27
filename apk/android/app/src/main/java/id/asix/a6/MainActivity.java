package id.asix.a6;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.View;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.graphics.ColorUtils;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.lifecycle.Lifecycle;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.Set;
import org.json.JSONException;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    /* paling lama layar pembuka menunggu halamannya, supaya tidak macet kalau internetnya mati */
    private static final int BATAS = 15_000;
    /* dijalankan sebelum halamannya: layar pembuka web tidak main lagi, dan warna bilah serta mode malamnya dilaporkan ke sini */
    private static final String AWAL =
        """
        if (window === top) {
          try { sessionStorage.setItem('a6-pembuka', '1') } catch {}
          addEventListener('DOMContentLoaded', () => {
            const m = document.querySelector('meta[name=theme-color]'), h = document.documentElement
            const lapor = () => {
              const atas = m ? m.content : '', f = document.querySelector('.gb-isi'), b = f && getComputedStyle(f).backgroundColor.match(/^rgb\\((\\d+), (\\d+), (\\d+)\\)$/)
              AsixHP.postMessage(JSON.stringify({ malam: h.classList.contains('gelap'), atas, bawah: b ? '#' + b.slice(1).map((x) => (+x).toString(16).padStart(2, '0')).join('') : atas }))
            }
            const o = new MutationObserver(lapor)
            o.observe(h, { attributes: true, attributeFilter: ['class'] })
            if (m) o.observe(m, { attributes: true })
            lapor()
          })
        }
        """;
    /* letak avatar di Beranda atau maskot di halaman masuk; null kalau halamannya belum tampil */
    private static final String LETAK =
        """
        (() => {
          const gb = document.querySelector('.gb-maskot'), g = gb || document.querySelector('#view .hk img')
          if (!g && !document.querySelector('#view h1, #view button, #luring')) return null
          if (gb) gb.getAnimations().forEach((a) => a.finish())
          const z = g && g.getBoundingClientRect()
          return { gb: !!gb, x: z ? z.left : -1, y: z ? z.top : 0, w: z ? z.width : 0 }
        })()
        """;

    /* nama kelas dan isian di halaman masuk naik, sama seperti di web */
    private static final String MASUK =
        """
        (() => {
          const n = document.querySelector('.gb-nama'), f = document.querySelector('.gb-isi'), q = { duration: 620, delay: 440, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }
          if (!n || !f || matchMedia('(prefers-reduced-motion:reduce)').matches) return
          n.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], q)
          f.animate([{ transform: f.offsetLeft > 0 ? 'translateX(105%)' : 'translateY(105%)' }, { transform: 'none' }], q)
        })()
        """;

    private SharedPreferences simpanan;
    private Pembuka pembuka;
    /* warna di belakang bilah status dan bilah navigasi */
    private int warna, bawah;
    private boolean malam;

    /* halaman yang sedang terbuka, dan tujuan dari notifikasi yang diketuk sebelum halamannya siap */
    private JavaScriptReplyProxy halaman;
    private String tujuan;
    private Runnable sesudahIzin;
    /* pemasang pembaruan yang siap selagi aplikasinya tidak di depan */
    private Intent pemasang;
    private boolean memperbarui;
    private final ActivityResultLauncher<String> izinNotif = registerForActivityResult(new ActivityResultContracts.RequestPermission(), ya -> {
        if (sesudahIzin != null) sesudahIzin.run();
        sesudahIzin = null;
    });

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        /* layar bawaan Android gelap polos dan langsung dibuang, jadi yang terlihat hanya animasi kita */
        SplashScreen bawaan = SplashScreen.installSplashScreen(this);
        simpanan = getSharedPreferences("asix", MODE_PRIVATE);
        malam = simpanan.getBoolean("malam", false);
        warna = bawah = malam ? 0xFF0F1214 : 0xFFE3E7EA;
        registerPlugin(Berkas.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);
        if (bridge == null) return;
        Kabar.siapkan(this);
        new Thread(() -> Perbarui.bersihkan(getApplicationContext())).start();
        Kabar.masuk = () -> kirim(null, "a6", "segar");
        if (savedInstanceState == null) bacaTujuan(getIntent());
        rapikanTepi();
        sambungkan();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView w = bridge.getWebView();
                if (pembuka == null && w.canGoBack()) w.goBack();
                else moveTaskToBack(true);
            }
        });
        if (savedInstanceState != null) {
            bilah();
            return;
        }
        /* halamannya tidak perlu digambar selama tertutup */
        bridge.getWebView().setAlpha(0);
        pembuka = new Pembuka(this, malam);
        FrameLayout isi = findViewById(android.R.id.content);
        isi.addView(pembuka, new FrameLayout.LayoutParams(-1, -1));
        ikonBilah(false);
        boolean[] mulai = { false };
        Runnable main = () -> {
            if (mulai[0]) return;
            mulai[0] = true;
            ikonBilah(false);
            pembuka.main(() -> ikonBilah(!malam), () -> tunggu(SystemClock.uptimeMillis() + BATAS));
        };
        bawaan.setOnExitAnimationListener(v -> {
            v.remove();
            main.run();
        });
        /* sebagian HP tidak memanggil pendengar di atas */
        pembuka.postDelayed(main, 700);
    }

    /** Menunggu halamannya tampil di balik layar pembuka, lalu membukanya. */
    private void tunggu(long batas) {
        if (pembuka == null) return;
        bridge.getWebView().evaluateJavascript(LETAK, s -> {
            if (pembuka == null) return;
            boolean belum = s == null || s.equals("null");
            if (belum && SystemClock.uptimeMillis() < batas) {
                pembuka.postDelayed(() -> tunggu(batas), 120);
                return;
            }
            /* tampilkan dulu halamannya di balik layar pembuka, baru layarnya dibuka */
            WebView w = bridge.getWebView();
            w.setAlpha(1);
            boolean[] sudah = { false };
            Runnable buka = () -> {
                if (sudah[0]) return;
                sudah[0] = true;
                tutup(belum ? "{}" : s);
            };
            w.postVisualStateCallback(0, new WebView.VisualStateCallback() {
                @Override
                public void onComplete(long id) {
                    w.postOnAnimation(() -> w.postOnAnimation(buka));
                }
            });
            w.postDelayed(buka, 600);
        });
    }

    /** Menutup layar pembuka ke letak avatar atau maskot halamannya. */
    private void tutup(String letak) {
        Pembuka p = pembuka;
        pembuka = null;
        float dp = getResources().getDisplayMetrics().density;
        int[] w = new int[2], q = new int[2];
        bridge.getWebView().getLocationInWindow(w);
        p.getLocationInWindow(q);
        float gx = w[0] - q[0], gy = w[1] - q[1];
        bilah();
        try {
            JSONObject o = new JSONObject(letak);
            float x = (float) o.optDouble("x", -1) * dp + gx, y = (float) o.optDouble("y", 0) * dp + gy, l = (float) o.optDouble("w", 0) * dp;
            if (o.optBoolean("gb")) {
                bridge.getWebView().evaluateJavascript(MASUK, null);
                p.pindahKe(x, y, l);
            } else if (l > 0) p.tutupKe(x + l / 2, y + l / 2, Math.min(l / 2, 90 * dp));
            else p.tutupKe(p.getWidth() / 2f, p.getHeight() / 2f, 0);
        } catch (JSONException e) {
            p.buang();
        }
    }

    /** Halamannya berada di antara bilah status dan bilah navigasi, dan mengecil saat papan ketik muncul. */
    private void rapikanTepi() {
        int semua = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime();
        ViewCompat.setOnApplyWindowInsetsListener((View) bridge.getWebView().getParent(), (v, i) -> {
            Insets b = i.getInsets(semua);
            v.setPadding(b.left, b.top, b.right, b.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
    }

    private void sambungkan() {
        WebView w = bridge.getWebView();
        Uri u = Uri.parse(bridge.getServerUrl());
        Set<String> asal = Set.of(u.getScheme() + "://" + u.getAuthority());
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) WebViewCompat.addWebMessageListener(w, "AsixHP", asal, (v, p, dari, utama, balas) -> {
            String s = p.getData();
            if (!utama || s == null) return;
            try {
                JSONObject o = new JSONObject(s);
                if ("perbarui".equals(o.optString("tanya"))) {
                    perbarui(o.getInt("no"), o.getLong("kode"), balas);
                    return;
                }
                if (o.has("tanya")) {
                    jawab(o.getString("tanya"), o.getInt("no"), balas);
                    return;
                }
                malam = o.getBoolean("malam");
                simpanan.edit().putBoolean("malam", malam).apply();
                warna = Color.parseColor(o.getString("atas"));
                bawah = Color.parseColor(o.getString("bawah"));
            } catch (JSONException | RuntimeException ignored) {}
            if (pembuka == null) bilah();
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) WebViewCompat.addDocumentStartJavaScript(w, AWAL, asal);
    }

    /* ---- notifikasi; pasangannya src/bagian/hp.ts ---- */

    private void jawab(String apa, int no, JavaScriptReplyProxy ke) {
        switch (apa) {
            case "siap" -> {
                halaman = ke;
                antar();
                kirim(ke, "no", no);
            }
            case "cek" -> kirim(ke, "no", no, "izin", izin());
            case "minta" -> {
                if (!izin().equals("belum")) {
                    kirim(ke, "no", no, "izin", izin());
                    return;
                }
                sesudahIzin = () -> kirim(ke, "no", no, "izin", izin());
                simpanan.edit().putBoolean("izinDiminta", true).apply();
                izinNotif.launch(Manifest.permission.POST_NOTIFICATIONS);
            }
            case "nyala" -> {
                Kabar.terdaftar = fid -> {
                    Kabar.terdaftar = null;
                    kirim(ke, "no", no, "fid", fid);
                };
                try {
                    FirebaseMessaging.getInstance().register().addOnFailureListener(e -> gagal(ke, no));
                } catch (IllegalStateException e) {
                    /* APK ini dibuat tanpa google-services.json */
                    gagal(ke, no);
                }
            }
            case "hapus" -> {
                try {
                    FirebaseMessaging.getInstance().unregister().addOnCompleteListener(t -> kirim(ke, "no", no));
                } catch (IllegalStateException e) {
                    kirim(ke, "no", no);
                }
            }
            case "setelan" -> {
                startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                kirim(ke, "no", no);
            }
        }
    }

    /* ---- pembaruan aplikasinya sendiri; pasangannya src/bagian/versi.tsx ---- */

    private void perbarui(int no, long kode, JavaScriptReplyProxy ke) {
        if (memperbarui) {
            kirim(ke, "no", no, "galat", "Pembaruannya masih diunduh. Tunggu sebentar.");
            return;
        }
        memperbarui = true;
        Uri u = Uri.parse(bridge.getServerUrl());
        new Thread(() -> {
            Intent t = null;
            try {
                t = Perbarui.siapkan(getApplicationContext(), u.getScheme() + "://" + u.getAuthority(), kode, p -> runOnUiThread(() -> kirim(ke, "unduh", p)));
            } catch (Exception ignored) {}
            Intent hasil = t;
            runOnUiThread(() -> {
                memperbarui = false;
                if (hasil == null) {
                    kirim(ke, "no", no, "galat", "Pembaruannya gagal diunduh. Periksa internetmu, lalu coba lagi.");
                    return;
                }
                kirim(ke, "no", no);
                pemasang = hasil;
                /* dari latar, Android menolak membuka layar lain; dibuka begitu orangnya kembali */
                if (getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED)) bukaPemasang();
            });
        }).start();
    }

    private void bukaPemasang() {
        Intent t = pemasang;
        pemasang = null;
        if (t == null) return;
        try {
            startActivity(t);
        } catch (ActivityNotFoundException ignored) {}
    }

    @Override
    public void onResume() {
        super.onResume();
        bukaPemasang();
    }

    private void gagal(JavaScriptReplyProxy ke, int no) {
        Kabar.terdaftar = null;
        kirim(ke, "no", no, "galat", "HP ini gagal didaftarkan. Periksa internet dan layanan Google Play, lalu coba lagi.");
    }

    /** ya, belum (masih bisa ditanyakan), atau blokir (harus lewat setelan HP). */
    private String izin() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            return !simpanan.getBoolean("izinDiminta", false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) ? "belum" : "blokir";
        NotificationChannel s = getSystemService(NotificationManager.class).getNotificationChannel(Kabar.SALURAN);
        return NotificationManagerCompat.from(this).areNotificationsEnabled() && (s == null || s.getImportance() != NotificationManager.IMPORTANCE_NONE) ? "ya" : "blokir";
    }

    /** `ke` null berarti halaman yang sedang terbuka. */
    private void kirim(JavaScriptReplyProxy ke, Object... isi) {
        JavaScriptReplyProxy p = ke == null ? halaman : ke;
        if (p == null || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        JSONObject o = new JSONObject();
        try {
            for (int i = 0; i < isi.length; i += 2) o.put((String) isi[i], isi[i + 1]);
            p.postMessage(o.toString());
        } catch (JSONException | RuntimeException ignored) {
            /* halamannya sudah berganti */
        }
    }

    private void bacaTujuan(Intent t) {
        String ke = t.getStringExtra("ke");
        t.removeExtra("ke");
        /* dibuka lagi dari daftar aplikasi terakhir membawa niat yang lama */
        if ((t.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0 && ke != null && ke.matches("/(?!/).*")) tujuan = ke;
    }

    private void antar() {
        if (tujuan == null || halaman == null) return;
        kirim(null, "a6", "buka", "ke", tujuan);
        tujuan = null;
    }

    @Override
    protected void onNewIntent(Intent t) {
        super.onNewIntent(t);
        bacaTujuan(t);
        antar();
    }

    @Override
    public void onDestroy() {
        Kabar.masuk = null;
        Kabar.terdaftar = null;
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        /* Capacitor memasang lagi warna ikonnya sendiri sesudah ini, jadi punya kita menyusul */
        if (bridge != null) bridge.getWebView().post(() -> bridge.getWebView().post(() -> {
            if (pembuka == null) bilah();
        }));
    }

    /** Warna di belakang bilah status mengikuti halamannya, sama seperti theme-color di browser. */
    private void bilah() {
        View induk = (View) bridge.getWebView().getParent();
        induk.setBackground(new ColorDrawable(bawah) {
            @Override
            public void draw(Canvas c) {
                super.draw(c);
                Paint p = new Paint();
                p.setColor(warna);
                c.drawRect(0, 0, induk.getWidth(), induk.getPaddingTop(), p);
            }
        });
        bridge.getWebView().setBackgroundColor(malam ? 0xFF0F1214 : 0xFFE3E7EA);
        ikonBilah(ColorUtils.calculateLuminance(warna) > .3);
    }

    private void ikonBilah(boolean gelap) {
        WindowInsetsControllerCompat k = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        k.setAppearanceLightStatusBars(gelap);
        k.setAppearanceLightNavigationBars(pembuka == null ? !malam : gelap);
    }
}
