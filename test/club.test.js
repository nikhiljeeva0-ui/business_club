import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { openDatabase } from '../src/database.js';
import { clubServer } from '../src/server.js';
import { setPassword } from '../src/auth.js';

const password = () => randomBytes(24).toString('hex');

async function fixture(t, member=false) {
  const db=openDatabase(':memory:');
  const server=clubServer(db);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  t.after(()=>{
    server.close();
    db.close();
  });
  let cookie='',csrf='';
  const get=path=>fetch(origin+path,{redirect:'manual',headers:{cookie}});
  const html=async path=>{
    const res=await get(path);
    assert.equal(res.status,200,path);
    return res.text();
  };
  const post=(path,values,headers={})=>fetch(origin+path,{
    method:'POST',body:new URLSearchParams({csrf,...values}),
    redirect:'manual',headers:{cookie,origin,...headers}
  });
  if(member) {
    const pass=password();
    await setPassword(db,'tester',pass);
    const session=await post('/club/login',{username:'tester',password:pass});
    assert.equal(session.status,303);
    const header=session.headers.get('set-cookie');
    assert.match(header,/HttpOnly; SameSite=Strict/);
    cookie=header.split(';')[0];
    csrf=(await html('/club/events')).match(/name="csrf" value="([^"]+)"/)[1];
  }
  return {db,get,html,post};
}

const event={
  version:0, title:'Market Replay', kind:'Simulation', month:4, status:'draft', art:'bull',lab:'trading',
  description:'Walk through a fictional trading day.', summary:'Watch prices move.',
  venue:'Seminar hall', starts:'2027-02-18T16:00', topics:'Reading candles, Risk', recap:'Our private recap draft'
};

test('all public routes and links are browsable without an account',async t=>{
  const {html,get}=await fixture(t);
  const visited=new Set(), pending=new Set(['/']);
  for(const url of pending) {
    const body=await html(url);
    visited.add(url);
    assert.doesNotMatch(body,/href="\/club|password|name="csrf"|sign in/i);
    for (const [,href] of body.matchAll(/href="(\/[^"]*)"/g)) {
      if (href.includes('.')) continue;
      pending.add(href.split('#')[0]);
    }
    assert.ok(pending.size<100);
  }
  for (let id=1;id<=12;id++) {
    const path='/roadmap?month='+id;
    assert.ok(visited.has(path));
    assert.match(await html(path),/What you’ll make/);
  }
  for(const path of ['/events/1','/events/6','/recaps','/labs/budget','/labs/startup','/labs/trading']) {
    assert.ok(visited.has(path),path);
  }
  for(const path of ['/site.js','/site.css','/mark.svg','/art/charge.webp']) assert.equal((await get(path)).status,200);
  assert.match(await html('/roadmap'),/0 of 12 months complete/);
  assert.equal((await get('/data/club.sqlite')).status,404);
  assert.equal((await get('/src/server.js')).status,404);
});

test('private data and writes require an active member session',async t=>{
  const {post,get,html}=await fixture(t);
  assert.equal((await get('/club/playbook')).headers.get('location'),'/club');
  assert.match(await html('/club'),/Members only/);
  assert.equal((await post('/club/events/new',event)).status,401);
  assert.equal((await post('/events',event)).status,405);
  assert.equal((await post('/club/login',{username:'nobody',password:password()})).status,401);
});

test('cross-origin posts and invalid form tokens are rejected, logout ends access',async t=>{
  const {post,get}=await fixture(t,true);
  assert.equal((await post('/club/events/new',event,{origin:'https://other.example'})).status,403);
  assert.equal((await post('/club/events/new',{...event,csrf:'invalid'})).status,403);
  assert.equal((await post('/club/logout',{})).status,303);
  assert.equal((await get('/club/events')).headers.get('location'),'/club');
  assert.equal((await post('/club/events/new',event)).status,401);
});

test('roadmap selection and reading order stay in sync across all phases',async t=>{
  const {html}=await fixture(t);
  for (let month=1;month<=12;month++) {
    const page=await html('/roadmap?month='+month);
    const selected=[...page.matchAll(/href="\/roadmap\?month=(\d+)#focus"[^>]*aria-current="step"/g)];
    assert.deepEqual(selected.map(m=>Number(m[1])),[month,month]);
    assert.match(page,/class="months"[\s\S]+id="focus"[\s\S]+How we spend our time/);
  }
});

test('events lead with their content and every startup step has a matching scene',async t=>{
  const {html}=await fixture(t);
  assert.match(await html('/events/6'),/<h1[^>]*>Campus Startup Expo[\s\S]+class="poster"/);
  const finance=await html('/events/1');
  assert.match(finance,/class="event-info"[\s\S]+lab-description[\s\S]+href="\/labs\/trading"/);
  const startup=await html('/labs/startup');
  const buttons=[...startup.matchAll(/<button aria-label="([^"]+)" aria-pressed/g)].map(m=>m[1]);
  const scenes=[...startup.matchAll(/<h2>([^<]+)<\/h2>/g)].map(m=>m[1]);
  assert.equal(buttons.length,5);
  assert.deepEqual(scenes,buttons);
  assert.equal((startup.match(/aria-hidden="false" data-image/g)||[]).length,1);
});

test('draft → scheduled event → recap and month completion → removal',async t=>{
  const {post,html,get}=await fixture(t,true);
  assert.equal((await post('/club/events/new',event)).status,303);
  assert.match(await html('/club/events'),/Market Replay/);
  assert.doesNotMatch(await html('/events'),/Market Replay/);
  assert.equal((await get('/events/7')).status,404);
  const publish={...event,version:1,status:'planned'};
  assert.equal((await post('/club/events/7',publish)).status,303);
  assert.match(await html('/'),/Market Replay/);
  const details=await html('/events/7');
  assert.match(details,/Seminar hall/);
  assert.match(details,/IST/);
  assert.doesNotMatch(details,/private recap/);
  const complete={...event,version:2,status:'completed',recap:'We replayed the session.',finish:'on',monthv4:1};
  assert.equal((await post('/club/events/7',{...complete,recap:''})).status,400);
  assert.equal((await post('/club/events/7',complete)).status,303);
  assert.match(await html('/roadmap'),/1 of 12 months complete/);
  assert.doesNotMatch(await html('/events'),/Market Replay/);
  assert.match(await html('/events?show=completed'),/Market Replay/);
  assert.match(await html('/recaps'),/We replayed the session/);
  assert.match(await html('/events/7'),/Reading candles/);
  assert.equal((await post('/club/events/7/remove',{version:3})).status,303);
  assert.equal((await get('/events/7')).status,404);
});

test('stale changes never overwrite club edits or partially mark a month complete',async t=>{
  const {post,html}=await fixture(t,true);
  const update={title:'Research & pricing',status:'current',focus:'Learn to ask why.',outcome:'Explain pricing.',version:1};
  assert.equal((await post('/club/roadmap/2',update)).status,303);
  assert.equal((await post('/club/roadmap/2',{...update,title:'Other'})).status,409);
  assert.match(await html('/roadmap?month=2'),/Research &amp; pricing/);
  assert.equal((await post('/club/events/1',{...event,status:'completed',version:99,finish:'on',monthv4:1})).status,409);
  assert.match(await html('/roadmap'),/0 of 12 months complete/);
});

test('notes and draft work stay private, approved links can be published and removed',async t=>{
  const {post,html}=await fixture(t,true);
  const work={title:'Pilot <demo>',summary:'First trial.',month:4,version:0,url:'https://example.org/pilot'};
  assert.equal((await post('/club/work/new',{...work,url:'http://example.org/'})).status,400);
  assert.equal((await post('/club/work/new',work)).status,303);
  assert.doesNotMatch(await html('/recaps'),/Pilot/);
  assert.equal((await post('/club/work/1',{...work,published:'on',version:1})).status,303);
  assert.match(await html('/recaps'),/Pilot &lt;demo&gt;/);
  assert.equal((await post('/club/work/1/remove',{version:2})).status,303);
  for (const key of ['playbook','review']) {
    const path='/club/'+key;
    assert.equal((await post(path,{version:1,body:'Private text'})).status,303);
    assert.match(await html(path),/Private text/);
    assert.doesNotMatch(await html('/recaps'),/Private text/);
  }
});

test('member access can be reset without waiting for the session to expire',async t=>{
  const {db,get}=await fixture(t,true);
  await setPassword(db,'tester',password());
  assert.equal((await get('/club/events')).status,303);
});

test('a reopened database preserves edits and does not reseed removed events',t=>{
  const dir=mkdtempSync(join(tmpdir(),'pw-club-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'test.sqlite');
  let db=openDatabase(path);
  db.exec("UPDATE months SET status='completed' WHERE id=1; DELETE FROM events WHERE id=3");
  db.close();
  db=openDatabase(path);
  assert.equal(db.prepare('SELECT status FROM months WHERE id=1').get().status,'completed');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM events').get().n,5);
  db.close();
});

test('the workspace renders the form controls for each administrative action',async t=>{
  const {html}=await fixture(t,true);
  for (const suffix of ['events/new','events/1','roadmap/12','work/new','review','playbook']) {
    const view=await html('/club/'+suffix);
    assert.match(view,/name="version"/);
    assert.match(view,/name="csrf"/);
    assert.match(view,/Members only/);
  }
  assert.match(await html('/club/events/1'),/id="event-status"/);
  assert.match(await html('/club/events/1'),/name="monthv12"/);
  assert.match(await html('/club/roadmap/1'),/Business fundamentals/);
});

test('the club leads with campus projects and links all themed tracks to the roadmap',async t=>{
  const {html,get}=await fixture(t);
  const home=await html('/');
  assert.match(home,/club\.webp/);
  assert.doesNotMatch(home,/charge\.webp|bull\.webp|candles|Trade on paper/);
  assert.equal((await get('/art/club.webp')).status,200);
  const tracks=[['business',1],['marketing',5],['startup',9],['budget',3],['trading',3]];
  const themes=new Set();
  for (const [key,month] of tracks) {
    const path='/labs/'+key;
    assert.ok(home.includes('href="'+path+'"'));
    const activity=await html(path);
    assert.ok(activity.includes('href="/roadmap?month='+month+'#focus"'));
    assert.match(activity,/href="\/#tracks"/);
    themes.add(activity.match(/<body class="([^"]+)"/)[1]);
  }
  assert.equal(themes.size,5);
  assert.equal((await get('/labs/unknown')).status,404);
});

test('campus milestones precede undated labs and scheduled simulations appear in the calendar',async t=>{
  const {html,db}=await fixture(t);
  const list=await html('/events');
  const cards=page=>[...page.matchAll(/class="card tone-\w+" href="\/events\/(\d+)"/g)].map(m=>Number(m[1]));
  assert.deepEqual(cards(list),[1,4,5,6]);
  assert.match(list,/Practice activities\.[\s\S]+Trading floor[\s\S]+Zero to Hero/);
  assert.doesNotMatch(await html('/'),/Trading floor/);
  db.prepare('UPDATE events SET starts=? WHERE id=2').run('2027-01-15T10:00');
  const updated=await html('/events');
  assert.equal(cards(updated)[0],2);
  assert.equal(updated.match(/Trading floor/g).length,1);
  assert.match(await html('/'),/Trading floor/);
});

test('member-created events can use both new interactive activities',async t=>{
  const {html,post}=await fixture(t,true);
  const form=await html('/club/events/new');
  for(const [lab,control] of [['business','price-input'],['marketing','audience']]) {
    assert.ok(form.includes('value="'+lab+'"'));
    const created=await post('/club/events/new',{...event,lab,title:'Case & campaign',status:'planned'});
    assert.equal(created.status,303);
    const page=await html('/events/'+(lab==='business'?7:8));
    assert.ok(page.includes('id="'+control+'"'));
    assert.match(page,/Case &amp; campaign/);
    assert.doesNotMatch(page,/private recap/);
  }
});
