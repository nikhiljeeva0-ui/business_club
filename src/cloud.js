import { openDatabase } from './database.js';
import { createHandler } from './handler.js';
import { loginLimit } from './auth.js';
import { problem } from './layout.js';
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
      const membersEnabled=connected && addMembers(db,env.CLUB_MEMBERS);
      if (current) restore(db,current.state);
      async function persist() {
        if (!membersEnabled) throw Error('Workspace disabled');
        await store.save(snapshot(db),current?.etag);
      }
      await createHandler(db,{origin,login,persist,membersEnabled})(req,res);
    } catch {
      // Never replace existing data with the initial plan after a failed read.
      res.writeHead(503,{'Cache-Control':'no-store','Content-Type':'text/html; charset=utf-8'});
      res.end(problem(503,'Club storage is temporarily unavailable. Please try again shortly.'));
    } finally {
      db.close();
    }
  };
}
