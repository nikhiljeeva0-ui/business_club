import { escape as h, document, brand, button, two, arrow, field, HttpError, schedule } from './layout.js';
import { statusNames, monthStates, artwork, labs, notes } from './plan.js';
import { inboxView } from './inbox.js';
import { communityEditor } from './community.js';
import { roster } from './students.js';
import { transaction } from './database.js';

const sections = {
  events:'Events', people:'Members & attendance', community:'Community', inbox:'Inbox', roadmap:'Roadmap', work:'Student work', review:'Review', playbook:'Playbook'
};
const input = (label, name, value, limit, required=true, type='text') =>
  `<label>${label}<input type="${type}" name="${name}" value="${h(value)}" maxlength="${limit}" ${required?'required':''}></label>`;
const textarea = (label,name,value,limit,required=true) =>
  `<label>${label}<textarea id="${name}" name="${name}" maxlength="${limit}" rows="${limit>2000?16:3}" ${required?'required':''}>${h(value)}</textarea></label>`;
const select = (label,name,value,options) =>
  `<label>${label}<select id="event-${name}" name="${name}">${Object.entries(options).map(([key,text])=>
    `<option value="${h(key)}" ${String(value)===key?'selected':''}>${h(text)}</option>`).join('')}</select></label>`;
const csrf = user => field('csrf', user.csrf);
const monthSelect = value=>select('Roadmap month','month',value,Object.fromEntries(Array.from({length:12},(_,i)=>[i+1,'Month '+two(i+1)])));

export function loginPage(message='') {
  return document('Club access', `<main class="access">
    <form method="post" action="/club/login" class="editor">
      ${brand}<p class="eyebrow">President only</p><h1>Admin panel</h1>
      ${message?`<p role="alert">${h(message)}</p>`:''}
      <label>Username<input name="username" autocapitalize="none" spellcheck="false" autocomplete="username" maxlength="40" required></label>
      <label>Password<input type="password" autocomplete="current-password" name="password" maxlength="256" required></label>
      <button class="btn">Sign in</button><a class="text-link" href="/">← Student view</a>
    </form></main>`,'private');
}

function shell(user, section, title, inner, saved, action) {
  const tabs = Object.entries(sections).map(([key,label])=>
    `<a href="/club/${key}" ${section===key?'aria-current="page"':''}>${label}</a>`).join('');
  return document(title,`<div class="workspace">
    <aside>${brand}<p>Admin panel</p><nav aria-label="Workspace">${tabs}</nav>
    <div class="account"><a href="/" target="_blank" rel="noopener">Student view ↗</a>
    <form method="post" action="/club/logout">${csrf(user)}<button>Sign out</button></form></div></aside>
    <main><p class="eyebrow">President only &nbsp; / &nbsp; ${h(user.username)}</p>
    <div class="heading"><h1>${h(title)}</h1>${action}</div>
    ${saved ? `<p role="status" class="notice">${saved==='removed'?'Entry removed.':saved==='published'?'Student view updated.':'Saved privately.'}</p>` : ''}
    ${inner}</main></div>`,'private');
}

function editor(section, data, fields, user, action) {
  const id=data.id || 'new';
  const href='/club/'+section+(section in notes?'':'/'+id);
  const remove = data.id && ['events','work'].includes(section);
  return `<form method="post" action="${href}" class="editor">
    ${csrf(user)}${field('version',data.version??0)}
    ${fields}
    <div class="actions"><button id="submit" class="btn">${action}</button>
      ${section in notes?'':`<a href="/club/${section}">Cancel</a>`}</div>
  </form>${remove?`<details><summary>Delete ${section==='events'?'event':'project'}</summary>
    <form data-confirm method="post" action="${href}/remove">
    ${csrf(user)}${field('version',data.version)}
    <button class="danger">Delete permanently</button></form></details>`:''}`;
}

function eventFields(e, db) {
  const versionMap = db.prepare('SELECT id,version FROM months').all().map(row=>field('monthv'+row.id,row.version)).join('');
  return `${input('Event name','title',e.title,80)}
    <div class="pair">${monthSelect(e.month)}${input('Type','kind',e.kind || 'Workshop',36)}</div>
    <div class="pair">${input('Confirmed date and time (IST, optional)','starts',e.starts,16,false,'datetime-local')}
      ${input('Venue (optional)','venue',e.venue,100,false)}</div>
    ${input('Short description','summary',e.summary,160)}
    ${textarea('Event details','description',e.description,1800)}
    <div class="pair">${select('Artwork','art',e.art,artwork)}
      ${select('Interactive activity','lab',e.lab,{'':'None',...labs})}</div>
    ${select('Status','status',e.status,statusNames)}
    <p>Leave the date blank until confirmed. Students can join the interest list first and register once the date is set. Drafts stay private. Completing an event publishes the recap below.</p>
    ${input('Topics covered (comma separated)','topics',e.topics,220,false)}
    ${textarea('Student recap','recap',e.recap,1800,false)}
    <div id="finish">${versionMap}<label class="inline"><input type="checkbox" name="finish"> Also mark this roadmap month complete</label></div>`;
}

function workFields(w) {
  return `${input('Project title','title',w.title,80)}${monthSelect(w.month)}
    ${textarea('What did students make or learn?','summary',w.summary,500)}
    ${input('Public project link (HTTPS)','url',w.url,1000,true,'url')}
    <label class="inline"><input type="checkbox" name="published" ${w.published?'checked':''}> Publish this approved project on Recaps</label>`;
}

function monthFields(m) {
  return `${input('Focus','title',m.title,80)}
    ${select('Progress','status',m.status,monthStates)}
    ${textarea('What we teach','focus',m.focus,800)}
    ${textarea('What students make','outcome',m.outcome,800)}`;
}

function listing(db,section,user) {
  const rows = section==='events' ? db.prepare('SELECT * FROM events ORDER BY month,id').all()
    : section==='roadmap' ? db.prepare('SELECT * FROM months ORDER BY id').all()
    : db.prepare('SELECT * FROM work ORDER BY month DESC,id DESC').all();
  const list=rows.map(row => {
    const state = section==='events' ? statusNames[row.status] : section==='roadmap' ?
      monthStates[row.status] : row.published ? 'Published' : 'Draft';
    const entry=`<a href="/club/${section}/${row.id}" class="entry"><span>M${two(row.month||row.id)}</span>
      <b>${h(row.title)}${row.starts?`<small>${schedule(row.starts)}</small>`:''}</b><span>${state}</span>${arrow}</a>`;
    if (section!=='events') return entry;
    return `<div class="event-row">${entry}
      <details class="delete-event"><summary aria-label="Delete ${h(row.title)}">Delete</summary>
        <form method="post" action="/club/events/${row.id}/remove">
          ${csrf(user)}${field('version',row.version)}
          <p>Delete “${h(row.title)}” and its recap?</p>
          <button class="danger">Delete permanently</button>
        </form>
      </details></div>`;
  }).join('');
  return `<div class="entries">${list || '<p>No entries yet. Add the first one above.</p>'}</div>`;
}

function route(db,path) {
  const match = /^\/club\/(events|roadmap|work|review|playbook)(?:\/(new|[1-9]\d*)(\/remove)?)?$/.exec(path);
  const missing = () => { throw new HttpError(404,'Entry unavailable.'); };
  if (!match) missing();
  const [,section,id,remove] = match;
  const table = section==='roadmap'?'months':section;
  if (section in notes) {
    if(id) missing();
    return {section,data:db.prepare('SELECT * FROM notes WHERE name=?').get(section)};
  }
  if (!id) return {section};
  if (id==='new') {
    if(remove || table==='months') missing();
    return {section,table,data:{month:1,status:'draft'}};
  }
  if (remove && table==='months') missing();
  const data=db.prepare('SELECT * FROM '+table+' WHERE id=?').get(id);
  if (!data) missing();
  return {section,table,data,remove};
}

export function workspace(db, path, user, params) {
  if (path==='/club/community') return shell(user,'community','Community',communityEditor(db,user,params),params.get('saved'),'<a href="/community">Public page ↗</a>');
  if (path==='/club/people') return shell(user,'people','Members & attendance',roster(db,user,params),params.get('saved'),
    '<a download class="btn" href="/club/people.csv?event='+encodeURIComponent(params.get('event')||'')+'">Download CSV ↓</a>');
  if (path==='/club/inbox') {
    return shell(user,'inbox','Inbox',inboxView(db,user,params),params.get('saved'),
      '<a href="/club/inbox.csv" download class="btn">Download CSV ↓</a>');
  }
  const {section,data,remove}=route(db,path);
  if (remove) throw new HttpError(405,'Use the remove button.');
  let title=sections[section], inner, action='';
  if (!data) {
    inner=listing(db,section,user);
    if (section!=='roadmap') action=button('/club/'+section+'/new',section==='work'?'+ Add project':'+ New event');
  } else if (section in notes) {
    title=notes[section][0];
    inner=editor(section,data,textarea('Private notes for the president','body',data.body,20000,false),user,'Save privately');
  } else {
    const type=section==='work'?'project':'event';
    title=section==='roadmap'?'Month '+two(data.id):(data.id?'Edit ':'New ')+type;
    const fields=section==='events'?eventFields(data,db):section==='work'?workFields(data):monthFields(data);
    inner=editor(section,data,fields,user,section==='roadmap'?'Update roadmap':'Save');
  }
  return shell(user,section,title,inner,params.get('saved'),action);
}

function validate(form) {
  const invalid = message=>{ throw new HttpError(400,message); };
  function read(key, max, optional=false) {
    const value=(form.get(key)||'').trim();
    if ((!optional && !value) || value.length>max || value.includes('\0')) invalid('Check the '+key+' field.');
    return value;
  }
  function choice(key, values) {
    const value=read(key,40,true);
    if (!Object.hasOwn(values,value)) invalid('Choose a valid '+key+'.');
    return value;
  }
  function month() {
    const value=Number(read('month',2));
    if (!Number.isInteger(value)||value<1||value>12) invalid('Choose a month from 1 to 12.');
    return value;
  }
  function starts() {
    const value=read('starts',16,true);
    if (!value) return '';
    const date=new Date(value+':00Z');
    if (!/^\d{4}-\d{2}-\d{2}T\d\d:\d\d$/.test(value) || !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0,16)!==value) invalid('Choose a valid date and time.');
    return value;
  }
  function url() {
    let value;
    try { value=new URL(read('url',1000)); } catch { invalid('Enter a valid project URL.'); }
    if(value.protocol!=='https:' || value.username || value.password) invalid('Use a public HTTPS link.');
    return value.href;
  }
  return {read,choice,month,starts,url};
}

function changed(result) {
  if (!result.changes) throw new HttpError(409,'This entry has changed. Reload it before saving.');
}

export function save(db,path,form) {
  return transaction(db,()=>{
    const {section,table,data,remove}=route(db,path);
    if(!data) throw new HttpError(405,'Open an entry to edit it.');
    const {read,choice,month,starts,url}=validate(form);
    const version=Number(read('version',12));
    let result='published';
    if (remove) {
      changed(db.prepare('DELETE FROM '+table+' WHERE id=? AND version=?').run(data.id,version));
      result='removed';
    } else if (section in notes) {
      changed(db.prepare('UPDATE notes SET body=?, version=version+1 WHERE name=? AND version=?')
        .run(read('body',20000,true),section,version));
      result='private';
    } else {
      const values={title:read('title',80)};
      if(section==='events') {
        const status=choice('status',statusNames);
        Object.assign(values,{
          month:month(),kind:read('kind',36),art:choice('art',artwork),lab:choice('lab',{'':'None',...labs}),
          venue:read('venue',100,true), starts:starts(),summary:read('summary',160),description:read('description',1800),
          status, topics:read('topics',220,true),recap:read('recap',1800,status!=='completed')
        });
        if(status==='completed' && form.has('finish')) {
          changed(db.prepare("UPDATE months SET status='completed',version=version+1 WHERE id=? AND version=?")
            .run(values.month,Number(read('monthv'+values.month,12))));
        }
        if(status==='draft') result='private';
      } else if (section==='work') {
        Object.assign(values,{month:month(),summary:read('summary',500),url:url(),published:Number(form.has('published'))});
        if(!values.published) result='private';
      } else {
        Object.assign(values,{status:choice('status',monthStates),focus:read('focus',800),outcome:read('outcome',800)});
      }
      // Only the fixed keys above and table names validated in route() enter SQL.
      const keys=Object.keys(values);
      if (data.id) {
        const sets=keys.map(key=>key+'=?').join(',');
        changed(db.prepare('UPDATE '+table+' SET '+sets+', version=version+1 WHERE id=? AND version=?')
          .run(...Object.values(values),data.id,version));
      } else {
        const markers=keys.map(()=>'?').join(',');
        db.prepare('INSERT INTO '+table+' ('+keys.join(',')+') VALUES ('+markers+')').run(...Object.values(values));
      }
    }
    return '/club/'+section+'?saved='+result;
  });
}
