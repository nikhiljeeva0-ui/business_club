import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {page,button,escape as h,field,schedule,HttpError} from './layout.js';
import {tracks} from './tracks.js';
import {transaction,readPublic} from './database.js';

const digest=key=>createHash('sha256').update(key).digest('hex');
const read=(form,key,max)=>{
  const value=(form.get(key)||'').trim();
  if(!value || value.length>max || /[\x00-\x1f]/.test(value)) throw new HttpError(400,'Please check the '+key+' field.');
  return value;
};
const labels={guest:'Event guest',pending:'Application pending',approved:'Club member',interest:'Interested',registered:'Registered',attended:'Attended'};
const options=Object.entries(tracks).map(([key,t])=>`<option value="${key}">${t.name}</option>`).join('');
const action=(op,body)=>`<form class="student-form" method="post" action="/members">${field('action',op)}${body}</form>`;
const createForm=`<label>Full name<input name="name" required maxlength="80" autocomplete="name"></label>
  <label>College email<input name="email" type="email" required maxlength="254" autocomplete="email"></label>
  <label>Course and year<input name="course" required maxlength="80" placeholder="BTech, Year 2"></label>
  <label hidden>Website<input name="website" tabindex="-1" autocomplete="off"></label>
  <p>Your details go to the club president. You’ll receive a private dashboard key on this device.</p>`;
const recover=`<details><summary>Already have a dashboard key?</summary>${action('access',
  '<label>Private key<input name="key" autocomplete="off" required maxlength="64" spellcheck="false"></label><button class="btn">Open dashboard</button>')}</details>`;
const frame=(title,description,body)=>page('Dashboard',title,`<div class="wrap section student">
  <div><p class="edition-label">Business Club &nbsp; / &nbsp; 2026–27</p><h1>${h(title)}</h1><p class="dek">${h(description)}</p></div>
  <div class="sheet">${body}</div></div>`);
export const isPractice = e => !e.starts && (
  (e.lab==='trading' && e.kind==='Simulation') ||
  (e.lab==='startup' && e.kind==='Startup programme')
);
export const validEvent=e=>e && e.status==='planned' && !isPractice(e) &&
  (!e.starts || Date.parse(e.starts+'+05:30')>Date.now());
const eventFor=(db,id)=>db.prepare("SELECT id,title,status,venue,kind,lab,starts FROM events WHERE id=? AND status!='draft'").get(id);
const tokenFor=(req)=>req.headers.cookie?.match(/(?:^|;\s*)bc_student=([a-f0-9]{64})(?:;|$)/)?.[1];
function dashboard(db,student,key,params) {
  if(!student) return frame('Member dashboard','Track your projects, club application and event attendance.',
    `${action('access','<label>Private dashboard key<input required name="key" maxlength="64" autocomplete="off" spellcheck="false"></label><button class="btn">Open dashboard</button>')}
    <p>Use the key you received when you applied or registered. If you lost it, <a href="/#connect">contact the president</a>.</p>${button('/join','Apply for membership','plain')}`);
  const data=readPublic(db);
  const booked=db.prepare('SELECT event,status FROM bookings WHERE student=?').all(student.id)
    .filter(b=>data.events.some(e=>e.id===b.event));
  const progress=data.months.filter(m=>student.progress & (1<<(m.id-1))).length;
  const entries=booked.map(b=>{
    const e=data.events.find(e=>e.id===b.event);
    if(!e) return '';
    const confirm=validEvent(e)&&e.starts&&b.status==='interest';
    return `<div class="booking"><a href="/events/${e.id}">${h(e.title)} ↗</a><p>${e.starts?schedule(e.starts):'Date to be announced'} · ${labels[b.status]}</p>
      ${confirm?button('/register?event='+e.id,'Confirm registration','plain'):''}
      ${validEvent(e)&&b.status!=='attended'?action('cancel',field('event',e.id)+'<button>Cancel '+(b.status==='interest'?'interest':'registration')+'</button>'):''}</div>`;
  }).join('');
  return page('Dashboard','Dashboard',`<div class="wrap section gallery">
    <p class="edition-label">${labels[student.status]} ${student.track?' · '+h(tracks[student.track].name):''}</p>
    <h1>Hi, ${h(student.name.split(' ')[0])}</h1>
    ${params.has('saved')?'<p class="notice" role="status">Your changes are saved.</p>':''}
    ${student.status==='guest'?button('/join','Apply for membership','plain'):''}
    <details class="keybox" ${params.has('created')?'open':''}><summary>Your private dashboard key</summary>
    <p>Save this key to open your dashboard on another device. Anyone with it can access your records. Keep it private.</p><code>${h(key)}</code></details>
    <div class="dash-grid"><section><h2>My events</h2>${entries||'<p>No event registrations yet.</p>'}${button('/events','Browse events','plain')}
    <p>${booked.filter(b=>b.status==='attended').length} attended</p></section>
    <section><h2>My learning</h2><p>${progress} of 12 monthly challenges complete</p>
    ${action('progress',data.months.map(m=>`<div class="task"><label><input type="checkbox" name="month" value="${m.id}" ${student.progress&(1<<(m.id-1))?'checked':''}>${h(m.title)}</label><a href="/roadmap?month=${m.id}#focus" aria-label="Open month ${m.id}">↗</a></div>`).join('')+'<button class="btn">Save progress</button>')}</section></div>
    ${action('exit','<button class="text-link">Log out of this device</button>')}</div>`);
}

export async function handleStudent({db,req,res,send,redirect,path,url,form,openPeople,secure}) {
  const key=tokenFor(req);
  const op=form?.get('action');
  const setKey=k=>res.setHeader('Set-Cookie',`bc_student=${k}; Path=/; Max-Age=${k?2592000:0}; HttpOnly; SameSite=Strict${secure?'; Secure':''}`);
  if(op==='exit') {setKey('');return redirect('/dashboard');}
  const commit=key||form?await openPeople():null;
  const student=key && db.prepare('SELECT * FROM students WHERE digest=?').get(digest(key));
  if(!form) {
    if(path==='/members') return redirect('/dashboard');
    if(path==='/dashboard') return send(200,dashboard(db,student,key,url.searchParams));
    if(path==='/join' && student && student.status!=='guest') return send(200,frame('Your membership',labels[student.status],button('/dashboard','View my dashboard')));
    const join=path==='/join', e=!join&&eventFor(db,url.searchParams.get('event')||'');
    if(!join&&!validEvent(e)) throw new HttpError(404,'Registration is closed or the event is unavailable.');
    const title=join?'Join the club':e.title;
    const cta=join?'Send application':e.starts?'Register for event':'Join interest list';
    const copy=join?'Pick the track you want to try first. The president reviews applications, and you can follow yours in the dashboard.':
      e.starts?schedule(e.starts)+(e.venue?' · '+e.venue:''):'The date is still being planned. Check your dashboard to confirm your place once it’s announced.';
    return send(200,frame(title,copy,action(join?'apply':'book',
      (student?`<p>Continue as ${h(student.name)}</p>`:createForm)+
      (join?`<label>First track<select name="track" required><option value="">Select a track</option>${options}</select></label>`:field('event',e.id)+field('starts',e.starts))+
      `<button class="btn">${cta}</button>`)+(student?action('exit','<button>Switch account</button>'):recover)));
  }
  if(op==='access') {
    const token=read(form,'key',64);
    if(!/^[a-f0-9]{64}$/.test(token)||!db.prepare('SELECT 1 FROM students WHERE digest=?').get(digest(token)))
      throw new HttpError(401,'Check your dashboard key.');
    setKey(token);
    return redirect('/dashboard');
  }
  if(!['apply','book','cancel','progress'].includes(op)) throw new HttpError(400,'Unknown action.');
  if(!student&&!['apply','book'].includes(op)) throw new HttpError(401,'Open your dashboard first.');
  const fresh=randomBytes(32).toString('hex');
  const id=student?.id||randomUUID();
  transaction(db,()=>{
    if(!student) {
      const email=read(form,'email',254).toLowerCase();
      if(form.get('website')||!/^[-a-z0-9._%+']+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email))
        throw new HttpError(400,'Check your email address.');
      if(db.prepare('SELECT 1 FROM students WHERE email=?').get(email))
        throw new HttpError(409,'Use your existing dashboard key or contact the president for help.');
      if(db.prepare('SELECT count(*) AS n FROM students WHERE created>?').get(Date.now()-600000).n>=60 ||
         db.prepare('SELECT count(*) AS n FROM students').get().n>=2000) throw new HttpError(429,'Applications are busy. Please try later.');
      db.prepare('INSERT INTO students VALUES(?,?,?,?,?,?,?,?,?)').run(id,digest(fresh),read(form,'name',80),email,read(form,'course',80),'','guest',0,Date.now());
    }
    if(op==='apply') {
      const track=read(form,'track',20);
      if(!Object.hasOwn(tracks,track)) throw new HttpError(400,'Choose a track.');
      db.prepare("UPDATE students SET track=?,status='pending' WHERE id=? AND status='guest'").run(track,id);
    } else if(op==='progress') {
      let mask=0;
      for(const item of form.getAll('month')) {
        if(!/^([1-9]|1[0-2])$/.test(item)) throw new HttpError(400,'Invalid month.');
        mask|=1<<(Number(item)-1);
      }
      db.prepare('UPDATE students SET progress=? WHERE id=?').run(mask,id);
    } else {
      const e=eventFor(db,read(form,'event',10));
      if(!validEvent(e)) throw new HttpError(409,'Registration is closed.');
      if(op==='cancel') db.prepare("DELETE FROM bookings WHERE student=? AND event=? AND status!='attended'").run(id,e.id);
      else {
        if(form.get('starts')!==e.starts) throw new HttpError(409,'The schedule changed. Check the event again.');
        db.prepare(`INSERT INTO bookings VALUES(?,?,?,?) ON CONFLICT(student,event) DO UPDATE
          SET status=excluded.status WHERE bookings.status!='attended'`).run(id,e.id,e.starts?'registered':'interest',Date.now());
      }
    }
  });
  await commit();
  if(!student) setKey(fresh);
  return redirect('/dashboard?saved=1'+(!student?'&created=1':''));
}

function rosterData(db,params) {
  const event=Number(params.get('event'))||0;
  const rows=event?db.prepare(`SELECT s.*,b.status AS booking FROM students s JOIN bookings b ON s.id=b.student
     WHERE event=? ORDER BY b.created DESC`).all(event):db.prepare('SELECT * FROM students ORDER BY created DESC').all();
  return {event,rows};
}
export function roster(db,user,params) {
  const {event,rows}=rosterData(db,params);
  const events=db.prepare('SELECT id,title FROM events ORDER BY month').all();
  return `<form class="editor" action="/club/people"><label>View members or an event roster<select name="event"><option value="">All students</option>
    ${events.map(e=>`<option value="${e.id}" ${event===e.id?'selected':''}>${h(e.title)}</option>`).join('')}</select></label><button class="btn">View list</button></form>
    <p>${rows.length} students${event?' · '+rows.filter(r=>r.booking==='registered').length+' registered · '+rows.filter(r=>r.booking==='attended').length+' attended · '+rows.filter(r=>r.booking==='interest').length+' interested':''}</p>
    <p>Email addresses are self-reported. Verify identity before approving members. Email interested students when a date is published.</p>
    ${rows.map(r=>`<article class="letter"><h2>${h(r.name)}</h2><p>${h(r.course)} · ${h(r.email)}</p>
      <p>${labels[r.status]} ${r.track?' · '+tracks[r.track].name:''} ${event?' · '+labels[r.booking]:''}</p>
      <form method="post" action="/club/people" class="actions">
      ${field('csrf',user.csrf)}${field('id',r.id)}${field('event',event)}
      <a class="text-link" href="mailto:${encodeURIComponent(r.email).replace('%40','@')}">Email</a>
      ${event?(r.booking==='interest'?'':`<button class="btn" name="op" value="${r.booking==='attended'?'registered':'attended'}">${r.booking==='attended'?'Undo attendance':'Mark present'}</button>`):
        (r.status==='pending'?'<button class="btn" name="op" value="approved">Approve</button>':r.status==='approved'?'<button name="op" value="pending">Reopen review</button>':'')}
      ${event?'':`<details><summary>Remove</summary><p>Deletes the student, progress and all bookings.</p><button name="op" value="remove" class="danger">Delete permanently</button></details>`}
      </form></article>`).join('')}`;
}
export function manageStudents(db,form) {
  const op=form.get('op'),id=read(form,'id',36),event=Number(form.get('event'))||0;
  let row;
  if(op==='remove') row=db.prepare('DELETE FROM students WHERE id=?').run(id);
  if(op==='approved'||op==='pending') row=db.prepare("UPDATE students SET status=? WHERE id=? AND status!='guest'").run(op,id);
  if(op==='registered'||op==='attended') row=db.prepare("UPDATE bookings SET status=? WHERE student=? AND event=? AND status!='interest'").run(op,id,event);
  if(!row?.changes) throw new HttpError(409,'Reload the roster before changing it.');
  return '/club/people?event='+event+'&saved='+(op==='remove'?'removed':'private');
}
export function exportStudents(db,params) {
  const {event,rows}=rosterData(db,params);
  const title=event?db.prepare('SELECT title FROM events WHERE id=?').get(event)?.title:'';
  const quote=x=>'"'+String(x??'').replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"';
  return [['Name','Email','Course','Membership','Track','Event','Participation'],...rows.map(r=>
    [r.name,r.email,r.course,r.status,r.track,title,r.booking])].map(line=>line.map(quote).join(',')).join('\r\n');
}
