import { cookie, loginLimit, session, signIn } from './auth.js';
import { publicView } from './public.js';
import { loginPage, workspace, save } from './workspace.js';
import { problem, HttpError } from './layout.js';

import { setupPage, enroll } from './enrollment.js';
import { readPublic } from './database.js';

async function formData(req, origin) {
  if (req.headers.origin!==origin) throw new HttpError(403,'Open the form on the club site and try again.');
  if (req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded') {
    throw new HttpError(415,'Expected form data.');
  }
  // Some Node hosts consume the stream and supply a parsed form instead.
  if (req.readableEnded && req.body != null) {
    const body = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body;
    const params = new URLSearchParams(body);
    if (params.toString().length > 200000) throw new HttpError(413,'Entry too long.');
    return params;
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

export function createHandler(db, {
  origin, assets=new Map(), login=loginLimit(), persist=async()=>{}, membersEnabled=true, setup=null
}={}) {
  if (origin && (!/^https?:\/\//.test(origin) || new URL(origin).origin!==origin)) {
    throw Error('Set PUBLIC_ORIGIN to a full site origin without a trailing slash.');
  }
  const secure=!!origin?.startsWith('https://');
  if(process.env.NODE_ENV==='production' && !secure) throw Error('Set an HTTPS PUBLIC_ORIGIN in production.');
  return async function handle(req,res) {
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
      if (setup && !membersEnabled) {
        if (get) return path==='/club' ? send(200,setupPage()) : redirect('/club');
        if (path!=='/club/setup') throw new HttpError(403,'Member setup required.');
        const form=await formData(req,origin);
        const accepted=await login(req.socket?.remoteAddress,async()=>
          (await enroll(db,form,setup)) || null);
        if (accepted===false) return send(429,setupPage('Too many attempts. Try again later.'));
        if (!accepted) return send(400,setupPage('Check the code, username and matching passwords.'));
        await persist();
        return redirect('/club');
      }
      if (!membersEnabled) {
        return send(503,problem(503,'The private club workspace is awaiting setup. Student pages are open.'));
      }
      const user=session(db,req);
      if(get) {
        if (!user) return path==='/club'?send(200,loginPage()):redirect('/club');
        if (path==='/club' || path==='/club/login') return redirect('/club/events');
        return send(200,workspace(db,path,user,url.searchParams));
      }
      const form=await formData(req,origin || 'http://'+req.headers.host);
      if(path==='/club/login') {
        const token=await login(req.socket?.remoteAddress,()=>
          signIn(db,form.get('username')||'',form.get('password')||''));
        if(token===false) return send(429,loginPage('Too many attempts. Try again later.'));
        if(!token) return send(401,loginPage('Username or password was incorrect.'));
        await persist();
        res.setHeader('Set-Cookie',cookie(token,secure));
        return redirect('/club/events');
      }
      if(!user) throw new HttpError(401,'Sign in to the workspace first.');
      if(form.get('csrf')!==user.csrf) throw new HttpError(403,'Reload the form and try again.');
      if(path==='/club/logout') {
        db.prepare('DELETE FROM sessions WHERE digest=?').run(user.id);
        await persist();
        res.setHeader('Set-Cookie',cookie('',secure));
        return redirect('/club');
      }
      const target=save(db,path,form);
      await persist();
      return redirect(target);
    } catch(error) {
      if(!(error instanceof HttpError)) console.error(error);
      const code=error.status || 500;
      const text=error instanceof HttpError ? error.message : 'Please try again later.';
      return send(code,privatePage?problem(code,text,'/club','Back to workspace'):problem(code,text));
    }
  };
}
