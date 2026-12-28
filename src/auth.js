import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { transaction } from './database.js';

const derive = promisify(scrypt);
const options = { N: 65536, r: 8, p: 2, maxmem: 96 * 1024 * 1024 };
const ttl = 8 * 3600;
const digest = s => createHash('sha256').update(s).digest('hex');
const dummy = '0'.repeat(32) + ':' + '0'.repeat(128);

export function checkName(input) {
  const name = input.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(name)) throw Error('Choose a username of 3–40 letters, numbers, dots, dashes or underscores.');
  return name;
}

export async function setPassword(db, input, password) {
  const name = checkName(input);
  if (password.length < 12 || password.length > 256) throw Error('Use a password between 12 and 256 characters.');
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64, options);
  transaction(db, () => {
    db.prepare('DELETE FROM sessions WHERE username=?').run(name);
    db.prepare('INSERT INTO members VALUES(?,?) ON CONFLICT(username) DO UPDATE SET password=excluded.password')
      .run(name, salt + ':' + key.toString('hex'));
  });
}

// The account claimed with the private invitation is the president. With
// multiple provisioned accounts, require an explicit choice and fail closed.
export function isPresident(db, name, configured) {
  if (configured!==undefined) return name===configured.trim().toLowerCase();
  const accounts=db.prepare('SELECT username FROM members LIMIT 2').all();
  return accounts.length===1 && accounts[0].username===name;
}

export async function signIn(db, username, password, president) {
  const name = username.trim().toLowerCase();
  const user = db.prepare('SELECT password FROM members WHERE username=?').get(name);
  const [salt, encoded] = (user?.password ?? dummy).split(':');
  const key = await derive(password.slice(0, 257), salt, 64, options);
  if (!timingSafeEqual(key, Buffer.from(encoded, 'hex')) || !user) return null;
  const token = randomBytes(32).toString('hex');
  return transaction(db, () => {
    if (!isPresident(db,name,president)) return null;
    // Recheck in case an account was revoked during password verification.
    if (!db.prepare('SELECT 1 FROM members WHERE username=? AND password=?').get(name, user.password)) return null;
    db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), name, Date.now() + ttl * 1000);
    return token;
  });
}

export function session(db, req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)club_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token) return null;
  const id = digest(token);
  const user = db.prepare('SELECT username FROM sessions WHERE digest=? AND expires>?').get(id, Date.now());
  return user && { ...user, id, csrf: digest('club-form:' + token) };
}

export function cookie(token, secure) {
  return 'club_session=' + token + '; Path=/club; HttpOnly; SameSite=Strict; Max-Age=' +
    (token ? ttl : 0) + (secure ? '; Secure' : '');
}

// Per-process guard for this single-server app. Do not trust client-supplied IP headers.
export function loginLimit() {
  const attempts = new Map();
  let active = 0;
  return async function login(ip, verify) {
    const now = Date.now();
    for (const [key, entry] of attempts) if (entry.until <= now) attempts.delete(key);
    const count = attempts.get(ip) || { tries: 0, until: now + 10 * 60_000 };
    if (count.tries >= 10 || active >= 2) return false;
    count.tries++;
    attempts.set(ip, count);
    active++;
    try {
      const token = await verify();
      if (token) attempts.delete(ip);
      return token;
    } finally { active--; }
  };
}
