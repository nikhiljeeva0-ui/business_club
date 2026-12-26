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
      // An explicit membership list takes precedence over the initial account.
      const managed=!!env.CLUB_MEMBERS;
      const first=managed ? null : current?.state.first;
      const accounts=managed ? env.CLUB_MEMBERS : first && JSON.stringify(first);
      const membersEnabled=connected && addMembers(db,accounts);
      const setup=connected && !current && !managed ? store.verifyInvitation : null;
      if (current) restore(db,current.state);
      async function persist() {
        if (!membersEnabled && !setup) throw Error('Workspace disabled');
        const state=snapshot(db);
        if (!managed) {
          const user=db.prepare('SELECT username,password FROM members').get();
          if (!user) throw Error('Missing first member');
          state.first={ [user.username]:user.password };
        }
        // The first claim is create-only. Any subsequent request sees current
        // and no longer accepts an invitation, including concurrent claims.
        await store.save(state,current?.etag);
      }
      await createHandler(db,{origin,login,persist,membersEnabled,setup})(req,res);
    } catch {
      // Never replace existing data with the initial plan after a failed read.
      res.writeHead(503,{'Cache-Control':'no-store','Content-Type':'text/html; charset=utf-8'});
      res.end(problem(503,'Club storage is temporarily unavailable. Please try again shortly.'));
    } finally {
      db.close();
    }
  };
}
