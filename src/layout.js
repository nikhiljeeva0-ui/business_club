const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => entities[c]);
export const two = n => String(n).padStart(2, '0');
export const mark = '<img class="mark" width="42" height="42" src="/mark.svg?v=27" alt="">';
export const arrow = '<svg class="arrow" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
export const check = '<svg class="check" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="12" fill="currentColor"/><path stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m6.5 12 3.7 3.6 7.3-7.2"/></svg>';
export const brand = `<a class="brand" href="/">${mark}<span><strong>PW IOI</strong> Business Club</span></a>`;
export const button = (href, label, type='primary') => `<a class="btn ${type}" href="${escape(href)}">${escape(label)} ${arrow}</a>`;
export const art = (name, alt='', eager=false) => `<img src="/art/${escape(name)}.webp" alt="${escape(alt)}" loading="${eager ? 'eager' : 'lazy'}">`;
export const field = (name, value) => `<input type="hidden" name="${name}" value="${escape(value)}">`;
export function schedule(starts) {
  if (!starts) return '';
  const date = new Date(starts + ':00Z');
  return date.toLocaleString('en-IN', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'
  }) + ' IST';
}

export function document(title, body, mode='', isHome=false) {
  return `<!doctype html>
<html lang="en-IN"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(title)} · PW IOI Business Club</title>
  <meta name="description" content="A student-led business club at PW Institute of Innovation. Explore business strategy, creative marketing, entrepreneurship and finance through student projects and campus events.">
  <meta name="theme-color" content="${mode === 'night' ? '#081924' : '#fffbf3'}">
  ${mode === 'private' ? '<meta name="robots" content="noindex,nofollow">' : ''}
  <link rel="icon" href="/mark.svg?v=27">
  <link rel="preload" href="/fonts/DMSans-700.woff" as="font" type="font/woff" crossorigin>
  <link rel="preload" href="/fonts/Fraunces-400.woff" as="font" type="font/woff" crossorigin>
  ${isHome ? '<link rel="preload" href="/art/club.webp" as="image"><script src="/intro.js?v=27"></script>' : ''}
  <link rel="stylesheet" href="/site.css?v=27">
  <link rel="stylesheet" href="/edition.css?v=27">
  <script src="/site.js?v=27" type="module"></script>
</head><body class="${mode}">${body}</body></html>`;
}

const pages = [['/#tracks', 'Tracks'], ['/roadmap', 'Roadmap'], ['/events', 'Events'], ['/community', 'Community'], ['/recaps', 'Recaps']];
export function page(active, title, body, { theme='', intro='' }={}) {
  const nav = pages.map(([href, name]) =>
    `<a href="${href}" ${active === name ? 'aria-current="page"' : ''}>${name}</a>`).join('');
  return document(title, `${intro}<a class="skip" href="#main">Skip to content</a>
    <header id="top" class="edition"><div class="wrap bar">${brand}
      <nav id="primary" aria-label="Main">${nav}<a href="/dashboard">Dashboard</a></nav>
      <a class="join" href="/join">Join the club ${arrow}</a>
      <button id="menu" aria-label="Menu" aria-controls="primary" aria-expanded="false" hidden><span></span><span></span></button>
    </div></header>
    <div class="page-progress" aria-hidden="true"></div>
    <main id="main">${body}</main>
    <footer class="wrap">${brand}
      <nav aria-label="Club links">
        <a href="/community#team">Meet our team</a> <a href="/portfolio">Portfolio</a>
        <a href="/#connect">Connect with the President</a>
        <a href="/club" rel="nofollow" aria-label="Admin panel, president only">
          <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></svg>Admin panel</a>
      </nav>
      <a href="#top" class="back-top">Back to top ↑</a>
    </footer>`, theme, !!intro);
}

export function problem(status, message, href='/', label='Back home') {
  return document('Please check', `<main class="wrap narrow section">
    ${brand}<p class="eyebrow">${status}</p><h1 class="medium">Something needs attention.</h1>
    <p class="lead">${escape(message)}</p>${button(href, label)}</main>`);
}

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
