import { randomUUID } from 'node:crypto';
import { escape as h, field, HttpError } from './layout.js';
import { transaction } from './database.js';

export const topics=['Joining the club','Event idea','Collaboration','Question or feedback'];
export const confirmation='Message sent to the president’s inbox. Look out for a reply by email.';

function validate(form) {
  const read=(key,max,label,optional=false)=>{
    const value=(form.get(key)||'').trim();
    if ((!optional && !value) || value.length>max || /[\0-\x08\x0b\x0c\x0e-\x1f]/.test(value) ||
        (key!=='message' && /[\r\n]/.test(value))) {
      throw new HttpError(400,'Please check your '+label+'.');
    }
    return value;
  };
  const name=read('name',80,'name');
  const email=read('email',254,'email address').toLowerCase();
  const course=read('course',80,'course and year',true);
  const topic=read('topic',40,'topic');
  const message=read('message',1000,'message');
  if (!/^[a-z0-9._%+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) throw new HttpError(400,'Enter a valid email address.');
  if (!topics.includes(topic)) throw new HttpError(400,'Choose a topic.');
  if (form.get('website')) throw new HttpError(400,'Please leave the website field blank.');
  return {name,email,course,topic,message};
}

export async function receive(db,openInbox,form) {
  const {name,email,course,topic,message}=validate(form);
  const id=randomUUID(), now=Date.now();
  for (let attempt=0;attempt<3;attempt++) {
    const persist=await openInbox();
    const added=transaction(db,()=>{
      // A retry after a slow connection should not create a second message.
      const recent=db.prepare('SELECT * FROM messages WHERE created>?').all(now-600000);
      const sender=recent.filter(m=>m.email===email);
      if (sender.some(m=>m.name===name && m.course===course && m.topic===topic && m.message===message)) return false;
      if (sender.length>=3 || recent.length>=60) throw new HttpError(429,'Please wait ten minutes before sending another message.');
      if (db.prepare('SELECT COUNT(*) AS total FROM messages').get().total>=1000) {
        throw new HttpError(503,'The inbox is full. Please try again later.');
      }
      db.prepare('INSERT INTO messages(id,name,email,course,topic,message,created) VALUES(?,?,?,?,?,?,?)')
        .run(id,name,email,course,topic,message,now);
      return true;
    });
    if (!added) return;
    try {
      await persist();
      return;
    } catch (error) {
      if (error.status!==409 || attempt===2) throw new HttpError(503,'Delivery could not be confirmed. Please try sending again.');
    }
  }
}

export function updateMessage(db,form) {
  const id=form.get('id')||'';
  const action=form.get('action');
  if (!['handled','reopen','delete'].includes(action)) throw new HttpError(400,'Unknown inbox action.');
  const result=action==='delete' ? db.prepare('DELETE FROM messages WHERE id=?').run(id)
    : db.prepare('UPDATE messages SET handled=? WHERE id=?').run(Number(action==='handled'),id);
  if (!result.changes) throw new HttpError(404,'This message has already been removed.');
  return '/club/inbox?saved='+(action==='delete'?'removed':'private');
}

const stamp=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
export function inboxView(db,user,params) {
  const total=db.prepare('SELECT COUNT(*) AS total, SUM(handled) AS done FROM messages').get();
  const pages=Math.max(1,Math.ceil(total.total/20));
  const page=Math.min(pages,Math.max(1,parseInt(params.get('page'),10)||1));
  const rows=db.prepare('SELECT * FROM messages ORDER BY handled, created DESC, id LIMIT 20 OFFSET ?').all((page-1)*20);
  const cards=rows.map(m=>`<article class="letter">
    <div class="row"><span class="message-state ${m.handled?'done':''}">${m.handled?'Handled':'New'}</span>
      <time datetime="${new Date(m.created).toISOString()}">${h(stamp.format(m.created))} IST</time></div>
    <h2>${h(m.name)}</h2>
    <p>${h(m.email)}${m.course?' · '+h(m.course):''}</p>
    <h3>${h(m.topic)}</h3><p class="prose">${h(m.message)}</p>
    <form action="/club/inbox" method="post" class="actions">
      ${field('csrf',user.csrf)}${field('id',m.id)}
      <a href="mailto:${h(encodeURIComponent(m.email).replace('%40','@'))}" class="text-link">Reply by email ↗</a>
      <button name="action" value="${m.handled?'reopen':'handled'}">${m.handled?'Reopen':'Mark handled'}</button>
      <details><summary>Delete</summary><button name="action" value="delete" class="danger">Delete permanently</button></details>
    </form></article>`).join('');
  return `<p class="inbox-count">${total.total-total.done} new · ${total.total} of 1,000 messages</p>
    ${cards||'<p>Messages from “Connect with the President” will appear here.</p>'}
    ${pages>1?`<nav class="row" aria-label="Inbox pages">${page>1?`<a href="?page=${page-1}">← Previous</a>`:''}
    <span>Page ${page} of ${pages}</span>${page<pages?`<a href="?page=${page+1}">Next →</a>`:''}</nav>`:''}`;
}

export function inboxCSV(db) {
  const rows=db.prepare('SELECT * FROM messages ORDER BY created DESC').all();
  const cell=value=>{
    // Quote each field and force spreadsheet formulas to be interpreted as text.
    const safe=/^[\s\p{Cf}]*[=+@\-＝＋＠－]/u.test(value) ? "'"+value : value;
    return '"'+safe.replaceAll('"','""')+'"';
  };
  return '\uFEFF'+[
    ['Received (IST)','Name','Email','Course and year','Topic','Message','Status'],
    ...rows.map(m=>[stamp.format(m.created),m.name,m.email,m.course,m.topic,m.message,m.handled?'Handled':'New'])
  ].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
