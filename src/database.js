import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { months, events, notes } from './plan.js';

export function transaction(db, task) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = task();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function openDatabase(path = process.env.DB_PATH || 'data/club.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  transaction(db, () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS highlights (
        id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
        image TEXT NOT NULL, published INTEGER NOT NULL, version INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
        course TEXT NOT NULL, track TEXT NOT NULL, status TEXT NOT NULL, progress INTEGER NOT NULL, created INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS bookings (
        student TEXT REFERENCES students(id) ON DELETE CASCADE, event INTEGER NOT NULL,
        status TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(student,event)
      ) STRICT;
    `);
    // Existing local installations keep their club data when the inbox is added.
    db.exec(`CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, course TEXT NOT NULL,
      topic TEXT NOT NULL, message TEXT NOT NULL, created INTEGER NOT NULL,
      handled INTEGER NOT NULL DEFAULT 0 CHECK (handled IN (0,1))
    ) STRICT`);
    if (db.prepare('PRAGMA user_version').get().user_version !== 0) return;
    db.exec(`
      CREATE TABLE members (
        username TEXT PRIMARY KEY, password TEXT NOT NULL
      ) STRICT;
      CREATE TABLE sessions (
        digest TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES members ON DELETE CASCADE,
        expires INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE months (
        id INTEGER PRIMARY KEY CHECK (id BETWEEN 1 AND 12),
        title TEXT NOT NULL, focus TEXT NOT NULL, outcome TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','current','completed')),
        version INTEGER NOT NULL DEFAULT 1
      ) STRICT;
      CREATE TABLE events (
        id INTEGER PRIMARY KEY AUTOINCREMENT, month INTEGER NOT NULL REFERENCES months,
        title TEXT NOT NULL, kind TEXT NOT NULL, art TEXT NOT NULL,
        summary TEXT NOT NULL, description TEXT NOT NULL, lab TEXT NOT NULL DEFAULT '',
        venue TEXT NOT NULL DEFAULT '', starts TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('draft','planned','completed')),
        recap TEXT NOT NULL DEFAULT '', topics TEXT NOT NULL DEFAULT '',
        version INTEGER NOT NULL DEFAULT 1
      ) STRICT;
      CREATE TABLE work (
        id INTEGER PRIMARY KEY AUTOINCREMENT, month INTEGER NOT NULL REFERENCES months,
        title TEXT NOT NULL, summary TEXT NOT NULL, url TEXT NOT NULL,
        published INTEGER NOT NULL CHECK (published IN (0,1)), version INTEGER NOT NULL DEFAULT 1
      ) STRICT;
      CREATE TABLE notes (
        name TEXT PRIMARY KEY, body TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1
      ) STRICT;
      PRAGMA user_version=1;
    `);
    const addMonth = db.prepare('INSERT INTO months(id,title,focus,outcome) VALUES(?,?,?,?)');
    months.forEach((row, i) => addMonth.run(i + 1, ...row));
    const addEvent = db.prepare('INSERT INTO events(month,title,kind,art,summary,description,lab) VALUES(?,?,?,?,?,?,?)');
    for (const row of events) addEvent.run(...row);
    for (const [key, [, body]] of Object.entries(notes)) {
      db.prepare('INSERT INTO notes(name,body) VALUES(?,?)').run(key, body);
    }
  });
  return db;
}

// Explicit public fields keep drafts, unpublished recap text and internal notes private.
export function readPublic(db) {
  const months = db.prepare('SELECT id,title,focus,outcome,status FROM months ORDER BY id').all();
  const events = db.prepare(`SELECT id, month, title, kind, art, summary, description, lab, starts, venue, status,
    CASE WHEN status='completed' THEN recap ELSE '' END AS recap,
    CASE WHEN status='completed' THEN topics ELSE '' END AS topics
    FROM events WHERE status!='draft'
    ORDER BY starts='', starts, month, id`).all();
  const planned = events.filter(e => e.status === 'planned');
  const completed = events.filter(e => e.status === 'completed')
    .sort((a,b) => b.starts.localeCompare(a.starts) || b.month-a.month || b.id-a.id);
  const work = db.prepare('SELECT id,month,title,summary,url FROM work WHERE published=1 ORDER BY month DESC,id DESC').all();
  const highlights=db.prepare('SELECT id,kind,title,body,length(image)>0 AS photo FROM highlights WHERE published=1 ORDER BY rowid DESC').all();
  return { months, events, planned, completed, work, highlights };
}
