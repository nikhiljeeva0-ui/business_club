// Create a self-contained, server-ready build. Never copy the working database.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { openDatabase, readPublic } from '../src/database.js';
import { publicView } from '../src/public.js';
import { artwork } from '../src/plan.js';

const parts = ['src', 'public', 'tools', 'test', 'api', 'vercel.json', 'package.json', 'package-lock.json', 'README.md'];
for (const dir of ['src','public','tools','test','api']) {
  for (const file of readdirSync(dir).filter(f=>f.endsWith('.js'))) {
    execFileSync(process.execPath, ['--check',dir+'/'+file]);
  }
}
for (const file of [
  ...['club','charge','plaster',...Object.keys(artwork)].map(name=>'art/'+name+'.webp'),
  'mark.svg','site.js','intro.js','site.css',
  'fonts/DMSans-400.woff','fonts/DMSans-700.woff','fonts/Fraunces-400.woff'
]) {
  if (!statSync('public/'+file).size) throw Error('Empty asset '+file);
}

const db=openDatabase(':memory:');
const data=readPublic(db);
for (const path of ['/','/roadmap','/events','/recaps','/labs/business','/labs/marketing','/labs/trading','/labs/budget','/labs/startup',...data.events.map(e=>'/events/'+e.id)]) {
  if (!publicView(path, new URLSearchParams(),data).includes('<main')) throw Error('Render failed for '+path);
}
db.close();

if(existsSync('dist/data')) throw Error('Move the runtime database out of dist/data before rebuilding. See README.');
// Only replace our generated code and assets. Preserve any unrelated runtime files.
mkdirSync('dist',{recursive:true});
for (const entry of parts) {
  rmSync('dist/'+entry,{force:true,recursive:true});
  cpSync(entry,'dist/'+entry,{recursive:true});
}
console.log('Validated code, artwork and public pages. Server build ready in dist/.');

if (process.env.VERCEL==='1' && process.env.VERCEL_ENV==='production' &&
    (process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN) && !process.env.CLUB_MEMBERS) {
  const { privateStore }=await import('../src/cloud-store.js');
  if (!await privateStore.load()) {
    const { prepareInvitation }=await import('../src/enrollment.js');
    await prepareInvitation();
  }
}
