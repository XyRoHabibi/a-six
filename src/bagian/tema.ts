/** Warna bilah status HP; tanpa isi berarti mengikuti mode terang atau malam. */
export const warnaBilah = (v = document.documentElement.classList.contains('gelap') ? '#0f1214' : '#e3e7ea') => {
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = v
}
