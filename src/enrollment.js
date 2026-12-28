import { randomBytes, timingSafeEqual } from 'node:crypto';
import { get, put } from '@vercel/blob';
import { checkName, setPassword } from './auth.js';
import { document, brand, escape as h } from './layout.js';

const pathname='club-setup.txt';
const readCode=()=>get(pathname,{access:'private',useCache:false});

// Only a production build can create the first invitation. A web request
// cannot trigger a write or ask the server to reveal the code.
export async function prepareInvitation() {
  if (await readCode()) return;
  const code=randomBytes(24).toString('base64url');
  await put(pathname,code,{
    access:'private', addRandomSuffix:false, allowOverwrite:false,
    contentType:'text/plain', ttlDays:7
  });
  console.log('First member invitation saved in private Blob storage.');
}

export async function verifyInvitation(input) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(input)) return false;
  const result=await readCode();
  if (!result || result.statusCode!==200) return false;
  const text=await new Response(result.stream).text();
  return text.length===32 && timingSafeEqual(Buffer.from(input),Buffer.from(text));
}

export function setupPage(message='') {
  return document('President setup',`<main class="access">
    <form class="editor" method="post" action="/club/setup">
      ${brand}<p class="eyebrow">President only</p><h1>Set up admin access.</h1>
      <p>Use the one-time code from the club’s private Vercel storage to create the president’s account.</p>
      ${message ? `<p role="alert">${h(message)}</p>` : ''}
      <label>Setup code<input name="code" type="password" required maxlength="32" autocomplete="one-time-code"></label>
      <label>Choose a username<input name="username" required minlength="3" maxlength="40" autocomplete="username" autocapitalize="none"></label>
      <label>Choose a password (12+ characters)<input name="password" type="password" required minlength="12" maxlength="256" autocomplete="new-password"></label>
      <label>Confirm password<input name="confirm" type="password" required minlength="12" maxlength="256" autocomplete="new-password"></label>
      <button class="btn">Create president account</button><a class="text-link" href="/">← Student view</a>
    </form></main>`,'private');
}

export async function enroll(db,form,verify) {
  const username=form.get('username')||'';
  const password=form.get('password')||'';
  if (!(await verify((form.get('code')||'').trim()))) return false;
  try { checkName(username); } catch { return false; }
  if (password.length<12 || password.length>256 || password!==form.get('confirm')) return false;
  await setPassword(db,username,password);
  return true;
}
