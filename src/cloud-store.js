import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import { checkName } from './auth.js';
import { transaction } from './database.js';
import { HttpError } from './layout.js';

// Keep student messages separate from sessions and the schedule.
const tables = ['months', 'events', 'work', 'notes', 'highlights'];

const versionedStore = pathname => ({
  async load() {
    const result = await get(pathname, { access:'private', useCache:false });
    if (result === null) return null;
    if (result.statusCode !== 200 || !result.blob.etag) throw Error('Incomplete snapshot');
    return { etag:result.blob.etag, state:await new Response(result.stream).json() };
  },
  async save(state, etag) {
    try {
      await put(pathname, JSON.stringify(state), {
        access:'private', addRandomSuffix:false, contentType:'application/json',
        ...(etag ? {allowOverwrite:true, ifMatch:etag} : {allowOverwrite:false})
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) {
        throw new HttpError(409,'Club data changed. Reload before saving again.');
      }
      throw new HttpError(503,'Club storage could not confirm this change. Reload and check the entry.');
    }
  }
});

export const privateStore = {
  ...versionedStore('pw-ioi/club-v1.json'),
  people:versionedStore('pw-ioi/participation-v1.json'),
  inbox:versionedStore('pw-ioi/inbox-v1.json')
};

export function addMembers(db, config) {
  if (!config) return false;
  const members=JSON.parse(config);
  const insert=db.prepare('INSERT INTO members(username,password) VALUES (?,?)');
  for (const [username,hash] of Object.entries(members)) {
    if (typeof hash!=='string' || !/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(hash)) throw Error('Invalid member record.');
    insert.run(checkName(username),hash);
  }
  return Object.keys(members).length>0;
}

export function snapshot(db) {
  // A session is tied
  // to its account's random salt, so a password change ends old sessions.
  const sessions=db.prepare(`SELECT digest,username,expires,substr(password,1,32) AS salt
    FROM sessions JOIN members USING(username) WHERE expires>?`).all(Date.now());
  const seq=db.prepare("SELECT name,seq FROM sqlite_sequence WHERE name IN ('events','work')").all();
  const state={schema:1,sessions,seq};
  for (const table of tables) state[table]=db.prepare('SELECT * FROM '+table).all();
  return state;
}

export function restore(db,state) {
  if (state.schema!==1 || state.months?.length!==12) throw Error('Invalid club snapshot');
  transaction(db,()=>{
    db.exec('DELETE FROM highlights; DELETE FROM sessions; DELETE FROM work; DELETE FROM events; DELETE FROM months; DELETE FROM notes;');
    for (const table of tables) {
      const columns=db.prepare('PRAGMA table_info('+table+')').all().map(c=>c.name);
      const insert=db.prepare('INSERT INTO '+table+' VALUES('+columns.map(()=>'?').join(',')+')');
      // Older deployments did not include a community gallery.
      if (table==='highlights' && state.highlights===undefined) continue;
      if (!Array.isArray(state[table])) throw Error('Invalid table '+table);
      for (const row of state[table]) insert.run(...columns.map(c=>row[c]));
    }
    // Keep deleted event IDs from being reused by a later deployment.
    db.exec("DELETE FROM sqlite_sequence WHERE name IN ('events','work')");
    for (const {name,seq} of state.seq) {
      if (['events','work'].includes(name)) db.prepare('INSERT INTO sqlite_sequence VALUES (?,?)').run(name,seq);
    }
    const session=db.prepare(`INSERT INTO sessions SELECT ?,username,? FROM members
      WHERE username=? AND substr(password,1,32)=?`);
    for (const s of state.sessions) {
      if (s.expires>Date.now()) session.run(s.digest,s.expires,s.username,s.salt);
    }
  });
}
