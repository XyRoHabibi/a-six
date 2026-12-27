package id.asix.a6;

import android.content.Context;
import android.content.res.Resources;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.core.content.res.ResourcesCompat;
import androidx.core.graphics.ColorUtils;
import com.getcapacitor.CapConfig;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;

/** Rupa notifikasi: gambar 3D di samping teksnya, dan kartu berwarna kalau dibuka. Gambar dan warnanya ditentukan server/notifikasi.ts. */
final class Rupa {

    private static final long SEBULAN = 30L * 24 * 3600 * 1000;

    static void pasang(Context c, NotificationCompat.Builder b, Map<String, String> d) {
        String judul = d.get("judul"), isi = d.get("isi");
        int warna = c.getColor(R.color.ikon);
        try {
            warna = Color.parseColor(d.get("warna")) | 0xFF000000;
        } catch (RuntimeException ignored) {
            /* tanpa warna */
        }
        b.setStyle(new NotificationCompat.BigTextStyle().bigText(isi));
        Bitmap g = gambar(c, d.get("gambar"));
        /* tanpa gambarnya, notifikasi biasa lebih rapi */
        if (g == null || judul == null) return;

        RemoteViews besar = new RemoteViews(c.getPackageName(), R.layout.kabar);
        besar.setImageViewBitmap(R.id.kartu, kartu(c, g, warna, judul));
        besar.setContentDescription(R.id.kartu, judul);
        besar.setTextViewText(R.id.isi, isi);
        RemoteViews kecil = new RemoteViews(c.getPackageName(), R.layout.kabar_kecil);
        kecil.setImageViewBitmap(R.id.gambar, ubin(g, warna));
        kecil.setTextViewText(R.id.judul, judul);
        kecil.setTextViewText(R.id.isi, isi == null ? "" : isi.replace('\n', ' '));
        b.setCustomContentView(kecil).setCustomBigContentView(besar).setStyle(new NotificationCompat.DecoratedCustomViewStyle());
    }

    private static Paint cat() {
        return new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    }

    /** Dasar berwarna dengan cahaya dari kiri atas, seperti kartu di aplikasinya. */
    private static void dasar(Canvas k, int l, int t, float sudut, int warna) {
        Paint p = cat();
        p.setShader(new LinearGradient(0, 0, l * .8f, t, new int[] { ColorUtils.blendARGB(warna, Color.WHITE, .24f), warna, ColorUtils.blendARGB(warna, 0xFF6B2206, .06f) }, new float[] { 0, .42f, 1 }, Shader.TileMode.CLAMP));
        k.drawRoundRect(new RectF(0, 0, l, t), sudut, sudut, p);
    }

    /**
     * Kartu untuk notifikasi yang dibuka. Judulnya ikut digambar karena Android tidak mengizinkan huruf sendiri di notifikasi;
     * pembaca layar tetap mendapat teksnya.
     */
    private static Bitmap kartu(Context c, Bitmap g, int warna, String judul) {
        int l = 1000, t = 360;
        Bitmap u = Bitmap.createBitmap(l, t, Bitmap.Config.ARGB_8888);
        Canvas k = new Canvas(u);
        dasar(k, l, t, 64, warna);

        /* jalur sirkuit di belakang gambarnya */
        Paint garis = cat();
        garis.setStyle(Paint.Style.STROKE);
        garis.setStrokeWidth(6);
        garis.setStrokeJoin(Paint.Join.ROUND);
        garis.setColor(ColorUtils.setAlphaComponent(ColorUtils.blendARGB(warna, 0xFF3A1605, .6f), 120));
        float[][] jalur = { { 560, 0, 560, 62, 620, 122, 620, 170 }, { 1000, 88, 950, 88, 905, 43, 905, 0 }, { 560, 360, 560, 318, 604, 274, 660, 274 }, { 1000, 300, 965, 300, 940, 275, 940, 236 } };
        for (int n = 0; n < jalur.length; n++) {
            float[] j = jalur[n];
            Path p = new Path();
            p.moveTo(j[0], j[1]);
            for (int i = 2; i < j.length; i += 2) p.lineTo(j[i], j[i + 1]);
            k.drawPath(p, garis);
            if (n != 1) k.drawCircle(j[6], j[7] + (n == 0 ? 11 : n == 3 ? -11 : 0), 11, garis);
        }
        k.drawBitmap(g, null, new Rect(620, -4, 988, 364), cat());

        TextPaint p = new TextPaint(cat());
        p.setColor(ColorUtils.calculateLuminance(warna) > 0.2 ? 0xFF22272C : Color.WHITE);
        try {
            p.setTypeface(ResourcesCompat.getFont(c, R.font.judul));
        } catch (Resources.NotFoundException e) {
            p.setTypeface(Typeface.DEFAULT_BOLD);
        }
        p.setLetterSpacing(-.02f);
        /* angka tidak terpisah dari katanya: 2 kuliah, 1 tugas */
        judul = judul.replaceAll("(\\d) ", "$1\u00A0");
        /* judul pendek boleh besar; yang panjang mengecil sampai muat tiga baris */
        StaticLayout s = null;
        for (int besar = 74; besar >= 50; besar -= 4) {
            p.setTextSize(besar);
            s = StaticLayout.Builder.obtain(judul, 0, judul.length(), p, 545).setLineSpacing(0, .92f).setIncludePad(false).setMaxLines(3).setEllipsize(TextUtils.TruncateAt.END)
                .setBreakStrategy(Layout.BREAK_STRATEGY_BALANCED).build();
            if (s.getLineCount() < 3 || (s.getLineCount() == 3 && s.getEllipsisCount(2) == 0 && besar <= 66)) break;
        }
        k.translate(56, (t - s.getHeight()) / 2f);
        s.draw(k);
        return u;
    }

    /** Gambarnya di atas ubin berwarna, untuk notifikasi yang masih tertutup. */
    private static Bitmap ubin(Bitmap g, int warna) {
        int s = 192;
        Bitmap u = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas k = new Canvas(u);
        dasar(k, s, s, 56, warna);
        k.drawBitmap(g, null, new Rect(4, 4, s - 4, s - 4), cat());
        return u;
    }

    /** Dari situsnya, lalu disimpan supaya berikutnya tidak perlu diunduh lagi. */
    private static Bitmap gambar(Context c, String alamat) {
        if (alamat == null || !alamat.matches("/aset/[\\w/-]+\\.webp")) return null;
        File f = new File(c.getCacheDir(), "kabar" + alamat.replace('/', '_'));
        if (!f.exists() || System.currentTimeMillis() - f.lastModified() > SEBULAN) {
            File baru = new File(f.getPath() + "." + Thread.currentThread().getId());
            try {
                HttpURLConnection h = (HttpURLConnection) new URL(CapConfig.loadDefault(c).getServerUrl() + alamat).openConnection();
                h.setConnectTimeout(4000);
                h.setReadTimeout(4000);
                try (InputStream m = h.getInputStream(); FileOutputStream t = new FileOutputStream(baru)) {
                    byte[] x = new byte[16384];
                    for (int n; (n = m.read(x)) > 0; ) t.write(x, 0, n);
                } finally {
                    h.disconnect();
                }
                if (BitmapFactory.decodeFile(baru.getPath()) != null) baru.renameTo(f);
            } catch (IOException | RuntimeException ignored) {
                /* sinyalnya jelek; pakai yang lama kalau ada */
            }
            baru.delete();
        }
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(f.getPath(), o);
        o.inSampleSize = Math.max(1, Math.min(o.outWidth, o.outHeight) / 368);
        o.inJustDecodeBounds = false;
        return BitmapFactory.decodeFile(f.getPath(), o);
    }

    private Rupa() {}
}
