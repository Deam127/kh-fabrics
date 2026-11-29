/* Catalogue search that behaves the way customers type:
   - every word counts on its own ("green velvet" finds green velvets, not the exact phrase)
   - plurals and a few shop words are understood (curtains → curtain, wedding → bridal, uniform → gingham)
   - colour words also match the colours detected in the photos
   - if nothing matches every word, products matching most words are shown instead
   - an obvious typo ("shweshwee") is corrected against the words in the catalogue */
import { db } from './db.js';
import { FAMILY_KEYS } from './colours.js';

const STOP = new Set(['a', 'an', 'and', 'the', 'for', 'of', 'in', 'to', 'my', 'with', 'fabric', 'fabrics', 'material', 'cloth', 'some', 'i', 'need', 'want']);
const SYNONYMS = {
  wedding: ['wedding', 'bridal', 'bride'], bride: ['bridal', 'bride', 'wedding'], bridesmaid: ['bridesmaid', 'occasion', 'chiffon', 'satin'],
  matric: ['matric', 'dance', 'occasion', 'evening', 'sequin'], prom: ['matric', 'dance', 'evening'], dance: ['dance', 'matric', 'evening'],
  uniform: ['uniform', 'gingham', 'school'], school: ['school', 'uniform', 'gingham'],
  curtain: ['curtain', 'blockout', 'sheer', 'voile'], blind: ['blind'],
  sofa: ['sofa', 'upholstery', 'couch'], couch: ['couch', 'sofa', 'upholstery'], chair: ['chair', 'upholstery'],
  traditional: ['traditional', 'shweshwe', 'ankara', 'umbhaco', 'xhosa', 'kente'], african: ['african', 'ankara', 'shweshwe', 'kente', 'wax'],
  zipper: ['zip'], zippers: ['zip'], cotton: ['cotton', 'poplin', 'calico'], stretch: ['stretch', 'spandex', 'elastane', 'knit'],
  gray: ['grey', 'gray'], color: ['colour'], sequins: ['sequin'], sparkly: ['sequin', 'glitter'], wool: ['wool', 'yarn', 'knit'],
};
const COLOUR_WORDS = { gray: 'grey', silver: 'grey', ivory: 'white', beige: 'cream', gold: 'yellow', maroon: 'red', burgundy: 'red', wine: 'red', turquoise: 'teal', lilac: 'purple' };
const MAX_TOKENS = 6;
const MAX_TOKEN_LENGTH = 30; // Cloudflare caps LIKE patterns at 50 bytes
const FIELDS = ['p.name', 'p.description', 'p.colour', 'p.composition', 'c.name', 'd.name'];

/** Singular form for matching: "curtains" → "curtain", "dresses" → "dress", "zips" → "zip". */
export function stem(word) {
  if (word.length > 4 && /(sses|shes|ches|xes|zes)$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function tokenize(q) {
  return [...new Set(String(q).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w)).map((w) => stem(w.slice(0, MAX_TOKEN_LENGTH))))].slice(0, MAX_TOKENS);
}

function levenshtein(a, b) {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0]; prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/** Words that appear in the live catalogue (names, categories, compositions, colours). */
export function vocabulary() {
  const rows = db.prepare(`SELECT p.name || ' ' || p.colour || ' ' || p.composition AS t FROM products p WHERE p.is_active = 1
    UNION ALL SELECT name FROM categories`).all();
  const words = new Set();
  for (const { t } of rows) for (const w of String(t).toLowerCase().split(/[^a-z]+/)) if (w.length > 2) words.add(stem(w));
  return words;
}

/** Closest catalogue word for a likely typo, or null. */
export function correct(token, vocab = vocabulary()) {
  if (token.length < 4 || vocab.has(token)) return null;
  let best = null; let bestD = token.length >= 7 ? 3 : 2;
  for (const w of vocab) {
    if (Math.abs(w.length - token.length) >= bestD) continue;
    const d = levenshtein(token, w);
    if (d < bestD) { best = w; bestD = d; }
  }
  return best;
}

const TITLE_FIELDS = ['p.name', 'c.name', 'd.name'];
/** The field with a leading space and common separators turned into spaces, so "% word" matches word starts. */
const words = (f) => `(' ' || REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(${f}, ''), '/', ' '), '-', ' '), '(', ' '), CHAR(10), ' '))`;

/* Search words are inlined as SQL string literals rather than bound: they can only contain a-z and 0-9
   (tokenize() splits on everything else, synonyms and colour keys are constants), so there is nothing to
   escape, and it keeps multi-word searches under Cloudflare's limit of bound parameters per query. */
const SAFE_WORD = /^[a-z0-9]{1,30}$/;
const wordStart = (w) => `'% ${w}%'`; // word start: "red" must not match "embroidered"

/** SQL condition for one token (any synonym in any field, or a matching photo colour).
    title is the narrower condition (name or category) used to rank the best matches first. */
function tokenClause(token) {
  const alts = (SYNONYMS[token] || [token]).filter((w) => SAFE_WORD.test(w));
  const parts = alts.flatMap((w) => FIELDS.map((f) => `${words(f)} LIKE ${wordStart(w)}`));
  const titleParts = alts.flatMap((w) => TITLE_FIELDS.map((f) => `${words(f)} LIKE ${wordStart(w)}`));
  const family = COLOUR_WORDS[token] || (FAMILY_KEYS.includes(token) ? token : null);
  if (family && SAFE_WORD.test(family)) {
    parts.push(`EXISTS (SELECT 1 FROM product_images i WHERE i.product_id = p.id AND (',' || i.colour_families || ',') LIKE '%,${family},%')`);
  }
  if (!parts.length) return { sql: '0', title: '0', params: {} };
  return { sql: `(${parts.join(' OR ')})`, title: titleParts.length ? `(${titleParts.join(' OR ')})` : '0', params: {} };
}

/**
 * Build the search filter. mode 'all' needs every word; 'any' needs one (ranked by how many match).
* Returns { where, params, score }: score counts matched words, double for a match in the name or category.
 */
export function searchFilter(tokens, mode = 'all') {
  const clauses = tokens.map(tokenClause);
  const params = Object.assign({}, ...clauses.map((c) => c.params));
  const score = clauses.length ? clauses.map((c) => `(CASE WHEN ${c.title} THEN 2 WHEN ${c.sql} THEN 1 ELSE 0 END)`).join(' + ') : 'NULL'; // not a bare number: SQLite would read ORDER BY 0 as a column position
  const where = clauses.length ? `(${clauses.map((c) => c.sql).join(mode === 'all' ? ' AND ' : ' OR ')})` : '1';
  return { where, params, score };
}
