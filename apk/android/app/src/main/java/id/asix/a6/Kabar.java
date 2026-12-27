package id.asix.a6;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.function.Consumer;

/** Menampilkan kabar dari Firebase, juga saat aplikasinya ditutup, dan menerima nomor pemasangannya. Isinya dari server/firebase.ts. */
public class Kabar extends FirebaseMessagingService {

    static final String SALURAN = "kabar";
    private static final Handler UTAMA = new Handler(Looper.getMainLooper());
    /* diisi MainActivity selama hidup; dipanggil di utas utama */
    static Consumer<String> terdaftar;
    static Runnable masuk;

    static void siapkan(Context c) {
        NotificationChannel s = new NotificationChannel(SALURAN, "Kabar kelas", NotificationManager.IMPORTANCE_HIGH);
        s.setDescription("Info, tugas, dan pengingat dari kelas");
        c.getSystemService(NotificationManager.class).createNotificationChannel(s);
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
            .setStyle(new NotificationCompat.BigTextStyle().bigText(isi))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(this, no, t, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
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
