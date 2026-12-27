/* dijalankan sebelum halaman tampil, supaya mode malam tidak berkedip putih */
try {
  if (localStorage.getItem('a6-malam') === '1') {
    document.documentElement.classList.add('gelap')
    document.querySelector('meta[name=theme-color]').content = '#0f1214'
  }
} catch {}
