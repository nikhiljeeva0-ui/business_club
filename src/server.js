import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { openDatabase, readPublic } from './database.js';
import { cookie, loginLimit, session, signIn } from './auth.js';
import { publicView } from './public.js';
import { loginPage, workspace, save } from './workspace.js';
import { problem, HttpError } from './layout.js';

const types = {
  '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml',
  '.woff':'font/woff', '.webp':'image/webp'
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

async function formData(req, origin) {
  if (req.headers.origin!==origin) throw new HttpError(403,'Open the form on the club site and try again.');
  if (req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded') {
    throw new HttpError(415,'Expected form data.');
  }
  const buffers=[];
  let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>200000) throw new HttpError(413,'Entry too long.');
    buffers.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(buffers).toString('utf8'));
}

export function clubServer(db, origin=process.env.PUBLIC_ORIGIN) {
  if (origin && (!/^https?:\/\//.test(origin) || new URL(origin).origin!==origin)) {
    throw Error('Set PUBLIC_ORIGIN to a full site origin without a trailing slash.');
  }
  const secure=!!origin?.startsWith('https://');
  if(process.env.NODE_ENV==='production' && !secure) throw Error('Set an HTTPS PUBLIC_ORIGIN in production.');
  const assets=loadAssets(), login=loginLimit();

  return createServer(async(req,res)=>{
    const send=(status,body,type='text/html; charset=utf-8')=>{
      res.writeHead(status,{'Content-Type':type});
      res.end(req.method==='HEAD'?undefined:body);
    };
    const redirect=href=>{res.writeHead(303,{Location:href});res.end();};
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','same-origin');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'");
    let privatePage=false;
    try {
      const url=new URL(req.url,'http://localhost');
      const path=url.pathname.replace(/\/+$/,'') || '/';
      const get=['GET','HEAD'].includes(req.method);
      privatePage=path==='/club' || path.startsWith('/club/');
      if (!get && !(privatePage && req.method==='POST')) throw new HttpError(405,'Method unavailable.');
      const asset=assets.get(path);
      if(asset) {
        res.setHeader('Cache-Control',asset.type.startsWith('text/')?'no-cache':'public, max-age=3600');
        return send(200,asset.body,asset.type);
      }
      if (!privatePage) return send(200,publicView(path,url.searchParams,readPublic(db)));
      res.setHeader('X-Robots-Tag','noindex, nofollow');
      const user=session(db,req);
      if(get) {
        if (!user) return path==='/club'?send(200,loginPage()):redirect('/club');
        if (path==='/club' || path==='/club/login') return redirect('/club/events');
        return send(200,workspace(db,path,user,url.searchParams));
      }
      const form=await formData(req,origin || 'http://'+req.headers.host);
      if(path==='/club/login') {
        const token=await login(req.socket.remoteAddress,()=>
          signIn(db,form.get('username')||'',form.get('password')||''));
        if(token===false) return send(429,loginPage('Too many attempts. Try again later.'));
        if(!token) return send(401,loginPage('Username or password was incorrect.'));
        res.setHeader('Set-Cookie',cookie(token,secure));
        return redirect('/club/events');
      }
      if(!user) throw new HttpError(401,'Sign in to the workspace first.');
      if(form.get('csrf')!==user.csrf) throw new HttpError(403,'Reload the form and try again.');
      if(path==='/club/logout') {
        db.prepare('DELETE FROM sessions WHERE digest=?').run(user.id);
        res.setHeader('Set-Cookie',cookie('',secure));
        return redirect('/club');
      }
      return redirect(save(db,path,form));
    } catch(error) {
      if(!(error instanceof HttpError)) console.error(error);
      const code=error.status || 500;
      const text=error instanceof HttpError ? error.message : 'Please try again later.';
      return send(code,privatePage?problem(code,text,'/club','Back to workspace'):problem(code,text));
    }
  });
}

if (import.meta.main) {
  const db=openDatabase();
  const server=clubServer(db);
  const port=Number(process.env.PORT||3000);
  const host=process.env.HOST || '127.0.0.1';
  server.listen(port,host,()=>console.log('PW IOI Business Club listening on '+host+':'+port));
  for(const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>server.close(()=>db.close()));
}
