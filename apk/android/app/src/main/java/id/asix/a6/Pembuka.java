package id.asix.a6;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ObjectAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewAnimationUtils;
import android.view.ViewGroup;
import android.view.animation.LinearInterpolator;
import android.view.animation.PathInterpolator;
import androidx.core.graphics.ColorUtils;
import androidx.core.graphics.PathParser;

/**
 * Layar pembuka, digambar langsung oleh Android supaya main tanpa menunggu internet.
 * Gerak, ukuran, dan waktunya sama dengan versi web (#sp di src/gaya/a6.css dan public/pembuka.js):
 * wajah maskot menyala di layar gelap, kamera mundur, lalu nama kelas dan semboyannya.
 * Semua ukuran memakai dp, sama dengan px di web.
 */
class Pembuka extends View {

    /** Bingkai pertamanya; harus sama dengan warna layar bawaan di values/warna.xml. */
    static final int GELAP = 0xFF16171D;
    private static final int LAYAR = 0xFF393A46;
    /** lama wajah menyala, lalu lama adegan kedua, dalam milidetik */
    private static final int NYALA = 1080, BUKA = 2500;
    private static final PathInterpolator E = new PathInterpolator(.7f, 0, .12f, 1), O = new PathInterpolator(.16f, 1, .3f, 1), TUTUP = new PathInterpolator(.7f, 0, .2f, 1),
        MASUK = new PathInterpolator(.6f, 0, .15f, 1), HALUS = new PathInterpolator(.42f, 0, .58f, 1);

    private static final String[] JALUR = {
        "M0 60H76L112 96V126", "M0 96H46L70 120V160", "M390 40H322L290 72V98", "M390 78H352L328 102V146", "M0 742H92L136 786V844",
        "M0 776H76L100 800V844", "M390 706H316L262 760V844", "M390 742H334L298 778V844", "M208 0V26L196 38V52",
    };
    private static final float[][] TITIK = { { 112, 136 }, { 70, 170 }, { 290, 108 }, { 328, 156 }, { 196, 62 } };
    private static final String KIRI = "M239 286.6L226 296.5L225.3 315L217 323.4L225.3 331.7L224.5 352.6L237 363", KANAN = "M402 294.3L414.3 303.5L412.8 325L420.7 334L412 341.6L410.4 361L397 371",
        SENYUM = "M299.5 339A18.8 18.8 0 0 0 336.9 341", MATA1 = "M267.6 321.4A15.4 15.4 0 0 1 298.4 322.5", MATA2 = "M340.4 324.7A15.3 15.3 0 0 1 370.8 326",
        KACA = "M204 249.5L440 260.5Q447 261 446.7 268L437.8 398Q437.3 404.5 430 404L199 393.2Q193 392.8 193.3 386L197 256Q197.3 249.3 204 249.5Z";

    private final float dp;
    private final boolean malam, diam;
    private final Bitmap maskot;
    private final Path[] jalur = new Path[JALUR.length];
    private final float[] panjang = new float[JALUR.length];
    private final Path kiri = PathParser.createPathFromPathData(KIRI), kanan = PathParser.createPathFromPathData(KANAN), senyum = PathParser.createPathFromPathData(SENYUM),
        mata1 = PathParser.createPathFromPathData(MATA1), mata2 = PathParser.createPathFromPathData(MATA2), kaca = PathParser.createPathFromPathData(KACA);
    private final float panjangSenyum = new PathMeasure(senyum, false).getLength();
    private final Paint garis = new Paint(Paint.ANTI_ALIAS_FLAG), isi = new Paint(Paint.ANTI_ALIAS_FLAG), latar = new Paint(Paint.DITHER_FLAG), foto = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG),
        judul = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG), ketik = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG), jiwa = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    private final RectF kotak = new RectF();

    /* ukuran layar dalam dp, dan letak maskotnya: sisi M, atas t, skala dan geseran awalnya */
    private float W, H, M, t, s0, s1, y0;
    /* jam animasi, hanya maju saat digambar */
    private long mulai, adegan, jam, tadi;
    private boolean berhenti;
    private Runnable selesai, adeganBuka;
    /** 1 = penuh; mengecil saat halaman masuk mengambil alih maskotnya */
    private float tulisan = 1;
    private float[] pindah;

    Pembuka(Context c, boolean malam) {
        super(c);
        this.malam = malam;
        dp = getResources().getDisplayMetrics().density;
        diam = Settings.Global.getFloat(c.getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1) == 0;
        maskot = BitmapFactory.decodeResource(getResources(), R.drawable.maskot);
        for (int i = 0; i < JALUR.length; i++) {
            jalur[i] = PathParser.createPathFromPathData(JALUR[i]);
            panjang[i] = new PathMeasure(jalur[i], false).getLength();
        }
        garis.setStyle(Paint.Style.STROKE);
        int tinta = malam ? 0xFFFFFAF6 : 0xFF22272C;
        huruf(judul, 84, 800, -.035f, tinta);
        huruf(jiwa, 23, 700, -.015f, tinta);
        ketik.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));
        ketik.setTextSize(18);
        ketik.setColor(tinta);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    private void huruf(Paint p, float ukuran, int tebal, float jarak, int warna) {
        p.setTypeface(new Typeface.Builder(getContext().getAssets(), "huruf/bricolage.ttf").setFontVariationSettings("'wght' " + tebal + ", 'opsz' " + ukuran).build());
        p.setTextSize(ukuran);
        p.setLetterSpacing(jarak);
        p.setColor(warna);
    }

    /** Mulai main; `buka` dipanggil saat latarnya berubah jingga, `selesai` saat animasinya habis. */
    void main(Runnable buka, Runnable selesai) {
        adeganBuka = buka;
        this.selesai = selesai;
        mulai = jam = tadi = SystemClock.uptimeMillis();
        if (diam) {
            adegan = mulai - 100_000;
            buka.run();
            postDelayed(this::habis, 1200);
        }
        invalidate();
    }

    boolean malam() {
        return malam;
    }

    @Override
    protected void onSizeChanged(int w, int h, int lw, int lh) {
        W = w / dp;
        H = h / dp;
        M = Math.min(Math.min(W * 1.15f, H * .56f), 520);
        t = (H - M * .565f - 172) / 2 - M * .3f;
        s0 = W / (M * .381f);
        s1 = Math.max(W / 2 / (M * .18f), H / 2 / (M * .098f));
        y0 = H / 2 - t - M * .511f;
        if (malam) {
            Shader g = new RadialGradient(0, 0, 1, new int[] { 0xFFCF5A16, 0xFF8A3A0E, 0xFF2A1710, 0xFF17110F }, new float[] { 0, .48f, .82f, 1 }, Shader.TileMode.CLAMP);
            Matrix m = new Matrix();
            m.setScale(W * 1.2f, H * .62f);
            m.postTranslate(W / 2, H * .4f);
            g.setLocalMatrix(m);
            latar.setShader(g);
        } else {
            double a = Math.toRadians(168);
            float dx = (float) Math.sin(a), dy = (float) -Math.cos(a), p = (Math.abs(W * dx) + Math.abs(H * dy)) / 2;
            latar.setShader(new LinearGradient(W / 2 - dx * p, H / 2 - dy * p, W / 2 + dx * p, H / 2 + dy * p, new int[] { 0xFFEE9D68, 0xFFE07A3C, 0xFFCD682D }, new float[] { 0, .46f, 1 }, Shader.TileMode.CLAMP));
        }
    }

    /** Kemajuan 0..1 sesudah jeda, sudah dilengkungkan. */
    private static float maju(float ms, float jeda, float lama, PathInterpolator l) {
        float x = Math.max(0, Math.min(1, (ms - jeda) / lama));
        return l == null ? x : l.getInterpolation(x);
    }

    private static float antara(float a, float b, float x) {
        return a + (b - a) * x;
    }

    @Override
    protected void onDraw(Canvas c) {
        c.save();
        c.scale(dp, dp);
        /* kalau HP-nya sempat tersendat, animasinya menunggu dan tidak melompat */
        long nyata = SystemClock.uptimeMillis(), kini = jam += Math.min(50, nyata - tadi);
        tadi = nyata;
        if (mulai == 0) c.drawColor(GELAP);
        else if (adegan == 0 && kini - mulai < NYALA) menyala(c, kini - mulai);
        else {
            if (adegan == 0) {
                adegan = kini;
                post(adeganBuka);
            }
            float ms = kini - adegan;
            terbuka(c, ms);
            if (ms >= BUKA && !diam) habis();
        }
        c.restore();
        if (mulai != 0 && !(berhenti && pindah == null)) postInvalidateOnAnimation();
    }

    private void habis() {
        if (berhenti) return;
        berhenti = true;
        post(selesai);
    }

    /* 1. wajah menyala, masih di dalam layar maskot */
    private void menyala(Canvas c, float ms) {
        c.drawColor(GELAP);
        c.save();
        kamera(c, y0, s0, 1, 0, 0);
        float a = maju(ms, 100, 550, null), geser, terang;
        if (a < .18f) {
            geser = 93;
            terang = O.getInterpolation(a / .18f);
        } else {
            geser = 93 * (1 - O.getInterpolation((a - .18f) / .82f));
            terang = 1;
        }
        if (ms < 100) terang = 0;
        kurung(c, geser, terang);
        float besar = maju(ms, 420, 300, O), k = maju(ms, 860, 200, null), kedip = k <= 0 || k >= 1 ? 0 : HALUS.getInterpolation(k < .5f ? k * 2 : 2 - k * 2);
        isi.setColor(0xFFE6F7F9);
        float lebar = 11.5f * antara(1, 1.08f, kedip), tinggi = 15 * besar * antara(1, .06f, kedip);
        if (tinggi > 0) {
            c.drawOval(283 - lebar, 315 - tinggi, 283 + lebar, 315 + tinggi, isi);
            c.drawOval(355.6f - lebar, 318 - tinggi, 355.6f + lebar, 318 + tinggi, isi);
        }
        float s = maju(ms, 550, 320, O);
        if (s > 0) {
            garis.setPathEffect(s < 1 ? new DashPathEffect(new float[] { panjangSenyum * s, panjangSenyum * 2 }, 0) : null);
            goresan(0xFFE6F7F9, 9, Paint.Cap.ROUND, 1);
            c.drawPath(senyum, garis);
            garis.setPathEffect(null);
        }
        c.restore();
    }

    /* 2. kamera mundur, maskotnya terlihat, lalu jalur sirkuit, nama, dan semboyan */
    private void terbuka(Canvas c, float ms) {
        c.drawRect(0, 0, W, H, latar);
        float redup = tulisan;
        if (redup > 0) sirkuit(c, ms, redup);
        float z = maju(ms, 0, 1000, E);
        float[] g = pindah == null ? new float[] { 0, 0, 1 } : pindah;

        c.save();
        kamera(c, antara(y0, 0, z), antara(s1, 1, z), g[2], g[0], g[1]);
        kotak.set(0, 0, 640, 640);
        c.drawBitmap(maskot, null, kotak, foto);
        float l = maju(ms, 0, 1200, null);
        if (l < 1) {
            isi.setColor(ColorUtils.blendARGB(GELAP, LAYAR, Math.max(0, Math.min(1, (l - .16f) / .42f))));
            isi.setAlpha(Math.round(255 * Math.min(1, (1 - l) / .2f)));
            c.drawPath(kaca, isi);
            isi.setAlpha(255);
        }
        c.restore();

        float v = Math.min(1, (1 - maju(ms, 0, 1350, null)) / .11f);
        if (v > 0) {
            c.save();
            kamera(c, antara(y0, 0, z), antara(s0, 1, z), g[2], g[0], g[1]);
            kurung(c, 0, v);
            float m = antara(.1f, 1, maju(ms, 0, 220, O));
            goresan(0xFFE6F7F9, 11, Paint.Cap.ROUND, v);
            mata(c, mata1, 316.2f, m);
            mata(c, mata2, 319.5f, m);
            goresan(0xFFE6F7F9, 9, Paint.Cap.ROUND, v);
            c.drawPath(senyum, garis);
            c.restore();
        }
        if (redup > 0) nama(c, ms, redup);
    }

    private void mata(Canvas c, Path p, float y, float m) {
        c.save();
        c.scale(1, m, 0, y);
        c.drawPath(p, garis);
        c.restore();
    }

    /** Memasang koordinat gambar maskot (640x640) di tempatnya. */
    private void kamera(Canvas c, float y, float s, float kecil, float gx, float gy) {
        float x = W / 2 - M * .4984f;
        c.translate(x + gx, t + gy);
        c.scale(kecil, kecil);
        c.translate(M * .4984f, M * .511f + y);
        c.scale(s, s);
        c.translate(-M * .4984f, -M * .511f);
        c.scale(M / 640, M / 640);
    }

    private void goresan(int warna, float tebal, Paint.Cap ujung, float terang) {
        garis.setColor(warna);
        garis.setAlpha(Math.round(255 * terang));
        garis.setStrokeWidth(tebal);
        garis.setStrokeCap(ujung);
        garis.setStrokeJoin(Paint.Join.ROUND);
    }

    private void kurung(Canvas c, float geser, float terang) {
        if (terang <= 0) return;
        goresan(0xFFF3D27F, 9, Paint.Cap.ROUND, terang);
        c.translate(geser, 0);
        c.drawPath(kiri, garis);
        c.translate(-2 * geser, 0);
        c.drawPath(kanan, garis);
        c.translate(geser, 0);
    }

    private void sirkuit(Canvas c, float ms, float redup) {
        float s = Math.max(W / 390, H / 844), p = maju(ms, 500, 800, O), b = maju(ms, 950, 400, O);
        c.save();
        c.translate(W / 2, H / 2);
        c.scale(s, s);
        c.translate(-195, -422);
        goresan(malam ? 0xFFFF9A5C : 0xFFA8481A, 3, Paint.Cap.BUTT, (malam ? .4f : .62f) * redup);
        if (p > 0) for (int i = 0; i < jalur.length; i++) {
            garis.setPathEffect(p < 1 ? new DashPathEffect(new float[] { panjang[i] * p, panjang[i] * 2 }, 0) : null);
            c.drawPath(jalur[i], garis);
        }
        garis.setPathEffect(null);
        garis.setStrokeWidth(3 * b);
        if (b > 0) for (float[] q : TITIK) c.drawCircle(q[0], q[1], 9 * b, garis);
        c.restore();
    }

    /** Garis dasar huruf di dalam kotak setinggi `tinggi`, sama seperti line-height di web. */
    private static float dasar(Paint p, float tinggi) {
        Paint.FontMetrics f = p.getFontMetrics();
        return (tinggi - (f.descent - f.ascent)) / 2 - f.ascent;
    }

    private void nama(Canvas c, float ms, float redup) {
        float atas = t + M * .865f + 18;
        int a = Math.round(255 * redup);
        judul.setAlpha(a);
        String[] H5 = { "A", "-", "S", "I", "X" };
        float lebar = 0;
        for (String h : H5) lebar += judul.measureText(h);
        float x = (W - lebar) / 2;
        c.save();
        c.clipRect(0, atas, W, atas + 89.03f);
        for (int i = 0; i < 5; i++) {
            c.drawText(H5[i], x, atas + dasar(judul, 84) + 84 * 1.05f * (1 - maju(ms, 660 + i * 55, 600, O)), judul);
            x += judul.measureText(H5[i]);
        }
        c.restore();

        String d = "Defined by Code,";
        float ch = ketik.measureText("0"), l = ketik.measureText(d), kx = (W - l) / 2, ky = atas + 98;
        ketik.setAlpha(a);
        int n = (int) Math.floor(maju(ms, 1120, 520, null) * 16);
        if (ms >= 1120) {
            c.save();
            c.clipRect(kx, ky, kx + ch * n, ky + 26);
            c.drawText(d, kx, ky + dasar(ketik, 25.2f), ketik);
            c.restore();
            if (ms < 1790) c.drawRect(kx + ch * n, ky + 3.2f, kx + ch * (n + .6f), ky + 23, ketik);
        }

        String[] J = { "United ", "by ", "Soul" };
        lebar = 0;
        for (String j : J) lebar += jiwa.measureText(j);
        x = (W - lebar) / 2;
        for (int i = 0; i < 3; i++) {
            float m = maju(ms, 1720 + i * 90, 500, O);
            jiwa.setAlpha(Math.round(a * m));
            c.drawText(J[i], x, atas + 123.2f + dasar(jiwa, 29.9f) + 12 * (1 - m), jiwa);
            x += jiwa.measureText(J[i]);
        }
    }

    /** Lingkaran mengecil ke titik (x, y) berjari-jari r, dalam px layar. */
    void tutupKe(float x, float y, float r) {
        if (diam || !isAttachedToWindow()) {
            buang();
            return;
        }
        float dari = (float) Math.hypot(Math.max(x, getWidth() - x), Math.max(y, getHeight() - y));
        Animator a = ViewAnimationUtils.createCircularReveal(this, Math.round(x), Math.round(y), dari, r);
        a.setDuration(620);
        a.setInterpolator(TUTUP);
        a.addListener(new AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(Animator x) {
                buang();
            }
        });
        a.start();
        ObjectAnimator p = ObjectAnimator.ofFloat(this, ALPHA, 1, 0);
        p.setStartDelay(500);
        p.setDuration(120);
        p.setInterpolator(new LinearInterpolator());
        p.start();
    }

    /** Di halaman masuk latarnya sama, jadi maskotnya cukup berjalan ke tempatnya (kiri, atas, lebar dalam px layar). */
    void pindahKe(float x, float y, float lebar) {
        if (diam || !isAttachedToWindow()) {
            buang();
            return;
        }
        float gx = x / dp - (W / 2 - M * .4984f), gy = y / dp - t, k = lebar / dp / M;
        pindah = new float[] { 0, 0, 1 };
        android.animation.ValueAnimator a = android.animation.ValueAnimator.ofFloat(0, 1);
        a.setDuration(480);
        a.setInterpolator(new LinearInterpolator());
        a.addUpdateListener(v -> {
            float w = v.getAnimatedFraction(), m = MASUK.getInterpolation(w);
            pindah = new float[] { gx * m, gy * m, antara(1, k, m) };
            tulisan = Math.max(0, 1 - w / .45f);
            invalidate();
        });
        a.start();
        animate().alpha(0).setStartDelay(480).setDuration(160).withEndAction(this::buang);
    }

    void buang() {
        if (getParent() instanceof ViewGroup v) v.removeView(this);
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        /* ketuk untuk melewati */
        if (e.getAction() == MotionEvent.ACTION_UP && adegan != 0) habis();
        return true;
    }
}
