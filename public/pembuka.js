/* layar pembuka: main saat aplikasi pertama dibuka, ketuk untuk melewati. Tandanya di sessionStorage: tetap ada saat dimuat ulang, hilang saat aplikasi atau tabnya ditutup */
(()=>{const e=document.getElementById('sp');let sudah=0;try{sudah=sessionStorage.getItem('a6-pembuka');sessionStorage.setItem('a6-pembuka','1')}catch{}
/* di APK, layar pembukanya sudah dimainkan Android sendiri */
if(sudah||/langsung/.test(location.search)||/AsixAPK/.test(navigator.userAgent))return e.remove();
const W=e.clientWidth,H=e.clientHeight,M=Math.min(W*1.15,H*.56,520),t=(H-M*.565-172)/2-M*.3,s=W/(M*.381),v=(k,x)=>e.style.setProperty(k,x);
v('--M',M+'px');v('--s0',s);v('--y0',H/2-t-M*.511+'px');v('--s1',Math.max(W/2/(M*.18),H/2/(M*.098)));
e.querySelectorAll('.sm').forEach(x=>x.style.top=t+'px');e.querySelector('.sj').style.top=t+M*.865+18+'px';
/* PWA di Android tidak bisa memakai layar bawaan polos: wajah kecilnya 120px, sedikit di atas tengah */
if(/Android/.test(navigator.userAgent)&&matchMedia('(display-mode:standalone)').matches){v('--sk',120/(M*.381));v('--yk',H/2-22-t-M*.511+'px');e.className='nyala hp'}
/* bilah status ikut warna layar pembuka, lalu dikembalikan kecuali halamannya sudah menggantinya sendiri */
const bar=document.querySelector('meta[name=theme-color]');let asli=bar.content,punya='';const warnai=w=>{if(bar.content!==punya)asli=bar.content;bar.content=punya=w},lepas=()=>{if(bar.content===punya)bar.content=asli};warnai('#16171d');
let selesai=0;const tunggu=n=>new Promise(r=>setTimeout(r,n)),diam=matchMedia('(prefers-reduced-motion:reduce)').matches;
const tutup=cepat=>{if(selesai)return;selesai=1;lepas();removeEventListener('keydown',lewat);if(diam)return e.remove();
/* di halaman masuk latarnya sama, jadi maskotnya cukup berjalan ke tempatnya, lalu isian naik dari bawah */
const gb=document.querySelector('.gb-maskot');if(gb&&e.className==='buka'){const u=e.querySelector('.sa').getBoundingClientRect(),z=gb.getBoundingClientRect(),d=cepat?300:480,o={duration:d,easing:'cubic-bezier(.6,0,.15,1)',fill:'forwards'};
e.querySelectorAll('.sm').forEach(x=>{x.style.transformOrigin='0 0';x.animate([{transform:'none'},{transform:'translate('+(z.left-u.left)+'px,'+(z.top-u.top)+'px) scale('+z.width/u.width+')'}],o)});
e.querySelectorAll('.sj,.sr').forEach(x=>x.animate([{opacity:1},{opacity:0}],{duration:d*.45,fill:'forwards'}));
e.animate([{opacity:1},{opacity:0}],{duration:160,delay:d,fill:'forwards'});const n=document.querySelector('.gb-nama'),f=document.querySelector('.gb-isi'),lebar=f.offsetLeft>0,q={duration:620,delay:d-40,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'};
n.animate([{transform:'translateY(70%)',opacity:0},{transform:'none',opacity:1}],q);f.animate([{transform:lebar?'translateX(105%)':'translateY(105%)'},{transform:'none'}],q);setTimeout(()=>e.remove(),d+200);return}
/* halaman terbuka dari pinggir, lingkarannya mengecil ke avatar di Beranda atau maskot di halaman masuk */
const g=document.querySelector('#view .hk img'),a=e.getBoundingClientRect(),b=g&&g.getBoundingClientRect(),x=b?b.left+b.width/2-a.left:W/2,y=b?b.top+b.height/2-a.top:H/2,r=b?Math.min(b.width/2,90):0,d=cepat?380:620;
e.animate([{clipPath:'circle('+Math.hypot(Math.max(x,W-x),Math.max(y,H-y))+'px at '+x+'px '+y+'px)'},{clipPath:'circle('+r+'px at '+x+'px '+y+'px)'}],{duration:d,easing:'cubic-bezier(.7,0,.2,1)',fill:'forwards'});e.animate([{opacity:1},{opacity:0}],{duration:140,delay:d-60,fill:'forwards'});setTimeout(()=>e.remove(),d+90)},lewat=()=>tutup(1);
e.addEventListener('click',lewat);addEventListener('keydown',lewat);
if(diam){e.className='';tunggu(1200).then(()=>tutup());return}
Promise.all([tunggu(1080),Promise.race([e.querySelector('img').decode().catch(()=>0),tunggu(2500)])]).then(()=>{if(selesai)return;e.className='buka';warnai(document.documentElement.classList.contains('gelap')?'#47200f':'#ec9862');return tunggu(2500).then(()=>tutup())})})()
