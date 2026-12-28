import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { openDatabase } from './database.js';
import { createHandler } from './handler.js';

const types = {
  '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml',
  '.woff':'font/woff', '.webp':'image/webp', '.mp4':'video/mp4'
};

function loadAssets() {
  const folder=new URL('../public/',import.meta.url);
  const files=new Map();
  for (const name of readdirSync(folder,{recursive:true})) {
    const type=types[extname(name)];
    if (type) files.set('/'+name.replaceAll('\\','/'),{type,body:readFileSync(new URL(name,folder))});
  }
  return files;
}

export function clubServer(db, origin=process.env.PUBLIC_ORIGIN) {
  return createServer(createHandler(db,{origin,assets:loadAssets(),president:process.env.CLUB_PRESIDENT}));
}

if (import.meta.main) {
  const db=openDatabase();
  const server=clubServer(db);
  const port=Number(process.env.PORT||3000);
  const host=process.env.HOST || '127.0.0.1';
  server.listen(port,host,()=>console.log('PW IOI Business Club listening on '+host+':'+port));
  for(const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>server.close(()=>db.close()));
}
