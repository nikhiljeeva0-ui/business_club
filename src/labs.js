import { page, button, art, escape as h } from './layout.js';
import { labs } from './plan.js';

const titles = {budget:'Finance 101', trading:'Trading floor', startup:'Zero to Hero'};
const parts = ['Essentials', 'Wants', 'Savings'];

function budget(title) {
  return `<div class="split lab" id="budget"><div>
    <h1>${title==='Finance 101'?'Finance <em>101</em>':h(title)}</h1>
    <p class="lead">Build a sample monthly budget.</p>
    <div class="amounts">${parts.map((name,i)=>`
      <label><span><i></i>${name}</span><span>₹ <input type="number" min="0" max="999999" step="100" value="${[5000,3000,2000][i]}" aria-label="${name} in rupees"></span></label>`).join('')}
    </div>
    <button class="text-link" id="restore">Reset amounts ↺</button>
    </div>
    <div class="donut"><svg viewBox="0 0 240 240" aria-hidden="true">
      <circle cx="120" cy="120" r="100" stroke="#e8e3dc"/>
      ${parts.map(()=>'<circle cx="120" cy="120" r="100" pathLength="100" stroke-dasharray="0 100"/>').join('')}
    </svg><div><strong id="total" aria-live="polite">₹10,000</strong>Monthly budget</div>
    ${art('coins','',true)}</div>
    </div>`;
}

function trading(title) {
  return `<div class="trading lab"><div class="trade-intro">
    <h1>${h(title)}</h1><p class="lead">Virtual shares. Fictional prices.</p>
    <div class="arch">${art('bull','Painted market bull',true)}</div></div>
    <div class="chart">
    <div class="row"><h2>Campus Coffee</h2><span class="badge">Paper trading</span></div>
    <div class="row"><div><strong id="price">₹83.00</strong> <b id="change">0%</b></div>
      <div class="tabs" aria-label="Chart style"><button aria-pressed="true" id="sticks">Candles</button><button aria-pressed="false" id="line">Line</button></div></div>
    <svg id="plot" viewBox="0 0 610 280" role="img" aria-label="Campus Coffee fictional prices over 25 sessions"></svg>
    <div class="row scrub"><label for="session">Session <output id="day">01</output> / 25</label>
      <input type="range" min="1" max="25" value="1" id="session">
      <button class="text-link" id="replay">Replay ↺</button>
    </div>
    <div class="quote" id="ohlc">
      ${['Open','High','Low','Close'].map(label=>`<span>${label} <b></b></span>`).join('')}
    </div>
    <noscript>Enable JavaScript to play the fictional price series.</noscript>
    </div></div>
    <details class="case"><summary>Try a paper trade · Session 13</summary>
      <p>Cup sales rose 20%, but profit fell 10%. You have 10 virtual shares at ₹100 each and ₹500 in cash. What would you do before the next session?</p>
      <div class="trade-actions" aria-label="Paper trade choices">
        <button data-quantity="5" aria-pressed="false">Buy 5</button>
        <button data-quantity="0" aria-pressed="false">Hold</button>
        <button data-quantity="-5" aria-pressed="false">Sell 5</button>
      </div>
      <div aria-live="polite" id="result"></div>
      <button id="reset-trade" class="text-link" hidden>Try again ↺</button>
    </details>
    <details class="case"><summary>What does one candle tell you?</summary>
      <p>The body runs from the opening price to the closing price. Green means the close was higher. Orange means it was lower. The thin wick shows the highest and lowest traded prices in that session.</p>
      <p>Try dragging to a falling session. How much would ten paper shares have changed in value since the first opening?</p>
      <b id="holding"></b>
    </details>`;
}

const stages = [
  ['09', 'Find a problem', 'Students lose their break waiting for coffee.', 'coffee', 'Idea'],
  ['09', 'Check demand', 'Ask classmates when they buy coffee and how long they wait.', 'coffee', 'Ask'],
  ['10', 'Build a prototype', 'Try a pre-order form with one drink and a pickup time.', 'coffee', 'Test'],
  ['11', 'Test the market', 'Run an approved pilot. Track wait times and feedback.', 'stall', 'Pilot'],
  ['12', 'Campus Startup Expo', 'Open the stall. Show what sold and what it cost.', 'stall', 'Launch']
];

function startup(title) {
  return `<div class="split lab" id="startup">
    <div><h1>${title==='Zero to Hero'?'Zero to <em>Hero.</em>':h(title)}</h1>
    <strong id="percent">0%</strong>
    <div class="milestones" aria-label="Startup stages">
      ${stages.map(([,name],i)=>
        `<button aria-label="${name}" aria-pressed="${i===0}"></button>`).join('')}
    </div>
    <div id="stage">${stages.map(([month,name,description,image,label],i)=>
      `<div aria-hidden="${i!==0}" data-image="${image}" data-label="${label}">
        <span class="eyebrow">Month ${month}</span><h2>${name}</h2><p>${description}</p>
      </div>`).join('')}</div>
    <div class="actions"><button id="previous" class="text-link">← Back</button>
    <button id="play" class="btn secondary">Pause</button><button id="forward" class="text-link">Next →</button></div>
    </div><div class="startup-art"><div class="arch">${art('coffee','Sample student venture',true)}</div>
    <b id="stamp">Idea</b></div></div>`;
}

export function labView(name, title=titles[name], back, info='', description='') {
  const next = {budget:'trading',trading:'startup',startup:'budget'}[name];
  const content = {budget,trading,startup}[name](title);
  return page('Events',title,`<div class="wrap section activity">
    <p class="crumb">${back || '<a href="/events">← Events</a> <span>/</span> Practice lab'}</p>
    ${content}
    <div class="lab-bottom"><div>${info || '<p>Practice only. No personal information is saved.</p>'}
      ${description ? `<p class="prose lab-description">${h(description)}</p>` : ''}
    </div>${button('/labs/'+next,labs[next])}</div>
    </div>`, {dark:name==='trading'});
}
