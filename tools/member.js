import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { stdin, stdout } from 'node:process';
import { openDatabase } from '../src/database.js';
import { setPassword, checkName } from '../src/auth.js';

async function readPassword() {
  if (!stdin.isTTY) {
    let value = '';
    for await (const chunk of stdin) value += chunk;
    return value.replace(/\r?\n$/, '');
  }
  const muted = new Writable({ write(data, encoding, next) { next(); } });
  const reader = createInterface({ input: stdin, output: muted, terminal: true });
  try {
    stdout.write('New password (12+ characters, hidden) ');
    const password = await reader.question('');
    stdout.write('\nConfirm password ');
    if (await reader.question('') !== password) throw Error('Passwords do not match.');
    return password;
  } finally {
    reader.close();
    stdout.write('\n');
  }
}

const db = openDatabase();
try {
  const [, , command, username] = process.argv;
  if (command === 'export') {
    const members=db.prepare('SELECT username,password FROM members').all();
    if (!members.length) throw Error('Add at least one member before exporting the account list.');
    stdout.write(JSON.stringify(Object.fromEntries(members.map(m=>[m.username,m.password])))+'\n');
  } else if (command === 'list') {
    for (const row of db.prepare('SELECT username FROM members ORDER BY username').all()) console.log(row.username);
  } else if (['add','reset','remove'].includes(command) && username) {
    const name = checkName(username);
    const exists = db.prepare('SELECT 1 FROM members WHERE username=?').get(name);
    if (command === 'add' && exists) throw Error('Member already exists. Use reset to change their password.');
    if (command !== 'add' && !exists) throw Error('Unknown member.');
    if (command === 'remove') db.prepare('DELETE FROM members WHERE username=?').run(name);
    else await setPassword(db, name, await readPassword());
    console.log(command === 'remove' ? 'Access revoked.' : 'Member account saved. Open /club to sign in.');
  } else throw Error('Usage: npm run member -- add|reset|remove <username>  or  npm run member -- list|export');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { db.close(); }
