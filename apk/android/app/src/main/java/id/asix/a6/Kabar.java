package id.asix.a6;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.function.Consumer;

/** Menampilkan kabar dari Firebase, juga saat aplikasinya ditutup, dan menerima nomor pemasangannya. Isinya dari server/firebase.ts. */
public class Kabar extends FirebaseMessagingService {

    /* suara sebuah saluran tidak bisa diganti setelah dibuat, jadi suara baru berarti saluran baru */
    static final String SALURAN = "kabar-asix";
    private static final String SALURAN_LAMA = "kabar";
    private static final long JEDA_BUNYI = 4000;
    private static long bunyiTerakhir = -JEDA_BUNYI;
    private static final Handler UTAMA = new Handler(Looper.getMainLooper());
    /* diisi MainActivity selama hidup; dipanggil di utas utama */
    static Consumer<String> terdaftar;
    static Runnable masuk;

    static void siapkan(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        NotificationChannel lama = m.getNotificationChannel(SALURAN_LAMA);
        /* yang sudah memelankan atau mematikan saluran lama tetap mendapat pilihannya */
        NotificationChannel s = new NotificationChannel(SALURAN, "Kabar kelas", lama == null ? NotificationManager.IMPORTANCE_HIGH : lama.getImportance());
        s.setDescription("Info, tugas, dan pengingat dari kelas");
        s.setSound(
            Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + c.getPackageName() + "/raw/asix"),
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
        );
        m.createNotificationChannel(s);
        if (lama != null) m.deleteNotificationChannel(SALURAN_LAMA);
    }

    /** Kabar yang tiba hampir bersamaan cukup berbunyi sekali, supaya suaranya tidak bertumpuk. */
    private static synchronized boolean beruntun() {
        long kini = SystemClock.elapsedRealtime();
        if (kini - bunyiTerakhir < JEDA_BUNYI) return true;
        bunyiTerakhir = kini;
        return false;
    }

    @Override
    public void onRegistered(@NonNull String fid) {
        UTAMA.post(() -> {
            if (terdaftar != null) terdaftar.accept(fid);
        });
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage p) {
        String judul = p.getData().get("judul"), isi = p.getData().get("isi");
        if (judul == null) return;
        siapkan(this);
        /* beberapa kabar bisa tiba bersamaan setelah HP-nya kembali online */
        int no = String.valueOf(p.getMessageId()).hashCode();
        Intent t = new Intent(this, MainActivity.class).putExtra("ke", p.getData().get("ke")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, SALURAN)
            .setSmallIcon(R.drawable.lencana)
            .setColor(ContextCompat.getColor(this, R.color.ikon))
            .setContentTitle(judul)
            .setContentText(isi)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setSilent(beruntun())
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(this, no, t, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        Rupa.pasang(this, b, p.getData());
        try {
            NotificationManagerCompat.from(this).notify(no, b.build());
        } catch (SecurityException ignored) {
            /* izinnya baru saja dicabut */
        }
        UTAMA.post(() -> {
            if (masuk != null) masuk.run();
        });
    }
}
