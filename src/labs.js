import { page, button, art, two, escape as h } from './layout.js';
import { tracks, trackFor, illustration } from './tracks.js';

const titles = {business:'Price your first cup', marketing:'Make it memorable', budget:'Finance 101', trading:'Trading floor', startup:'Zero to Hero'};
const parts = ['Essentials', 'Wants', 'Savings'];

function business(title) {
  return `<div class="split lab" id="business">
    <div>
      <h1>${title===titles.business?'Price your <em>first cup.</em>':h(title)}</h1>
      <p class="lead">You’ve got a coffee stall at the college fest. How many cups will cover your costs?</p>
      <p>The stall costs ₹600 for the day. Ingredients and a cup cost ₹20 per serving.</p>
      <div class="case-sliders">
        <label>Price per cup <output id="unit-price" for="price-input">₹40</output>
          <input type="range" min="20" max="80" step="5" value="40" id="price-input"></label>
        <label>Cups sold <output id="volume" for="cups">40</output>
          <input type="range" min="0" max="120" value="40" id="cups"></label>
      </div>
    </div>
    <section class="receipt" aria-label="Sample profit statement" aria-live="polite">
      <p class="eyebrow">Campus Coffee &nbsp; / &nbsp; Day 01</p>
      <h2 id="profit-label">Profit</h2><strong id="profit">₹200</strong>
      <dl><dt>Sales</dt><dd id="sales">₹1,600</dd>
        <dt>Serving costs</dt><dd id="cost">₹800</dd><dt>Stall fee</dt><dd>₹600</dd></dl>
      <p id="break-even">You need 30 cups to cover costs.</p>
      <p class="question">What if a higher price means fewer buyers?</p>
    </section>
  </div>`;
}

function marketing(title) {
  return `<div class="split lab" id="marketing">
    <div>
      <h1>${title===titles.marketing?'Make it <em>memorable.</em>':h(title)}</h1>
      <p class="lead">Create a campaign for the campus coffee stall. Who do you want to reach?</p>
      <div class="brief">
        <label>Audience<select id="audience"><option>Early class</option><option>Study group</option><option>Club team</option></select></label>
        <label>Offer<select id="offer"><option>Skip the queue</option><option>Group discount</option><option>Breakfast combo</option></select></label>
      </div>
      <p class="experiment" id="experiment">Put the poster near the morning lecture hall. Track how many people pre-order.</p>
    </div>
    <section class="poster-demo tone-marketing" aria-label="Campaign preview" aria-live="polite">
      <b>Campus Coffee</b>
      <h2 id="slogan">Class at nine?<br>Coffee at eight.</h2>
      ${illustration('marketing')}
      <p id="pitch">Pre-order now. Pick up between classes.</p>
      <small>College fest &nbsp; / &nbsp; Stall 01</small>
    </section>
  </div>`;
}


function budget(title) {
  return `<div class="split lab" id="budget"><div>
    <h1>${title==='Finance 101'?'Finance <em>101</em>':h(title)}</h1>
    <p class="lead">Build a sample monthly budget.</p>
    <label class="income">Monthly income ₹ <input type="number" min="0" max="999999" id="income" value="10000"></label>
    <p id="balance" role="status"></p>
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
    <h1>${h(title)}</h1><p class="lead">Read the chart. Test your instincts.</p>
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
    <p class="simulation">Practice only. Campus Coffee and its prices are fictional.</p>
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

function relatedLinks(key, data) {
  const track = tracks[key];
  const event = data.planned.find(e=>trackFor(e)===key);
  const month = data.months.find(m=>m.id===track.month);
  return `<div class="related">
    ${button('/roadmap?month='+month.id+'#focus','Month '+two(month.id)+' · '+month.title,'plain')}
    ${event ? button('/events/'+event.id,'Upcoming · '+event.title,'plain') : button('/events','Club events','plain')}
  </div>`;
}

export function labView(name, title=titles[name], back, info='', description='', data) {
  const next = {business:'marketing',marketing:'startup',startup:'budget',budget:'trading',trading:'business'}[name];
  const content = {business,marketing,budget,trading,startup}[name](title);
  const track = tracks[name];
  return page(back?'Events':'Tracks',title,`<div class="wrap section activity">
    ${info.includes('/register?')?`<a class="event-shortcut" href="#event-details">${info.includes('Join interest list')?'Join interest list':'Register for event'} ↓</a>`:''}
    <p class="crumb">${back || `<a href="/#tracks">← All tracks</a> <span>/</span> ${track.name}`}</p>
    ${content}
    <div class="lab-bottom"><div>${info || relatedLinks(name,data)}
      ${description ? `<p class="prose lab-description">${h(description)}</p>` : ''}
    </div>${button('/labs/'+next,'Next · '+tracks[next].name)}</div>
    </div>`, {theme:track.theme});
}
