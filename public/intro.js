// Leave the page available on deep links, with reduced motion or without storage.
try {
  const key='club-flight-2026-27';
  if (!location.hash && !location.search && !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      !sessionStorage.getItem(key)) {
    sessionStorage.setItem(key,'seen');
    const root=document.documentElement;
    function finish() {
      if (!root.classList.contains('opening')) return;
      root.classList.remove('opening','revealing');
      document.dispatchEvent(new Event('club-ready'));
      document.removeEventListener('keydown',finish);
      document.removeEventListener('pointerdown',finish);
      document.removeEventListener('wheel',finish);
    }
    root.classList.add('opening');
    document.addEventListener('keydown',finish);
    document.addEventListener('pointerdown',finish);
    document.addEventListener('wheel',finish,{passive:true});
    document.addEventListener('DOMContentLoaded',()=>{
      setTimeout(()=>{if(root.classList.contains('opening'))root.classList.add('revealing');},1430);
      setTimeout(finish,1990);
    },{once:true});
    setTimeout(finish,3200);
  }
} catch { /* The homepage is visible by default. */ }
