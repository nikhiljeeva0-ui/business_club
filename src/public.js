import { page, arrow, button, check, two, art, escape as h, schedule, HttpError } from './layout.js';
import { community, portfolio } from './community.js';
import { intro, connect } from './welcome.js';
import { phases, monthStates } from './plan.js';
import { labView } from './labs.js';
import { trackLinks, trackFor, tracks, illustration } from './tracks.js';

const monthLabel = id => 'Month ' + two(id);
const eventLink = e => '/events/' + e.id;
const count = months => months.filter(m => m.status === 'completed').length + ' of 12 months complete';
const empty = (message, href='/roadmap', label='Explore the roadmap') =>
  `<div class="empty"><p>${h(message)}</p>${button(href, label, 'plain')}</div>`;
import { validEvent, isPractice } from './students.js';

function home({months, planned, completed, highlights=[]}, params) {
  const calendar = planned.filter(e=>!isPractice(e));
  const focus = months.find(m=>m.status==='current') || months.find(m=>m.status==='planned') || months[11];
  return page('Home', 'Home', `
    <section class="wrap cover-story" aria-label="PW IOI Business Club">
      <div>
        <p class="edition-label">PW Institute of Innovation &nbsp; / &nbsp; 2026–27</p>
        <h1><span>Learn Together,</span><span>Build Together,</span><span><em>Grow Together</em></span></h1>
        <p class="dek">Solve a business case, launch a campaign or build a venture with students on campus.</p>
        <div class="story-links">
          <a class="join" href="#tracks">Explore tracks ${arrow}</a>
          <a href="/roadmap">View roadmap ${arrow}</a>
        </div>
      </div>
      <figure class="sketch">
        <svg width="0" height="0" aria-hidden="true"><filter color-interpolation-filters="sRGB" id="inkwash">
          <feColorMatrix type="saturate" values="0"/>
          <feComponentTransfer>
           <feFuncR type="table" tableValues=".035 .03 .15 .56 1 1"/>
           <feFuncG type="table" tableValues=".115 .24 .49 .77 .955 1"/>
           <feFuncB type="table" tableValues=".17 .295 .48 .715 .915 1"/>
          </feComponentTransfer></filter></svg>
        <img src="/art/club.webp" alt="Three students sharing an idea over a sketchbook and laptop" width="1448" height="1086" fetchpriority="high">
      </figure>
    </section>
    ${trackLinks()}
    <section class="wrap manifesto" aria-label="How we work">
      <div class="cinema">
        <video id="campus-film" muted playsinline loop preload="none" poster="/media/campus.webp" aria-hidden="true" src="/media/campus.mp4"></video>
      <div class="film-controls" hidden>
        <button type="button" id="film-toggle" aria-controls="campus-film" aria-label="Play video">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor">
            <path class="play-icon" d="M7 4 20 12 7 20Z"/><path class="pause-icon" d="M6 5h4v14H6zm8 0h4v14h-4z"/>
          </svg>
        </button>
        <div class="film-caption" aria-hidden="true">
          <span>Find your people.</span>
          <div class="film-meter"><i></i><i></i><i></i><i></i></div>
        </div>
      </div>
      </div>
      <div class="manifesto-copy">
        <p class="eyebrow">From idea to launch</p>
        <h2><span>Find a problem.</span> <span>Form a team.</span> <span>Test the idea.</span></h2>
        <a class="text-link" href="/labs/startup">Try the startup challenge ${arrow}</a>
      </div>
    </section>
    <section class="year-band reveal"><div class="wrap">
      <div class="heading"><p class="eyebrow">The club roadmap</p><span>${count(months)}</span></div>
      <h2><span>Learn.</span> <span>Collaborate.</span> <span><em>Build.</em></span></h2>
      <div class="year-now">
        <p class="eyebrow">${monthLabel(focus.id)} &nbsp; / &nbsp; ${monthStates[focus.status]}</p>
        <h3>${h(focus.title)}</h3><p>${h(focus.outcome)}</p>
        ${button('/roadmap?month='+focus.id+'#focus','See the challenge','plain')}
      </div>
      <div class="phase-links">${phases.map(([,name],i)=>`<a href="/roadmap?phase=${i+1}"><span>Months ${two(4*i+1)}–${two(4*i+4)}</span><b>${name}</b>${arrow}</a>`).join('')}</div>
    </div></section>
    <section class="wrap campus reveal">
      <div class="heading"><h2>On the calendar.</h2>${button('/events','All events','plain')}</div>
      ${calendar.length?calendar.slice(0,4).map(e=>`<a class="campus-item tone-${trackFor(e)}" href="${eventLink(e)}">
        <span>${e.starts?schedule(e.starts):monthLabel(e.month)}</span><h3>${h(e.title)}</h3>
        <b>${h(e.kind)}</b>${arrow}</a>`).join(''):'<p>We’re planning the next session.</p>'}
      ${completed.length?`<a class="text-link recent" href="${eventLink(completed[0])}">Latest recap · ${h(completed[0].title)} ${arrow}</a>`:''}
    </section>
    <section class="wrap community reveal">
      <h2>One campus,<br> <em>many clubs.</em></h2>
      <div><p class="lead">How could we help a tech team find its first users, or a sports club pitch a sponsor?</p>
        <p>We plan to work with other clubs on research, promotion and events. Each team keeps its own voice and shares the credit.</p>
        ${button('/roadmap?month=7#focus','Explore partnerships','plain')}</div>
    </section>
    <section class="wrap campus-links">
      ${highlights.filter(r=>r.kind==='photo').slice(0,1).map(r=>`<figure><img loading="lazy" src="/gallery/${r.id}" alt="${h(r.title)}"><figcaption>${h(r.body)}</figcaption></figure>`).join('')}
      <div><a href="/community#team">Meet our team ${arrow}</a>
      <a href="/community#achievements">Member achievements ${arrow}</a>
      <a href="/portfolio">Project portfolio ${arrow}</a></div>
    </section>
    ${connect(params.get('sent')==='1')}`, { theme:'home', intro: intro() });
}


function roadmap({months, events, work}, params) {
  const selected = Number(params.get('month'));
  const first = months.find(m=>m.status==='current') || months.find(m=>m.status==='planned') || months[11];
  const active = months.find(m=>m.id===selected);
  const phase = active ? Math.floor((selected-1)/4) : ['1','2','3'].includes(params.get('phase'))
    ? Number(params.get('phase'))-1 : Math.floor((first.id-1)/4);
  const [, title, weights] = phases[phase];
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
  const practice = {1:'business', 3:'budget', 5:'marketing', 6:'marketing', 9:'startup', 10:'startup'}[selected];
  const aside = active ? `<section id="focus" class="detail" tabindex="-1">
    <a class="close" aria-label="Close month" href="/roadmap?phase=${phase+1}">×</a>
    <p class="eyebrow">${monthLabel(selected)} &nbsp; / &nbsp; ${monthStates[active.status]}</p>
    <h2>${h(active.title)}</h2><p>${h(active.focus)}</p><h3>What you’ll make</h3><p>${h(active.outcome)}</p>
    ${events.filter(e=>e.month===selected).map(e=>button(eventLink(e),e.title,'plain')).join(' ')}
    ${practice && !events.some(e=>e.month===selected && e.lab===practice && e.status==='planned')?button('/labs/'+practice,tracks[practice].line,'plain'):''}
    ${work.some(w=>w.month===selected)?button('/recaps#work','Student work','plain'):''}
    </section>` : `<aside class="milestone">
      <a href="/roadmap?month=${milestone}#focus">
        <div class="oval">${art(flagship?.art || ['coins','marketing','rocket'][phase],'',true)}</div>
        <p class="eyebrow">${monthLabel(milestone)} &nbsp; / &nbsp; ${flagship?'Flagship':'Focus'}</p>
        <h2>${h(flagship?.title || months[milestone-1].title)}</h2>
        <p>${h(flagship?.summary || months[milestone-1].outcome)}</p>
      </a>${phase===2 ? button('/roadmap?month=12#focus','Month 12 · '+ (expo?.title || months[11].title),'plain'):''}
    </aside>`;
  return page('Roadmap', title, `<div class="wrap section road tone-${['business','marketing','startup'][phase]}">
    <p class="eyebrow section-kicker">12 months &nbsp; / &nbsp; 3 phases</p><div class="heading"><h1>The year ahead.</h1><p>${count(months)}</p></div>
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
  return `<a class="card tone-${trackFor(e)}" href="${eventLink(e)}">
    <div class="cover">${art(e.art, '', true)}${arrow}</div>
    <p class="eyebrow"><span>${monthLabel(e.month)}</span> / <span>${h(e.kind)}</span></p>
    <h2>${h(e.title)}</h2>
    <p>${h(e.status === 'completed' ? e.recap.slice(0,100)+(e.recap.length>100?'…':'') : e.summary)}</p>
    ${e.starts ? `<p class="when">${schedule(e.starts)}</p>` : ''}
    ${validEvent(e)?`<strong class="card-action">${e.starts?'Register for event':'Join interest list'} ↗</strong>`:''}
  </a>`;
}

function eventsView({planned, completed}, past) {
  const list = past ? completed : planned.filter(e=>!isPractice(e));
  const practice = past ? [] : planned.filter(isPractice);
  return page('Events', 'Club events', `<div class="wrap section">
    <p class="eyebrow section-kicker">Workshops &amp; challenges</p><div class="heading"><h1>Club events.</h1>
      <nav class="tabs" aria-label="Filter events"><a href="/events" ${past?'':'aria-current="page"'}>Upcoming</a>
      <a href="/events?show=completed" ${past?'aria-current="page"':''}>Completed</a></nav>
    </div>${list.length ? `<div class="cards${list.length===4?' four-events':''}">${list.map(card).join('')}</div>` : empty(past?'Completed events will appear here after the club publishes a recap.':'The next event is still being planned.')}
    ${practice.length?`<section class="practice-list"><h2>Practice activities.</h2>
      ${practice.map(e=>`<a class="practice-link tone-${trackFor(e)}" href="${eventLink(e)}">
        ${illustration(trackFor(e))}<div><h3>${h(e.title)}</h3><p>${h(e.summary)}</p></div>${arrow}</a>`).join('')}
    </section>`:''}
  </div>`);
}

function recaps({completed,work}) {
  return page('Recaps', 'Recaps', `<div class="wrap section">
    <p class="eyebrow section-kicker">Campus archive</p><div class="heading"><h1>What we did.</h1>${completed.length ? button('/events','Upcoming events','plain') : ''}</div>
    ${completed.length ? `<div class="cards">${completed.map(card).join('')}</div>` :
      `<div class="archive-empty tone-business"><div>
        <h2>After the first event</h2>
        <p>We’ll share what students tried, what worked and what they’d change next time.</p>
        ${button('/events','See what’s planned','plain')}</div>${illustration('business')}</div>`}
    <section id="work" class="work"><h2>Student work.</h2>${button('/portfolio','Project portfolio','plain')}
      ${work.length ? work.map(w=>`<a class="work-row" href="${h(w.url)}" target="_blank" rel="noopener noreferrer">
       <span class="eyebrow">${monthLabel(w.month)}</span><div><h3>${h(w.title)}</h3><p>${h(w.summary)}</p></div>${arrow}</a>`).join('') :
       '<p>Published projects, worksheets and presentations will appear here.</p>'}
    </section></div>`);
}

function eventView(e, data) {
  const isPast = e.status === 'completed';
  const key = trackFor(e);
  const related = data.work.filter(w=>w.month===e.month);
  const back = `<a href="/${isPast?'recaps':'events'}">← ${isPast?'Recaps':'Events'}</a> <span>/</span> ${h(e.kind)}`;
  const info = `<div class="event-info" id="event-details">
    <a class="text-link" href="/roadmap?month=${e.month}#focus">${monthLabel(e.month)} ${arrow}</a>
    <span>${e.starts ? schedule(e.starts) : isPast ? 'Completed' : 'Date to be announced'}</span>
    ${e.venue ? `<span>${h(e.venue)}</span>` : ''}
    ${validEvent(e) ?
      button('/register?event='+e.id,e.starts?'Register for event':'Join interest list') : ''}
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
      ${button('/labs/'+key,e.lab ? tracks[key].line : 'Explore '+tracks[key].name)}
    </div><div class="poster">${art(e.art,'',true)}</div></div></div>`, {theme:tracks[key].theme});
}

export function publicView(path, params, data) {
  if (path==='/') return home(data,params);
  if (path==='/community') return community(data);
  if (path==='/portfolio') return portfolio(data,params);
  if (path==='/roadmap') return roadmap(data,params);
  if (path==='/events') return eventsView(data, params.get('show')==='completed');
  if (path==='/recaps') return recaps(data);
  if (/^\/events\/\d+$/.test(path)) {
    const event = data.events.find(e=>String(e.id)===path.split('/')[2]);
    if (event) return eventView(event,data);
  }
  if (path.startsWith('/labs/') && Object.hasOwn(tracks,path.slice(6))) {
    const key=path.slice(6);
    return labView(key,undefined,undefined,'','',data);
  }
  throw new HttpError(404,'This page is unavailable.');
}
