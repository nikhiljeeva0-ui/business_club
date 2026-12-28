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
      ['/api/index',/Big ideas\./], ['/api/index?route=roadmap&month=11',/Market testing/],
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

test('the private setup code can claim the first account only once',async t=>{
  let record=null;
  const code=randomBytes(24).toString('base64url');
  const store={
    load:async()=>structuredClone(record),
    verifyInvitation:async input=>input===code,
    async save(state,etag) {
      assert.equal(record?.etag,etag);
      record={state:structuredClone(state),etag:randomBytes(8).toString('hex')};
    }
  };
  const request=await client(t,{VERCEL_ENV:'production',BLOB_STORE_ID:'private'},store);
  const password=randomBytes(24).toString('hex');
  const fields={username:'editor',password,confirm:password,code};
  const setup=await (await request('/club')).text();
  assert.match(setup,/Create president account/);
  assert.ok(!setup.includes(code));
  assert.equal((await request('/club/setup',{...fields,code:'incorrect'})).status,400);
  assert.equal((await request('/club/setup',{...fields,confirm:'other'})).status,400);
  assert.equal(record,null);
  assert.equal((await request('/club/setup',fields)).status,303);
  assert.ok(!JSON.stringify(record).includes(code));
  assert.ok(!JSON.stringify(record).includes(password));
  assert.equal((await request('/club/setup',fields)).status,401);
  const signIn=await (await request('/club')).text();
  assert.match(signIn,/Sign in/);
  const signedIn=await request('/club/login',{username:fields.username,password});
  assert.equal(signedIn.status,303);
  const cookie=signedIn.headers.get('set-cookie').split(';')[0];
  assert.match(await (await request('/club/events',null,cookie)).text(),/New event/);
  assert.ok(!(await (await request('/')).text()).includes(record.state.first.editor));
});

test('the private inbox survives first setup and new functions without sharing the club snapshot',async t=>{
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
  const code=randomBytes(24).toString('base64url');
  const store={...storage(),inbox:storage(),verifyInvitation:async s=>s===code};
  const env={VERCEL_ENV:'production',BLOB_STORE_ID:'private'};
  const request=await client(t,env,store);
  const msg={name:'Student',email:'one@example.test',topic:'Collaboration',message:'A private idea'};
  const preview=await client(t,{...env,VERCEL_ENV:'preview'},store);
  assert.equal((await preview('/connect',msg)).status,503);
  assert.equal(await store.inbox.load(),null);
  assert.equal((await request('/api/index?route=connect',msg)).status,303);
  assert.equal(await store.load(),null);
  assert.equal((await store.inbox.load()).state.messages.length,1);
  const password=randomBytes(24).toString('hex');
  const fields={username:'chair',password,confirm:password,code};
  assert.equal((await request('/club/setup',fields)).status,303);
  const login=await request('/club/login',fields);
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
