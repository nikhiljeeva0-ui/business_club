import { campusFilm, scrollMotion } from './film.js?v=27';

const find = selector => document.querySelector(selector);
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const reduced=motion.matches;
if (find('#campus-film')) campusFilm(find('#campus-film'),motion);
scrollMotion(motion);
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
  document.querySelectorAll('.reveal,.track-grid').forEach(element => {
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
    const total=find('#total');
    total.textContent=rupees(sum);
    const left=Math.min(999999,Math.max(0,find('#income').valueAsNumber||0))-sum;
    find('#balance').textContent=left<0?rupees(-left)+' over budget':left>0?rupees(left)+' left to allocate':'Budget balanced';
    total.classList.toggle('long-total',total.textContent.length>8);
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
  find('#income').oninput=draw;
  find('#restore').onclick=()=>{ find('#income').value='10000'; inputs.forEach(input=>input.value=input.defaultValue); draw(); };
  requestAnimationFrame(()=>requestAnimationFrame(draw));
}

function trading() {
  const prices=[83,87,91,87,89,94,98,94,91,93,96,101,104,100,97,101,106,103,109,112,107,111,116,113,119,121];
  const range=find('#session'), svg=find('#plot');
  const quotes=document.querySelectorAll('#ohlc b');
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
    [open,high,low,close].forEach((price,i)=>{ quotes[i].textContent=rupees(price); });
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
  const scenes=[...document.querySelectorAll('#stage > div')];
  const dots=[...document.querySelectorAll('.milestones button')];
  let index=0, running=!reduced, timer, progress=0, frame;
  const play=find('#play');
  function draw(next) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    index=next;
    scenes.forEach((scene,i)=>scene.setAttribute('aria-hidden',String(i!==index)));
    const stage=scenes[index];
    find('.startup-art img').src='/art/'+stage.dataset.image+'.webp';
    find('#stamp').textContent=stage.dataset.label;
    if (!reduced) stage.animate([{opacity:.3,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:440});
    dots.forEach((button,i)=>{
      button.classList.toggle('done',i<index);
      button.setAttribute('aria-pressed',String(i===index));
    });
    const start=performance.now(), from=progress;
    function tick(t) {
      const fraction=reduced?1:Math.min(1,(t-start)/850);
      progress=from+(index*100/(scenes.length-1)-from)*(1-(1-fraction)**3);
      find('#percent').textContent=Math.round(progress)+'%';
      if(fraction<1) frame=requestAnimationFrame(tick);
    }
    tick(start);
    if(index===scenes.length-1) running=false;
    play.textContent=index===scenes.length-1?'Replay':running?'Pause':'Play';
    find('#previous').disabled=index===0;
    find('#forward').disabled=index===scenes.length-1;
    if(running) timer=setTimeout(()=>draw(index+1),3400);
  }
  function choose(next) { running=false; draw(next); }
  dots.forEach((dot,i)=>dot.onclick=()=>choose(i));
  play.onclick=()=>{ running=!running;draw(index===scenes.length-1?0:index); };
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

function pricingCase() {
  const priceInput = find('#price-input');
  const volumeInput = find('#cups');
  function draw() {
    const price=priceInput.valueAsNumber, cups=volumeInput.valueAsNumber;
    const cost=cups*20, sales=price*cups, profit=sales-cost-600;
    find('#unit-price').textContent=rupees(price);
    find('#volume').textContent=String(cups);
    find('#sales').textContent=rupees(sales);
    find('#cost').textContent=rupees(cost);
    find('#profit-label').textContent=profit<0?'Loss':profit>0?'Profit':'Break-even';
    find('#profit').textContent=rupees(Math.abs(profit));
    find('#profit').classList.toggle('loss',profit<0);
    find('#break-even').textContent=price===20?'At cost price you can’t cover the stall fee.':
      'You need '+Math.ceil(600/(price-20))+' cups to cover costs.';
  }
  priceInput.oninput=volumeInput.oninput=draw;
  draw();
}

function campaigns() {
  const audience=find('#audience'), offer=find('#offer'), poster=find('.poster-demo');
  const hooks=['Class at nine?\nCoffee at eight.', 'Long chapter?\nShort break.', 'Big meeting?\nBring coffee.'];
  const locations=['Put the poster near the morning lecture hall.', 'Share it outside the library.', 'Ask a club to share it in their group chat.'];
  const pitches=['Pre-order now. Pick up between classes.', 'Bring a friend. Get two cups for ₹70.', 'Grab coffee and a sandwich for ₹80.'];
  const measures=['Track how many people pre-order.', 'Count the pairs that redeem the offer.', 'Check how many customers add a sandwich.'];
  function draw() {
    const i=audience.selectedIndex, j=offer.selectedIndex;
    find('#slogan').textContent=hooks[i];
    find('#pitch').textContent=pitches[j];
    find('#experiment').textContent=locations[i]+' '+measures[j];
    poster.dataset.version=String(i);
    if(!reduced) poster.animate([{transform:'rotate(-2deg) scale(.965)'},{transform:'rotate(2deg)'}],{duration:350});
  }
  audience.onchange=offer.onchange=draw;
  draw();
}

if (find('#business')) pricingCase();
if (find('#marketing')) campaigns();

const contact=find('#contact-form');
if (contact) {
  const feedback=contact.querySelector('[role="status"]');
  const submit=contact.querySelector('button');
  const label=submit.querySelector('span');
  contact.addEventListener('input',()=>{
    if (!submit.disabled) feedback.textContent='';
  });
  contact.addEventListener('submit',async event=>{
    event.preventDefault();
    if (submit.disabled) return;
    const body=new URLSearchParams(new FormData(contact));
    feedback.textContent='';
    submit.disabled=true;
    label.textContent='Sending…';
    contact.setAttribute('aria-busy','true');
    // Preserve the exact note if the server cannot confirm delivery.
    const fields=contact.querySelectorAll('input,textarea,select');
    fields.forEach(el=>el.disabled=true);
    let message,success=false;
    try {
      const response=await fetch(contact.action,{method:'POST',body,headers:{Accept:'application/json'}});
      const result=await response.json();
      if (!result.message || response.redirected) throw Error('Missing confirmation');
      message=result.message;
      success=response.ok;
      if (success) {
        contact.reset();
        if (!reduced) {
          find('#connect .plane').animate([
            {transform:'translate(0,0)'},
            {transform:'translate(62px,-36px) rotate(-12deg)',opacity:0,offset:.46},
            {transform:'translate(-110px,52px)',opacity:0,offset:.47},
            {transform:'translate(0,0)',opacity:1}
          ],{duration:950,easing:'ease-in-out'});
        }
      }
    } catch {
      message='Delivery could not be confirmed. Check your connection and try again.';
    } finally {
      fields.forEach(el=>el.disabled=false);
      submit.disabled=false;
      label.textContent='Send message';
      contact.removeAttribute('aria-busy');
      feedback.classList.toggle('failed',!success);
      feedback.textContent=message;
    }
  });
}

const menu=find('#menu');
if(menu) {
  const nav=find('#primary');
  const expand=open=>{
    menu.setAttribute('aria-expanded',String(open));
    nav.classList.toggle('expanded',open);
  };
  menu.hidden=false;
  menu.onclick=()=>expand(!nav.classList.contains('expanded'));
  nav.addEventListener('click',()=>expand(false));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && nav.classList.contains('expanded')) {expand(false);menu.focus();}
  });
}
const picture=find('#picture');
if(picture) picture.onchange=async()=>{
  const photo=picture.files[0], button=find('#save-entry'), note=find('#picture-note');
  const input=find('#publishing [name=image]');
  input.value='';
  note.textContent='';
  if(!photo) return;
  picture.disabled=button.disabled=true;
  try {
    if(photo.size>12582912 || !['image/png','image/jpeg','image/webp'].includes(photo.type)) throw Error();
    const bitmap=await createImageBitmap(photo);
    const canvas=document.createElement('canvas');
    for(const max of [1200,960,720,480]) {
      const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.round(bitmap.width*scale);
      canvas.height=Math.round(bitmap.height*scale);
      canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
      const encoded=canvas.toDataURL('image/webp',.78);
      if(encoded.startsWith('data:image/webp;base64,') && encoded.length<=170000) {
        input.value=encoded.split(',')[1];
        break;
      }
    }
    bitmap.close();
    if(!input.value) throw Error();
    note.textContent='Photo ready to save.';
  } catch {
    picture.value='';
    note.textContent='Could not prepare the photo. Try a JPEG, PNG or WebP under 12 MB in Chrome.';
  } finally {picture.disabled=button.disabled=false;}
};
