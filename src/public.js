import { page, arrow, button, check, two, mark, art, escape as h, schedule, HttpError } from './layout.js';
import { phases, monthStates } from './plan.js';
import { labView } from './labs.js';

const monthLabel = id => 'Month ' + two(id);
const eventLink = e => '/events/' + e.id;
const count = months => months.filter(m => m.status === 'completed').length + ' of 12 months complete';
const empty = (message, href='/roadmap', label='Explore the roadmap') =>
  `<div class="empty"><p>${h(message)}</p>${button(href, label, 'plain')}</div>`;
const icon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18 9 11l4 4 9-10m-8 0h8v8"/></svg>`;

function intro() {
  return `<div class="splash" aria-hidden="true">
    <svg class="candles" viewBox="0 0 900 350">${[68,42,81,52,76,112,72,54,103,57,63,38,82].map((size,i) => {
      const x=42+68*i, y=260-i*15+[0,-19,22,-12,4][i%5];
      return `<g transform="translate(${x} ${y})"><g class="stick">
        <path stroke="currentColor" stroke-width="4" d="M0 -${size/2+20}v${size+40}"/>
        <rect fill="currentColor" x="-12" y="-${size/2}" width="24" height="${size}" rx="1"/></g></g>`;
    }).join('')}</svg>
    <div class="splash-title">${mark}<b>PW IOI</b><em>Business Club.</em></div>
    <span>PW IOI &nbsp; · &nbsp; BUSINESS CLUB</span>
  </div>`;
}

function home({months, planned, completed}) {
  const next = planned[0], recent = completed[0];
  const focus = months.find(m=>m.status==='current') || months.find(m=>m.status==='planned') || months[11];
  const business = [...'Business'].map(c=>`<span>${c}</span>`).join('');
  return page('Home', 'Home', `
    <section class="hero">
      <div class="hero-art"><img src="/art/charge.webp" alt="A charging bull sculpted in ivory and cobalt paint" fetchpriority="high"><i></i><i></i><i></i></div>
      <div class="wrap hero-body">
        <div class="hero-copy">
          <p class="eyebrow">PW Institute of Innovation</p>
          <h1 aria-label="Business Club."><span class="letters" aria-hidden="true">${business}</span> <em aria-hidden="true">Club.</em></h1>
          <p class="tagline">Trade on paper. Build on campus.</p>
          <div class="actions">${button('/roadmap','See the roadmap')}
            <a class="text-link" href="/labs/trading">${icon} Paper trading</a></div>
        </div>
        ${next ? `<a class="next" href="${eventLink(next)}">${mark}<span class="eyebrow">Up next</span><b>${h(next.title)}</b>${arrow}</a>` : ''}
      </div>
    </section>
    <section class="wrap section reveal">
      <div class="heading"><h2>On campus.</h2><a class="text-link" href="/roadmap">${count(months)} ${arrow}</a></div>
      <div class="spot-grid">
        <a href="/roadmap?month=${focus.id}" class="spot blue">
          <span class="eyebrow">Roadmap &nbsp; / &nbsp; ${monthLabel(focus.id)}</span>
          <h3>${h(focus.title)}</h3><p>${h(focus.outcome)}</p>
          <span class="text-link">See the challenge ${arrow}</span>
        </a>
        ${recent ? `<a href="${eventLink(recent)}" class="spot">
          <span class="eyebrow">Latest recap &nbsp; / &nbsp; ${monthLabel(recent.month)}</span>
          <h3>${h(recent.title)}</h3><p>${h(recent.summary)}</p>
          <span class="text-link">Read the recap ${arrow}</span>${art(recent.art)}</a>`
        : `<a href="/labs/startup" class="spot"><span class="eyebrow">Startup programme &nbsp; / &nbsp; Months 09–12</span>
          <h3>Zero to Hero</h3><p>How does a long coffee queue turn into a campus business?</p>
          <span class="text-link">Follow the idea ${arrow}</span>${art('stall')}</a>`}
      </div>
    </section>
    <section class="wrap about reveal">
      <h2>Learn by <em>doing.</em></h2><div><p class="lead">We’re a student-led club at PW Institute of Innovation. We study companies, practise trading with virtual money and build small businesses together.</p>
      <p>Each week we take on a practical session. Each month we share a challenge. Once a quarter we bring the campus together for a flagship event.</p>
      ${button('/events','Explore club events','plain')}</div>
    </section>`, { intro: intro() });
}

function roadmap({months, events, work}, params) {
  const selected = Number(params.get('month'));
  const first = months.find(m=>m.status==='current') || months.find(m=>m.status==='planned') || months[11];
  const active = months.find(m=>m.id===selected);
  const phase = active ? Math.floor((selected-1)/4) : ['1','2','3'].includes(params.get('phase'))
    ? Number(params.get('phase'))-1 : Math.floor((first.id-1)/4);
  const [name, title, weights] = phases[phase];
  const tabs = phases.map(([label],i)=>`<a href="/roadmap?phase=${i+1}" ${phase===i?'aria-current="page"':''}>${label}</a>`).join('');
  const list = months.slice(phase*4,phase*4+4).map(m => {
    const state = m.status==='completed' ? `${check}<span class="sr">Completed</span>` :
      m.status==='current' || m.id===first.id ? `<span class="badge">${m.status==='current'?'In progress':'Up next'}</span>` : '<span class="ring"></span>';
    return `<a class="month" href="/roadmap?month=${m.id}#focus" ${active?.id===m.id?'aria-current="step"':''}>
      <span>M${two(m.id)}</span><b>${h(m.title)}</b>${state}${arrow}</a>`;
  }).join('');
  const milestone = [3,6,9][phase];
  const flagship = events.find(e=>e.month===milestone && !['trading','startup'].includes(e.lab));
  const expo = events.find(e=>e.month===12);
  const aside = active ? `<section id="focus" class="detail" tabindex="-1">
    <a class="close" aria-label="Close month" href="/roadmap?phase=${phase+1}">×</a>
    <p class="eyebrow">${monthLabel(selected)} &nbsp; / &nbsp; ${monthStates[active.status]}</p>
    <h2>${h(active.title)}</h2><p>${h(active.focus)}</p><h3>What you’ll make</h3><p>${h(active.outcome)}</p>
    ${events.filter(e=>e.month===selected).map(e=>button(eventLink(e),e.title,'plain')).join(' ')}
    ${work.some(w=>w.month===selected)?button('/recaps#work','Student work','plain'):''}
    </section>` : `<aside class="milestone">
      <a href="/roadmap?month=${milestone}#focus">
        <div class="oval">${art(flagship?.art || ['coins','marketing','rocket'][phase],'',true)}</div>
        <p class="eyebrow">${monthLabel(milestone)} &nbsp; / &nbsp; ${flagship?'Flagship':'Focus'}</p>
        <h2>${h(flagship?.title || months[milestone-1].title)}</h2>
        <p>${h(flagship?.summary || months[milestone-1].outcome)}</p>
      </a>${phase===2 ? button('/roadmap?month=12#focus','Month 12 · '+ (expo?.title || months[11].title),'plain'):''}
    </aside>`;
  return page('Roadmap', title, `<div class="wrap section road">
    <div class="heading"><h1>The year ahead.</h1><p>${count(months)}</p></div>
    <div class="steps">${months.map(m=>`<a href="/roadmap?month=${m.id}#focus" class="${m.status} ${first.id===m.id?'upcoming':''}" ${active?.id===m.id?'aria-current="step"':''} aria-label="${monthLabel(m.id)} · ${monthStates[m.status]}"></a>`).join('')}</div>
    <div class="road-grid"><div>
    <nav class="tabs" aria-label="Roadmap phases">${tabs}</nav>
    <div class="months">${list}</div></div>
    ${aside}
    <details><summary>How we spend our time</summary>
      <h3>${title}</h3>${['Learning','Practical activities','Collaboration','Entrepreneurship'].map((text,i)=>`<p class="metric">${text} <b>${weights[i]}%</b></p>`).join('')}
      <p>These targets adjust around exams and available resources.</p>
    </details></div>
    </div>`);
}

function card(e) {
  return `<a class="card" href="${eventLink(e)}">
    <div class="cover">${art(e.art, '', true)}</div>
    <p class="eyebrow"><span>${monthLabel(e.month)}</span> / <span>${h(e.kind)}</span></p>
    <h2><span>${h(e.title)}</span> ${arrow}</h2>
    <p>${h(e.status === 'completed' ? e.recap.slice(0,100)+(e.recap.length>100?'…':'') : e.summary)}</p>
    ${e.starts ? `<p class="when">${schedule(e.starts)}</p>` : ''}
  </a>`;
}

function eventsView({planned, completed}, past) {
  const list = past ? completed : planned;
  return page('Events', 'Club events', `<div class="wrap section">
    <div class="heading"><h1>Club events.</h1>
      <nav class="tabs" aria-label="Filter events"><a href="/events" ${past?'':'aria-current="page"'}>Upcoming</a>
      <a href="/events?show=completed" ${past?'aria-current="page"':''}>Completed</a></nav>
    </div>${list.length ? `<div class="cards">${list.map(card).join('')}</div>` : empty(past?'Completed events will appear here after the club publishes a recap.':'The next event is still being planned.')}
  </div>`);
}

function recaps({completed,work}) {
  return page('Recaps', 'Recaps', `<div class="wrap section">
    <div class="heading"><h1>What we did.</h1>${completed.length ? button('/events','Upcoming events','plain') : ''}</div>
    ${completed.length ? `<div class="cards">${completed.map(card).join('')}</div>` :
      empty('We’ll share what students made and learned after each event.', '/events','See what’s planned')}
    <section id="work" class="work"><h2>Student work.</h2>
      ${work.length ? work.map(w=>`<a class="work-row" href="${h(w.url)}" target="_blank" rel="noopener noreferrer">
       <span class="eyebrow">${monthLabel(w.month)}</span><div><h3>${h(w.title)}</h3><p>${h(w.summary)}</p></div>${arrow}</a>`).join('') :
       '<p>Published projects, worksheets and presentations will appear here.</p>'}
    </section></div>`);
}

function eventView(e, data) {
  const isPast = e.status === 'completed';
  const related = data.work.filter(w=>w.month===e.month);
  const back = `<a href="/${isPast?'recaps':'events'}">← ${isPast?'Recaps':'Events'}</a> <span>/</span> ${h(e.kind)}`;
  const info = `<div class="event-info">
    <a class="text-link" href="/roadmap?month=${e.month}#focus">${monthLabel(e.month)} ${arrow}</a>
    <span>${e.starts ? schedule(e.starts) : isPast ? 'Completed' : 'Date to be announced'}</span>
    ${e.venue ? `<span>${h(e.venue)}</span>` : ''}
  </div>`;
  if (e.lab && !isPast) return labView(e.lab, e.title, back, info, e.description);
  return page(isPast?'Recaps':'Events', e.title, `<div class="wrap section event-page">
    <p class="crumb">${back}</p><div class="split">
    <div class="event-copy">
      <p class="eyebrow">${isPast?'Completed':'Upcoming'}</p>
      <h1 class="medium">${h(e.title)}</h1>
      <p class="lead prose">${h(isPast ? e.recap : e.description)}</p>
      ${isPast && e.topics ? `<div class="topics">${e.topics.split(',').filter(t=>t.trim()).map(t=>`<span>${check} ${h(t.trim())}</span>`).join('')}</div>`:''}
      ${info}
      ${related.length?button('/recaps#work','Student work','plain'):''}
      ${e.lab?button('/labs/'+e.lab,'Try the activity'):''}
    </div><div class="poster">${art(e.art,'',true)}</div></div></div>`);
}

export function publicView(path, params, data) {
  if (path==='/') return home(data);
  if (path==='/roadmap') return roadmap(data,params);
  if (path==='/events') return eventsView(data, params.get('show')==='completed');
  if (path==='/recaps') return recaps(data);
  if (/^\/events\/\d+$/.test(path)) {
    const event = data.events.find(e=>String(e.id)===path.split('/')[2]);
    if (event) return eventView(event,data);
  }
  if (/^\/labs\/(budget|trading|startup)$/.test(path)) return labView(path.split('/')[2]);
  throw new HttpError(404,'This page is unavailable.');
}
