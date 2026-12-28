import { arrow } from './layout.js';

// The public tracks use the same activity IDs as the member event editor.
export const tracks = {
  business: { name:'Business', line:'Solve a pricing case', month:1, theme:'business' },
  marketing: { name:'Marketing', line:'Create a campaign', month:5, theme:'marketing' },
  startup: { name:'Startups', line:'Go from idea to launch', month:9, theme:'startup' },
  budget: { name:'Finance', line:'Build a budget', month:3, theme:'budget' },
  trading: { name:'Trading', line:'Try a paper trade', month:3, theme:'night' }
};

const prompts = {
  business:'What should a cup of campus coffee cost?',
  marketing:'Which offer will bring students back?',
  startup:'Can a campus problem become a venture?',
  budget:'Will your money last the month?',
  trading:'Would you buy, hold or sell in a simulation?'
};

const drawings = {
  business: `<g transform="rotate(-9 58 46)">
    <path fill="currentColor" d="M13 33h83v48H13z"/>
    <rect x="18" y="27" width="83" height="49" rx="5" fill="var(--tint)"/>
    <path d="M46 27v-7q0-5 5-5h17q5 0 5 5v7m-22 0v-7h17v7"/>
    <path fill="currentColor" d="M18 33q0-6 5-6h73q6 0 5 6v9l-36 8H53l-35-8Z"/>
    <path fill="var(--tint)" d="M53 43h12v14H53zm-26 6v21m5-20v20m59-21v21"/>
    </g><path d="M8 24l-5-5m16 0-4-11m11 8 1-6M101 8v12m-6-6h12"/>`,
  marketing: `<g transform="rotate(-16 60 48)">
    <path fill="currentColor" d="M29 55h13l8 28H37z"/>
    <path fill="var(--tint)" d="M19 33h25q13 0 38-17v59Q59 57 44 57H19q-8-12 0-24Z"/>
    <path fill="currentColor" d="M20 33h26v24H20Q12 45 20 33Z"/>
    <ellipse fill="var(--tint)" cx="82" cy="45" rx="10" ry="31"/>
    <path fill="currentColor" d="M74 35q16 10 0 20Z"/>
    <path d="M34 33v24m16-19q11-2 17-6"/>
    </g><path d="m95 15 6-9m1 20 11-6m-9 18 10 1M5 38l9 3m-4-15 9 7"/>`,
  startup: `<g transform="rotate(35 60 44)">
    <path fill="currentColor" d="M45 43Q26 52 31 77l17-13h24l17 13q4-24-14-34"/>
    <path fill="var(--tint)" d="M46 65Q32 32 60 3q28 28 14 62Z"/>
    <path fill="currentColor" d="M47 21 60 3l13 18zM49 65h22l-3 7H52Z"/>
    <circle cx="60" cy="39" r="8" fill="currentColor"/>
    <path d="m53 78-2 8m9-9v16m7-15 2 7M75 36v9"/>
    </g><path d="M23 10v16m-8-8h16M16 67 6 77m93-33v12m-6-6h12M50 80l-8 8"/>`,
  budget: `<g transform="rotate(-9 60 47)">
    <path fill="currentColor" d="M16 35q0-5 7-6L84 17q5-1 5 5v55H22q-6 0-6-6Z"/>
    <path fill="var(--tint)" d="M31 38 53 5l31 20-22 35Z"/>
    <path d="M36 38 55 12l22 15-8 12"/>
    <path fill="var(--tint)" d="M16 35h75q5 0 5 5v36q0 6-6 6H22q-6 0-6-6Z"/>
    <path fill="currentColor" d="M101 49H78a10 10 0 0 0 0 20h23Z"/>
    <circle cx="79" cy="59" r="3" fill="var(--tint)"/>
    <path d="M26 42h32M24 72h8m5 0h5"/>
    </g><path d="m8 23 8 4M19 11l6 9M97 6v15m-7-7h14"/>`,
  trading: `<path d="M14 12v66h94M24 60V33m19 34V40m20 15V22m21 16V9"/>
    <path fill="currentColor" d="M19 39h10v14H19zM58 30h10v18H58zm21-16h10v17H79Z"/>
    <path d="M38 46h10v14H38zM56 70l18-14 10 5 22-20m-14 2 14-2-1 14"/>`
};

export function illustration(key) {
  return `<svg class="drawing" viewBox="0 0 120 96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawings[key]}</svg>`;
}

export function trackLinks() {
  return `<section class="wrap tracks" id="tracks" aria-labelledby="track-title">
    <div class="track-heading">
      <h2 id="track-title">Explore our tracks<span>.</span></h2>
      <div class="actions">
        <a class="text-link" href="/dashboard">Dashboard ${arrow}</a>
        <a class="btn" href="/join">Join the club ${arrow}</a>
      </div>
    </div>
    <div class="track-grid">${Object.entries(tracks).map(([key,t])=>
      `<a href="/labs/${key}" class="track tone-${key}">
        <div class="track-front">${illustration(key)}${arrow}<h3>${t.name}</h3><span>${t.line}</span></div>
        <div class="track-back" aria-hidden="true"><strong>${t.name}</strong>
          <p>${prompts[key]}</p><b>Try it ${arrow}</b></div>
      </a>`).join('')}</div>
  </section>`;
}

export function trackFor(event) {
  if (event.lab && Object.hasOwn(tracks,event.lab)) return event.lab;
  if (event.month>=9) return 'startup';
  if (event.month>=5 && event.month<=7) return 'marketing';
  return event.month===3 ? 'budget' : 'business';
}
