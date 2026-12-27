/* Bagian yang tetap hidup saat aplikasinya ditutup: menampilkan notifikasi dan membuka halamannya saat diketuk. */
self.addEventListener('push', (e) => {
  let k = {}
  try { k = e.data.json() } catch { /* tetap harus menampilkan sesuatu */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(k.judul || 'A-SIX', { body: k.isi || 'Ada kabar baru di aplikasi kelas.', icon: k.gambar || '/ikon/ikon-192.png?v=2', badge: '/ikon/lencana.png?v=2', lang: 'id', data: { ke: k.ke } }),
    /* aplikasi yang sedang terbuka langsung memuat isinya yang baru */
    self.clients.matchAll({ type: 'window' }).then((L) => L.forEach((c) => c.postMessage({ a6: 'segar' }))),
  ]))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const ke = e.notification.data && /^\/(?!\/)/.test(e.notification.data.ke) ? e.notification.data.ke : '/'
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (L) => {
    const c = L[0]
    if (!c) return self.clients.openWindow(ke)
    c.postMessage({ a6: 'buka', ke })
    return c.focus()
  }))
})
