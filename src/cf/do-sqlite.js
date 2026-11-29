/* better-sqlite3-compatible driver over a Durable Object's SQLite storage (ctx.storage).
   Covers exactly what the app uses: prepare().get/all/run with positional or @named parameters,
   exec, transaction, and the two pragmas the migrations need. */

const META_TABLE = '_kh_meta';

/** Turn @name / :name / $name placeholders into "?" (ignoring quoted text). Returns the SQL and the slot list. */
export function compileSql(sql) {
  let out = ''; const slots = [];
  for (let i = 0; i < sql.length; i += 1) {
    const c = sql[i];
    if (c === "'" || c === '"' || c === '`') {
      const end = sql.indexOf(c, i + 1);
      const stop = end === -1 ? sql.length - 1 : end;
      out += sql.slice(i, stop + 1); i = stop;
    } else if (c === '-' && sql[i + 1] === '-') {
      const end = sql.indexOf('\n', i); const stop = end === -1 ? sql.length - 1 : end;
      out += sql.slice(i, stop + 1); i = stop;
    } else if (c === '?') {
      out += '?'; slots.push(null);
    } else if ((c === '@' || c === ':' || c === '$') && /[A-Za-z_]/.test(sql[i + 1] || '')) {
      let j = i + 1;
      while (j < sql.length && /\w/.test(sql[j])) j += 1;
      slots.push(sql.slice(i + 1, j)); out += '?'; i = j - 1;
    } else out += c;
  }
  return { sql: out, slots };
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && !ArrayBuffer.isView(v);
function toSqlValue(v) {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}

/** Map better-sqlite3 style arguments (values, an array, and/or a named-parameter object) onto the slots. */
export function bindArgs(slots, args) {
  const flat = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
  const named = flat.find(isPlainObject);
  const positional = flat.filter((a) => !isPlainObject(a));
  let p = 0;
  return slots.map((name) => {
    if (name === null) {
      if (p >= positional.length) throw new RangeError('Too few parameter values were provided');
      return toSqlValue(positional[p++]);
    }
    if (!named || !(name in named)) throw new RangeError(`Missing named parameter "${name}"`);
    return toSqlValue(named[name]);
  });
}

export class DoSqlite {
  constructor(storage) {
    this.storage = storage;
    this.sql = storage.sql;
    this.cache = new Map();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS ${META_TABLE} (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
  }

  compiled(sql) {
    if (!this.cache.has(sql)) this.cache.set(sql, compileSql(sql));
    return this.cache.get(sql);
  }

  prepare(source) {
    const { sql, slots } = this.compiled(source);
    const exec = (args) => this.sql.exec(sql, ...bindArgs(slots, args));
    return {
      get: (...args) => { const r = exec(args).toArray(); return r.length ? r[0] : undefined; },
      all: (...args) => exec(args).toArray(),
      run: (...args) => {
        exec(args).toArray();
        const meta = this.sql.exec('SELECT changes() AS changes, last_insert_rowid() AS id').one();
        return { changes: meta.changes, lastInsertRowid: meta.id };
      },
    };
  }

  exec(sql) { this.sql.exec(sql).toArray(); return this; }

  transaction(fn) {
    return (...args) => this.storage.transactionSync(() => fn(...args));
  }

  /** Only the pragmas the app needs. user_version lives in a meta table (the pragma is blocked here). */
  pragma(text, opts = {}) {
    const m = /^\s*(\w+)\s*(?:=\s*(.+?))?\s*;?\s*$/.exec(text);
    if (!m) throw new Error(`Unsupported pragma: ${text}`);
    const [, name, value] = m;
    if (name === 'user_version') {
      if (value !== undefined) {
        this.sql.exec(`INSERT INTO ${META_TABLE} (key, value) VALUES ('user_version', ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`, String(Number(value)));
        return [];
      }
      const row = this.sql.exec(`SELECT value FROM ${META_TABLE} WHERE key = 'user_version'`).toArray()[0];
      const v = row ? Number(row.value) : 0;
      return opts.simple ? v : [{ user_version: v }];
    }
    if (name === 'journal_mode') return opts.simple ? 'wal' : [{ journal_mode: 'wal' }]; // managed by Cloudflare
    const rows = this.sql.exec(`PRAGMA ${name}${value !== undefined ? ` = ${value}` : ''}`).toArray();
    return opts.simple ? (rows[0] ? Object.values(rows[0])[0] : undefined) : rows;
  }

  backup() { throw new Error('Use scripts/cf-push.js / the export endpoint to copy data on Cloudflare.'); }

  close() { /* the Durable Object owns the storage */ }
}
