import { openDatabase } from './database.js';
import { createHandler } from './handler.js';
import { loginLimit } from './auth.js';
import { problem, HttpError } from './layout.js';
import { addMembers, privateStore, restore, snapshot } from './cloud-store.js';

export function cloudHandler(env, store=privateStore) {
  const login=loginLimit();
  // Deploy previews cannot mutate the production store.
  const connected=env.VERCEL_ENV==='production' && !!(env.BLOB_STORE_ID || env.BLOB_READ_WRITE_TOKEN);

  return async function handle(req,res) {
    const db=openDatabase(':memory:');
    try {
      // Handle both the original URL and the Vercel rewrite destination.
      const url=new URL(req.url,'https://localhost');
      if (url.pathname==='/api/index' || url.pathname==='/api') {
        const route=url.searchParams.get('route')||'';
        url.searchParams.delete('route');
        req.url='/'+route+url.search;
      }
      const origin=env.PUBLIC_ORIGIN || 'https://'+req.headers.host;
      const current=connected ? await store.load() : null;
      // Only server-provisioned accounts grant access. Ignore any legacy account in storage.
      const membersEnabled=connected && addMembers(db,env.CLUB_MEMBERS);
      const names=membersEnabled ? Object.keys(JSON.parse(env.CLUB_MEMBERS)) : [];
      const president=env.CLUB_PRESIDENT ?? (names.length===1 ? names[0] : undefined);
      if (current) restore(db,current.state);
      async function persist() {
        if (!membersEnabled) throw Error('Workspace disabled');
        await store.save(snapshot(db),current?.etag);
      }
      // Only validated submissions and authenticated inbox requests read private messages.
      async function openInbox() {
        if (!connected || !store.inbox) throw new HttpError(503,'The inbox is offline. Please try again later.');
        const record=await store.inbox.load();
        db.exec('DELETE FROM messages');
        if (record) {
          if (record.state.schema!==1 || !Array.isArray(record.state.messages)) throw Error('Invalid inbox');
          const insert=db.prepare('INSERT INTO messages(id,name,email,course,topic,message,created,handled) VALUES(?,?,?,?,?,?,?,?)');
          for (const m of record.state.messages) insert.run(m.id,m.name,m.email,m.course,m.topic,m.message,m.created,m.handled);
        }
        return ()=>store.inbox.save({schema:1,messages:db.prepare('SELECT * FROM messages').all()},record?.etag);
      }
      async function openPeople() {
        if (!connected || !store.people || !membersEnabled) throw new HttpError(503,'Member services are unavailable in this environment.');
        const record=await store.people.load();
        if(record) {
          if(record.state.schema!==1) throw Error('Invalid participation data');
          for(const table of ['students','bookings']) {
            const keys=db.prepare('PRAGMA table_info('+table+')').all().map(c=>c.name);
            const add=db.prepare('INSERT INTO '+table+' VALUES('+keys.map(()=>'?').join(',')+')');
            for(const row of record.state[table]) add.run(...keys.map(key=>row[key]));
          }
        }
        return ()=>store.people.save({schema:1,students:db.prepare('SELECT * FROM students').all(),
          bookings:db.prepare('SELECT * FROM bookings').all()},record?.etag);
      }
      await createHandler(db,{
        origin,login,persist,membersEnabled,openInbox,president,openPeople
      })(req,res);
    } catch {
      // Never replace existing data with the initial plan after a failed read.
      res.writeHead(503,{'Cache-Control':'no-store','Content-Type':'text/html; charset=utf-8'});
      res.end(problem(503,'Club storage is temporarily unavailable. Please try again shortly.'));
    } finally {
      db.close();
    }
  };
}
