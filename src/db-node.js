/* Node driver: a better-sqlite3 file in DATA_DIR. Import this once, before anything uses the database. */
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './config.js';
import { attachDatabase } from './db.js';

fs.mkdirSync(path.join(DATA_DIR, 'uploads'), { recursive: true });
const sqlite = new Database(path.join(DATA_DIR, 'kh.sqlite'));
sqlite.pragma('journal_mode = WAL');
attachDatabase(sqlite);
