import { page, escape as h, button, field, HttpError, arrow, two } from './layout.js';

const types = {team:'Team member',achievement:'Achievement',photo:'Campus photo'};
const picture = row => row.photo ? `<img loading="lazy" src="/gallery/${row.id}" alt="${h(row.title)}">` : '';
export function community({highlights}) {
  function list(kind,id,title,empty) {
    const items=highlights.filter(row=>row.kind===kind);
    return `<section class="collection" id="${id}"><h2>${title}</h2>
      ${items.length?`<div class="pieces">${items.map(row=>`<article>${picture(row)}<h3>${h(row.title)}</h3><p>${h(row.body)}</p></article>`).join('')}</div>`:empty}
    </section>`;
  }
  return page('Community','Community',`<div class="wrap section gallery">
    <p class="edition-label">Business Club &nbsp; / &nbsp; 2026–27</p><h1>Our community</h1>
    ${list('team','team','Meet our team','<p>The president coordinates the programme with student leads in research, marketing, finance and events. Member profiles will appear here with permission.</p>'+button('/#connect','Contact the president','plain'))}
    ${list('achievement','achievements','Member achievements','<p>Know a member who launched a project or helped another team? Share their story with the club.</p>'+button('/#connect','Nominate a member','plain'))}
    ${list('photo','campus','On campus','<p>We’ll share photographs from workshops and campus projects here with the participants’ permission.</p>'+button('/events','Explore events','plain'))}
    ${button('/portfolio','Explore the project portfolio')}</div>`);
}
export function portfolio({work,months},params) {
  const month=Number(params.get('month'));
  const list=month?work.filter(w=>w.month===month):work;
  return page('Community','Project portfolio',`<div class="wrap section gallery"><p class="edition-label">Student work &nbsp; / &nbsp; 2026–27</p>
    <h1>Project portfolio</h1>
    <nav class="filters" aria-label="Filter by month"><a href="/portfolio" ${!month?'aria-current="page"':''}>All projects</a>
    ${months.filter(m=>work.some(w=>w.month===m.id)).map(m=>`<a href="/portfolio?month=${m.id}" ${month===m.id?'aria-current="page"':''}>Month ${two(m.id)}</a>`).join('')}</nav>
    ${list.map(w=>`<a class="work-row" href="${h(w.url)}" rel="noopener noreferrer" target="_blank">
      <span class="edition-label">Month ${two(w.month)}</span><div><h3>${h(w.title)}</h3><p>${h(w.summary)}</p></div>${arrow}</a>`).join('')||
    '<p>Approved student projects will appear here. To submit yours, send the president a public link and a short note about what you learned.</p>'+button('/#connect','Submit a project','plain')}
    </div>`);
}

export function communityEditor(db,user,params) {
  const rows=db.prepare('SELECT id,title,kind,body,published,version,length(image)>0 AS photo FROM highlights ORDER BY rowid DESC').all();
  const row=rows.find(r=>r.id===params.get('edit'))||{};
  const hidden=field('csrf',user.csrf);
  return `<form action="/club/community" method="post" class="editor" id="publishing">
    ${hidden}${field('id',row.id||'')}${field('version',row.version||0)}
    <label>Entry type<select name="kind">${Object.entries(types).map(([k,v])=>`<option value="${k}" ${k===row.kind?'selected':''}>${v}</option>`).join('')}</select></label>
    <label>Name or title<input name="title" maxlength="100" required value="${h(row.title)}"></label>
    <label>Role and bio, achievement or photo caption<textarea name="body" maxlength="450" rows="3" required>${h(row.body)}</textarea></label>
    <label>Photo (JPEG, PNG or WebP)<input type="file" id="picture" accept="image/png,image/jpeg,image/webp"></label>
    <input type="hidden" name="image">
    <p id="picture-note" role="status">Photos are resized before saving. Use only approved images.</p>
    ${row.photo?'<label class="inline"><input type="checkbox" name="clear"> Remove existing photo</label>':''}
    <label class="inline"><input name="publish" type="checkbox" ${row.published?'checked':''}> I have permission to publish this entry. Show it on the website.</label>
    <div class="actions"><button class="btn" id="save-entry">${row.id?'Update':'Save'} entry</button>${row.id?'<a href="/club/community">Cancel</a>':''}</div>
    </form>
    ${rows.map(r=>`<article class="letter"><b>${h(r.title)}</b><p>${types[r.kind]} · ${r.published?'Published':'Draft'}</p>
      <a class="text-link" href="/club/community?edit=${r.id}">Edit</a>
      <details><summary>Remove entry</summary><form action="/club/community" method="post">${hidden}${field('id',r.id)}${field('version',r.version)}
      <button class="danger" name="remove">Delete permanently</button></form></details></article>`).join('')}`;
}

import {randomUUID} from 'node:crypto';
export function editCommunity(db,form) {
  const id=form.get('id');
  const old=db.prepare('SELECT * FROM highlights WHERE id=?').get(id||'');
  if(id && (!old || old.version!==Number(form.get('version')))) throw new HttpError(409,'Entry changed. Reload and try again.');
  if(form.has('remove') && old) {
    db.prepare('DELETE FROM highlights WHERE id=?').run(id);
    return '/club/community?saved=removed';
  }
  const kind=form.get('kind'), title=form.get('title')?.trim(), body=form.get('body')?.trim();
  const image=form.get('image')||(form.has('clear')?'':old?.image||'');
  const published=Number(form.has('publish'));
  if(!Object.hasOwn(types,kind)||!title||title.length>100||!body||body.length>450) throw new HttpError(400,'Check the entry fields.');
  if(kind==='photo'&&!image) throw new HttpError(400,'Choose a campus photo.');
  if(image) {
    const bytes=Buffer.from(image,'base64');
    if(image.length>170000 || bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.toString('base64')!==image)
      throw new HttpError(400,'Choose a smaller photo in a supported format.');
    const used=db.prepare('SELECT sum(length(image)) AS total FROM highlights WHERE id!=?').get(id||'').total;
    if(used+image.length>3000000) throw new HttpError(413,'Gallery full. Remove an older photo before uploading another.');
  }
  db.prepare(`INSERT INTO highlights VALUES(?,?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET
    kind=excluded.kind,title=excluded.title,body=excluded.body,image=excluded.image,
    published=excluded.published,version=version+1`).run(id||randomUUID(),kind,title,body,image,published);
  return '/club/community?saved='+(published?'published':'private');
}
