// Leave the site usable if storage or motion is disabled, or the visitor follows a deep link.
try {
  if (!location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      !sessionStorage.getItem('club-welcome')) {
    sessionStorage.setItem('club-welcome','seen');
    const root = document.documentElement;
    const finish = () => {
      root.classList.remove('opening','revealing');
      document.removeEventListener('keydown', finish);
      document.removeEventListener('pointerdown', finish);
    };
    root.classList.add('opening');
    document.addEventListener('keydown', finish);
    document.addEventListener('pointerdown', finish);
    setTimeout(()=>{ if (root.classList.contains('opening')) root.classList.add('revealing'); },940);
    setTimeout(finish,1450);
  }
} catch { /* The homepage is visible by default. */ }
