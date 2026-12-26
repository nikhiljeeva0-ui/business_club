// Synchronous, before paint. A disabled script or unavailable storage skips the splash.
try {
  if (!location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      !sessionStorage.getItem('club-intro')) {
    sessionStorage.setItem('club-intro', 'seen');
    const root = document.documentElement;
    root.classList.add('opening');
    function finish() {
      root.classList.remove('opening','taking-off');
      document.removeEventListener('keydown', finish);
      document.removeEventListener('pointerdown', finish);
    }
    document.addEventListener('keydown', finish);
    document.addEventListener('pointerdown', finish);
    setTimeout(() => { if (root.classList.contains('opening')) root.classList.add('taking-off'); }, 1900);
    setTimeout(finish, 2550);
  }
} catch { /* Show the site immediately. */ }
