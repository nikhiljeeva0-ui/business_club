import { cookie, loginLimit, session, signIn, isPresident } from './auth.js';
import { receive, confirmation, inboxCSV, updateMessage } from './inbox.js';
import { publicView } from './public.js';
import { loginPage, workspace, save } from './workspace.js';
import { problem, HttpError } from './layout.js';

import { editCommunity } from './community.js';
import { handleStudent, manageStudents, exportStudents } from './students.js';
import { readPublic } from './database.js';

async function formData(req, origin, limit=200000) {
  if (req.headers.origin!==origin) throw new HttpError(403,'Open the form on the club site and try again.');
  if (req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded') {
    throw new HttpError(415,'Expected form data.');
  }
  // Some Node hosts consume the stream and supply a parsed form instead.
  if (req.readableEnded && req.body != null) {
    const body = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body;
    const params = new URLSearchParams(body);
    if (params.toString().length > limit) throw new HttpError(413,'Entry too long.');
    return params;
  }
  const buffers=[];
  let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>limit) throw new HttpError(413,'Entry too long.');
    buffers.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(buffers).toString('utf8'));
}

export function createHandler(db, {
  origin, assets=new Map(), login=loginLimit(), persist=async()=>{}, membersEnabled=true,
  president, openPeople=async()=>async()=>{}, openInbox=async()=>async()=>{}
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
    const json=(status,message)=>send(status,JSON.stringify({message}),'application/json; charset=utf-8');
    let privatePage=false,replyJSON=false;
    try {
      const url=new URL(req.url,'http://localhost');
      const path=url.pathname.replace(/\/+$/,'') || '/';
      const get=['GET','HEAD'].includes(req.method);
      privatePage=path==='/club' || path.startsWith('/club/');
      if (['/join','/dashboard','/register','/members'].includes(path)) {
        res.setHeader('X-Robots-Tag','noindex, nofollow');
        if(!get && (path!=='/members'||req.method!=='POST')) throw new HttpError(405,'Method unavailable.');
        const form=get?null:await formData(req,origin || 'http://'+req.headers.host,10000);
        return await handleStudent({db,req,res,send,redirect,path,url,form,openPeople,secure});
      }
      if(get && path.startsWith('/gallery/')) {
        const record=db.prepare("SELECT image FROM highlights WHERE id=? AND published=1 AND image!=''").get(path.slice(9));
        if(!record) throw new HttpError(404,'Photo unavailable.');
        return send(200,Buffer.from(record.image,'base64'),'image/webp');
      }
      if (path==='/connect' && req.method==='POST') {
        replyJSON=req.headers.accept?.includes('application/json');
        const form=await formData(req,origin || 'http://'+req.headers.host,20000);
        await receive(db,openInbox,form);
        return replyJSON ? json(200,confirmation) : redirect('/?sent=1#connect');
      }
      if (!get && !(privatePage && req.method==='POST')) throw new HttpError(405,'Method unavailable.');
      const asset=assets.get(path);
      if(asset) {
        res.setHeader('Cache-Control',asset.type.startsWith('text/')?'no-cache':'public, max-age=3600');
        if (asset.type==='video/mp4') {
          // The Vercel CDN serves production assets. Support seeking on the local Node server too.
          const size=asset.body.length;
          res.setHeader('Accept-Ranges','bytes');
          const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
          if (range) {
            const start=Number(range[1]);
            const end=range[2] ? Math.min(size-1,Number(range[2])) : size-1;
            if (start>end) {
              res.setHeader('Content-Range','bytes */'+size);
              return send(416,'',asset.type);
            }
            res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
            res.setHeader('Content-Length',end-start+1);
            return send(206,asset.body.subarray(start,end+1),asset.type);
          }
          res.setHeader('Content-Length',size);
        }
        return send(200,asset.body,asset.type);
      }
      if (!privatePage) return send(200,publicView(path,url.searchParams,readPublic(db)));
      res.setHeader('X-Robots-Tag','noindex, nofollow');
      if (path==='/club/setup') throw new HttpError(404,'This page is unavailable.');
      if (!membersEnabled) {
        return send(503,problem(503,'President sign-in is unavailable. Student pages are open.'));
      }
      const current=session(db,req);
      const user=current && isPresident(db,current.username,president) ? current : null;
      if(get) {
        if (!user) return path==='/club'?send(200,loginPage()):redirect('/club');
        if (path==='/club' || path==='/club/login') return redirect('/club/events');
        if (path==='/club/people' || path==='/club/people.csv') {
          await openPeople();
          if(path.endsWith('.csv')) {
            res.setHeader('Content-Disposition','attachment; filename="club-participation.csv"');
            return send(200,exportStudents(db,url.searchParams),'text/csv; charset=utf-8');
          }
        }
        if (path==='/club/inbox' || path==='/club/inbox.csv') {
          await openInbox();
          if (path==='/club/inbox.csv') {
            res.setHeader('Content-Disposition','attachment; filename="club-inbox.csv"');
            return send(200,inboxCSV(db),'text/csv; charset=utf-8');
          }
        }
        return send(200,workspace(db,path,user,url.searchParams));
      }
      const form=await formData(req,origin || 'http://'+req.headers.host,path==='/club/community'?260000:200000);
      if(path==='/club/login') {
        const token=await login(req.socket?.remoteAddress,()=>
          signIn(db,form.get('username')||'',form.get('password')||'',president));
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
      if (path==='/club/inbox') {
        const commit=await openInbox();
        const target=updateMessage(db,form);
        await commit();
        return redirect(target);
      }
      if(path==='/club/people') {
        const commit=await openPeople();
        const target=manageStudents(db,form);
        await commit();
        return redirect(target);
      }
      const target=path==='/club/community'?editCommunity(db,form):save(db,path,form);
      await persist();
      return redirect(target);
    } catch(error) {
      if(!(error instanceof HttpError)) console.error(error);
      const code=error.status || 500;
      const text=error instanceof HttpError ? error.message : 'Please try again later.';
      if (replyJSON) return json(code,text);
      return send(code,privatePage?problem(code,text,'/club','Back to workspace'):problem(code,text));
    }
  };
}
