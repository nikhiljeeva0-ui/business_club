const find = selector => document.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const money = new Intl.NumberFormat('en-IN', {maximumFractionDigits: 2});
const rupees = value => '₹' + money.format(value);

if (!reduced && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const item of entries) {
      if (item.isIntersecting) {
        item.target.classList.add('shown');
        reveal.unobserve(item.target);
      }
    }
  }, { threshold: .1 });
  document.querySelectorAll('.reveal').forEach(element => {
    element.classList.add('watch');
    reveal.observe(element);
  });
}

function budget() {
  const inputs = [...document.querySelectorAll('.amounts input')];
  const rings = document.querySelectorAll('.donut circle:not(:first-child)');
  function draw() {
    const values = inputs.map(input => Math.min(999999, Math.max(input.valueAsNumber || 0, 0)));
    const sum = values.reduce((a,b)=>a+b,0);
    find('#total').textContent = rupees(sum);
    let offset=0;
    rings.forEach((circle,i) => {
      const share = sum ? values[i]*100/sum : 0;
      circle.setAttribute('stroke-dasharray', Math.max(0,share-.35) + ' 100');
      circle.setAttribute('stroke-dashoffset', -offset);
      offset += share;
    });
  }
  inputs.forEach(input => {
    input.addEventListener('input',draw);
    input.addEventListener('change',()=>{
      input.value = Math.round(Math.min(999999,Math.max(0,input.valueAsNumber || 0)));
      draw();
    });
  });
  find('#restore').onclick=()=>{ inputs.forEach(input=>input.value=input.defaultValue); draw(); };
  requestAnimationFrame(()=>requestAnimationFrame(draw));
}

function trading() {
  const prices=[83,87,91,87,89,94,98,94,91,93,96,101,104,100,97,101,106,103,109,112,107,111,116,113,119,121];
  const range=find('#session'), svg=find('#plot');
  const x=i=>12+22*i, y=p=>250-(p-75)*4.5;
  const rows=prices.slice(1).map((close,i)=>{
    const open=prices[i], high=Math.max(open,close)+2+i%4, low=Math.min(open,close)-2-i%3;
    return {open,close,high,low};
  });
  const grid=[80,90,100,110,120].map(v=>
    `<path d="M0 ${y(v)}h554" stroke="#354768"/><text x="570" y="${y(v)+6}">${v}</text>`).join('')+
    [1,6,12,18,25].map(i=>`<text x="${x(i-1)-7}" y="271">${String(i).padStart(2,'0')}</text>`).join('');
  const sticks = rows.map(({open,high,low,close},i)=>
    `<g color="${open<close?'#81e9bf':'#ff905c'}">
    <path d="M${x(i)} ${y(high)}V${y(low)}" stroke="currentColor" stroke-width="2"/>
    <rect fill="currentColor" x="${x(i)-6}" y="${y(Math.max(open,close))}" width="12" height="${Math.abs(y(open)-y(close))}" rx="1"/></g>`);
  let line=false, timer;
  function draw() {
    const day=range.valueAsNumber;
    const {open,high,low,close}=rows[day-1];
    const movement=close-prices[0];
    const path='M0 '+y(prices[0]) + rows.slice(0,day).map((r,i)=>' L'+x(i)+' '+y(r.close)).join('');
    svg.innerHTML=grid+(line?
      `<path d="${path}" stroke="#81e9bf" fill="none" stroke-width="4" stroke-linejoin="round"/>
       <circle cx="${x(day-1)}" cy="${y(close)}" r="6" fill="#81e9bf"/>` : sticks.slice(0,day).join(''));
    find('#price').textContent='₹'+close.toFixed(2);
    find('#change').textContent=(movement>=0?'+':'')+(movement/prices[0]*100).toFixed(1)+'%';
    find('#day').textContent=String(day).padStart(2,'0');
    find('#ohlc').textContent='Open ₹'+open+'   High ₹'+high+'   Low ₹'+low+'   Close ₹'+close;
    find('#holding').textContent='10 shares × ('+rupees(close)+' − '+rupees(prices[0])+') = '+rupees(10*movement);
  }
  function replay() {
    clearInterval(timer);
    range.value=1;
    draw();
    timer=setInterval(()=>{
      range.stepUp();
      draw();
      if (range.valueAsNumber===rows.length) clearInterval(timer);
    },150);
  }
  find('#replay').onclick=replay;
  for (const id of ['line','sticks']) {
    find('#'+id).onclick=()=>{
      line=id==='line';
      find('#line').setAttribute('aria-pressed',String(line));
      find('#sticks').setAttribute('aria-pressed',String(!line));
      draw();
    };
  }
  range.oninput=()=>{clearInterval(timer);draw();};
  if (reduced) { range.value=25;draw(); } else replay();

  // One independent classroom case. All choices stay in this tab.
  const choices = document.querySelectorAll('[data-quantity]');
  const reset = find('#reset-trade');
  const result = find('#result');
  function showSession(day) {
    clearInterval(timer);
    range.value=day;
    draw();
  }
  const casePanel = result.closest('details');
  casePanel.ontoggle=()=>{
    if (casePanel.open && !result.hasChildNodes()) showSession(13);
  };
  for (const choice of choices) {
    choice.onclick=()=>{
      const quantity=Number(choice.dataset.quantity);
      const initial=prices[13], next=prices[14];
      const shares=10+quantity, cash=500-quantity*initial;
      const total=cash+shares*next, change=total-(10*initial+500);
      showSession(14);
      for (const button of choices) button.setAttribute('aria-pressed',String(button===choice));
      const summary=document.createElement('b');
      summary.textContent='Session 14 · '+shares+' shares × '+rupees(next)+' + '+rupees(cash)+' cash = '+rupees(total);
      const lesson=document.createElement('p');
      lesson.textContent='Your portfolio '+(change<0?'fell':'rose')+' by '+rupees(Math.abs(change))+
        '. Rent rose after the second kiosk opened. What would you check before opening a third?';
      result.replaceChildren(summary,lesson);
      reset.hidden=false;
    };
  }
  reset.onclick=()=>{
    showSession(13);
    for (const button of choices) button.setAttribute('aria-pressed','false');
    result.replaceChildren();
    reset.hidden=true;
    choices[0].focus();
  };
}

function startup() {
  const scenes=[
    ['09','Students lose their break waiting for coffee.','coffee','Idea'],
    ['09','Ask classmates when they buy coffee and how long they wait.','coffee','Ask'],
    ['10','Try a pre-order form with one drink and a pickup time.','coffee','Test'],
    ['11','Run an approved pilot. Track wait times and feedback.','stall','Pilot'],
    ['12','Open the stall. Show what sold and what it cost.','stall','Launch']
  ];
  const dots=[...document.querySelectorAll('.milestones button')];
  let index=0, running=!reduced, timer, progress=0, frame;
  const play=find('#play');
  function draw(next) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    index=next;
    const [month,description,image,label]=scenes[index];
    const stage=find('#stage');
    stage.querySelector('span').textContent='Month '+month;
    stage.querySelector('h2').textContent=dots[index].getAttribute('aria-label');
    stage.querySelector('p').textContent=description;
    const picture=find('.startup-art img');
    picture.src='/art/'+image+'.webp';
    find('#stamp').textContent=label;
    if (!reduced) stage.animate([{opacity:.3,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:440});
    dots.forEach((button,i)=>{
      button.classList.toggle('done',i<=index);
      button.setAttribute('aria-pressed',String(i===index));
    });
    const start=performance.now(), from=progress;
    function tick(t) {
      const fraction=reduced?1:Math.min(1,(t-start)/850);
      progress=from+(index*25-from)*(1-(1-fraction)**3);
      find('#percent').textContent=Math.round(progress)+'%';
      if(fraction<1) frame=requestAnimationFrame(tick);
    }
    tick(start);
    if(index===4) running=false;
    play.textContent=index===4?'Replay':running?'Pause':'Play';
    find('#previous').disabled=index===0;
    find('#forward').disabled=index===4;
    if(running) timer=setTimeout(()=>draw(index+1),3400);
  }
  function choose(next) { running=false; draw(next); }
  dots.forEach((dot,i)=>dot.onclick=()=>choose(i));
  play.onclick=()=>{ running=!running;draw(index===4?0:index); };
  find('#previous').onclick=()=>choose(index-1);
  find('#forward').onclick=()=>choose(index+1);
  draw(0);
}

if (find('#budget')) budget();
if (find('#plot')) trading();
if (find('#startup')) startup();

const status=find('#event-status');
if (status) {
  function sync() {
    const completed=status.value==='completed';
    find('#recap').required=completed;
    find('#finish').hidden=!completed;
    find('#submit').textContent=completed?'Publish recap':status.value==='draft'?'Save draft':'Publish event';
  }
  status.onchange=sync;
  sync();
}

for (const form of document.querySelectorAll('form[data-confirm]')) {
  form.onsubmit=()=>confirm('Remove this entry permanently?');
}
