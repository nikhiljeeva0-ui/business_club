import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { cloudHandler } from '../src/cloud.js';
import { openDatabase } from '../src/database.js';
import { setPassword } from '../src/auth.js';
import { HttpError } from '../src/layout.js';

async function client(t,env,store) {
  const server=createServer(cloudHandler(env,store));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const host='127.0.0.1:'+server.address().port;
  return (path, form=null, cookie='')=>fetch('http://'+host+path,{
    method:form?'POST':'GET',body:form?new URLSearchParams(form):undefined,
    headers:{cookie,origin:'https://'+host},redirect:'manual'
  });
}

test('Vercel serves public routes and disables unconfigured or preview writes',async t=>{
  for (const env of [{VERCEL_ENV:'production'},{VERCEL_ENV:'preview',BLOB_STORE_ID:'not-production'}]) {
    const request=await client(t,env,{load(){throw Error('Unexpected store read');}});
    for(const [url,expected] of [
      ['/api/index',/Learn Together,[\s\S]*Build Together,[\s\S]*Grow Together/], ['/api/index?route=roadmap&month=11',/Market testing/],
      ['/roadmap?phase=2',/Campus partnerships/], ['/events',/Club events/],
      ['/api/index?route=events%2F1',/Build a sample monthly budget/],
      ['/labs/trading',/Campus Coffee/], ['/recaps',/Student work/]
    ]) {
      const res=await request(url);
      assert.equal(res.status,200,url);
      assert.match(await res.text(),expected);
    }
    assert.equal((await request('/club/login',{})).status,503);
    assert.equal((await request('/src/handler.js')).status,404);
  }
});

test('sessions and edits survive new function instances without sharing passwords',async t=>{
  let blob=null;
  const store={
    load:async()=>structuredClone(blob),
    save:async(state,tag)=>{
      assert.equal(blob?.etag,tag);
      blob={state:structuredClone(state),etag:randomBytes(8).toString('hex')};
    }
  };
  const db=openDatabase(':memory:');
  const password=randomBytes(24).toString('hex');
  await setPassword(db,'moderator',password);
  const hash=db.prepare('SELECT password FROM members').get().password;
  const env={VERCEL_ENV:'production',BLOB_STORE_ID:'private',CLUB_MEMBERS:JSON.stringify({moderator:hash})};
  const request=await client(t,env,store);
  const login=await request('/club/login',{username:'moderator',password});
  assert.equal(login.status,303);
  const cookie=login.headers.get('set-cookie');
  assert.match(cookie,/Secure/);
  assert.ok(!JSON.stringify(blob).includes(hash));
  assert.ok(!JSON.stringify(blob).includes(password));
  const session=cookie.split(';')[0];
  const fresh=await client(t,env,store);
  const form=await fresh('/api/index?route=club/roadmap/1',null,session);
  assert.equal(form.status,200);
  const csrf=(await form.text()).match(/name="csrf" value="([^"]+)"/)[1];
  const fields={csrf,version:1,title:'Pilot launch',focus:'Testing',outcome:'Record costs',status:'completed'};
  assert.equal((await fresh('/club/roadmap/1',fields,session)).status,303);
  const publicView=await request('/roadmap');
  assert.match(await publicView.text(),/Pilot launch/);
  store.save=async()=>{throw new HttpError(409,'Conflict');};
  assert.equal((await fresh('/club/roadmap/1',{...fields,version:2,title:'Lost edit'},session)).status,409);
  assert.doesNotMatch(await (await request('/roadmap')).text(),/Lost edit/);
  await setPassword(db,'moderator',randomBytes(24).toString('hex'));
  env.CLUB_MEMBERS=JSON.stringify({moderator:db.prepare('SELECT password FROM members').get().password});
  assert.equal((await request('/club/events',null,session)).status,303);
  db.close();
});

test('an unavailable production store cannot silently roll back to the seed plan',async t=>{
  const request=await client(t,{VERCEL_ENV:'production',BLOB_STORE_ID:'private'},{
    async load(){throw Error('read failed');}
  });
  assert.equal((await request('/roadmap')).status,503);
});

test('the president signs in directly and registration is unavailable',async t=>{
  const db=openDatabase(':memory:');
  const password=randomBytes(24).toString('hex');
  await setPassword(db,'ChairPerson',password);
  const hash=db.prepare('SELECT password FROM members').get().password;
  db.close();
  const store={load:async()=>null,save:async()=>{}};
  const base={VERCEL_ENV:'production',BLOB_STORE_ID:'private'};
  const unconfigured=await client(t,base,store);
  assert.equal((await unconfigured('/club')).status,503);
  assert.equal((await unconfigured('/club/setup',{})).status,404);
  const request=await client(t,{...base,CLUB_MEMBERS:JSON.stringify({ChairPerson:hash})},store);
  const page=await (await request('/club')).text();
  assert.match(page,/Sign in/);
  assert.doesNotMatch(page,/Create president account|Setup code|ChairPerson|club-setup/);
  assert.equal((await request('/club/setup')).status,404);
  assert.equal((await request('/club/setup',{username:'other',password})).status,404);
  assert.equal((await request('/club/login',{username:'chairperson',password})).status,401);
  assert.equal((await request('/club/login',{username:'ChairPerson',password:'wrong'})).status,401);
  assert.equal((await request('/club/login',{username:'ChairPerson',password})).status,303);
});

test('the private inbox survives the first login and new functions without sharing the club snapshot',async t=>{
  function storage() {
    let record=null;
    return {
      load:async()=>structuredClone(record),
      async save(state,etag) {
        if(record?.etag!==etag) throw new HttpError(409,'Conflict');
        record={state:structuredClone(state),etag:randomBytes(8).toString('hex')};
      }
    };
  }
  const db=openDatabase(':memory:');
  const password=randomBytes(24).toString('hex');
  await setPassword(db,'chair',password);
  const hash=db.prepare('SELECT password FROM members').get().password;
  db.close();
  const store={...storage(),inbox:storage()};
  const env={VERCEL_ENV:'production',BLOB_STORE_ID:'private',CLUB_MEMBERS:JSON.stringify({chair:hash})};
  const request=await client(t,env,store);
  const msg={name:'Student',email:'one@example.test',topic:'Collaboration',message:'A private idea'};
  const preview=await client(t,{...env,VERCEL_ENV:'preview'},store);
  assert.equal((await preview('/connect',msg)).status,503);
  assert.equal(await store.inbox.load(),null);
  assert.equal((await request('/api/index?route=connect',msg)).status,303);
  assert.equal(await store.load(),null);
  assert.equal((await store.inbox.load()).state.messages.length,1);
  const login=await request('/club/login',{username:'chair',password});
  const session=login.headers.get('set-cookie').split(';')[0];
  const fresh=await client(t,env,store);
  const html=await (await fresh('/club/inbox',null,session)).text();
  assert.match(html,/A private idea/);
  const csrf=html.match(/name="csrf" value="([^"]+)"/)[1];
  const id=(await store.inbox.load()).state.messages[0].id;
  assert.equal((await fresh('/club/inbox',{id,csrf,action:'handled'},session)).status,303);
  assert.match(await (await request('/club/inbox.csv',null,session)).text(),/Handled/);
  assert.doesNotMatch(JSON.stringify(await store.load()),/one@example|A private idea/);
  const save=store.inbox.save;
  let writes=0;
  store.inbox.save=async(...args)=>{
    if (++writes===1) throw new HttpError(409,'Conflict');
    await save(...args);
  };
  assert.equal((await request('/connect',{...msg,message:'second note'})).status,303);
  assert.equal(writes,2);
  assert.equal((await store.inbox.load()).state.messages.length,2);
  store.inbox.save=async()=>{throw new HttpError(503,'Cannot persist');};
  assert.equal((await fresh('/connect',{...msg,message:'third note'})).status,503);
  assert.equal((await store.inbox.load()).state.messages.length,2);
  store.inbox.load=async()=>{throw Error('Unavailable');};
  assert.equal((await request('/')).status,200);
  assert.equal((await request('/club/events',null,session)).status,200);
  assert.equal((await request('/club/inbox')).status,303);
});

test('only the configured president can create a session for a managed club',async t=>{
  const db=openDatabase(':memory:');
  const password=randomBytes(24).toString('hex');
  await setPassword(db,'chair',password);
  const hash=db.prepare('SELECT password FROM members').get().password;
  db.close();
  const env={VERCEL_ENV:'production',BLOB_STORE_ID:'private',CLUB_PRESIDENT:'chair',
    CLUB_MEMBERS:JSON.stringify({chair:hash,editor:hash})};
  const request=await client(t,env,{load:async()=>null,save:async()=>{}});
  assert.equal((await request('/club/login',{username:'editor',password})).status,401);
  assert.equal((await request('/club/login',{username:'chair',password})).status,303);
});

test('student registrations persist across production function calls independently of the public schedule',async t=>{
  const db=openDatabase(':memory:');
  await setPassword(db,'organiser',randomBytes(20).toString('hex'));
  const hash=db.prepare('SELECT password FROM members').get().password;
  db.close();
  const env={VERCEL_ENV:'production',BLOB_STORE_ID:'test',CLUB_MEMBERS:JSON.stringify({organiser:hash})};
  let value;
  const store={load:async()=>null,people:{load:async()=>structuredClone(value),save:async(state,etag)=>{
    assert.equal(etag,value?.etag);value={state,etag:randomBytes(4).toString('hex')};
  }}};
  const request=await client(t,env,store);
  const res=await request('/api/index?route=members',{action:'book',event:'1',starts:'',name:'Student',email:'test@example.org',course:'BTech'});
  assert.equal(res.status,303);
  const cookie=res.headers.get('set-cookie').split(';')[0];
  assert.match(res.headers.get('set-cookie'),/Secure/);
  assert.match(await (await request('/dashboard',null,cookie)).text(),/Interested/);
  assert.equal((await request('/members',{action:'progress',month:'4'},cookie)).status,303);
  assert.match(await (await request('/dashboard',null,cookie)).text(),/1 of 12 monthly/);
  assert.doesNotMatch(await (await request('/community')).text(),/test@example.org/);
  assert.equal(JSON.stringify(value).includes(cookie.split('=')[1]),false);
  const preview=await client(t,{...env,VERCEL_ENV:'preview'},store);
  assert.equal((await preview('/members',{action:'progress'},cookie)).status,503);
});
