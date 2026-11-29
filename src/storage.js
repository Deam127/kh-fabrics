/* Photo storage. Under Node, files live in UPLOAD_DIR; on Cloudflare the Worker swaps in an R2 store
   with useFileStore(). Names are bare file names (the part after /uploads/). All calls are async. */
import fs from 'node:fs';
import path from 'node:path';
import { UPLOAD_DIR } from './config.js';

const NAME = /^[A-Za-z0-9][\w.-]{0,120}$/;
/** File name for an /uploads/ URL (or a bare name). Throws on anything that could escape the folder. */
export function fileName(urlOrName) {
  const name = String(urlOrName).replace(/^\/uploads\//, '');
  if (!NAME.test(name) || name.includes('..')) throw new Error('Bad file name');
  return name;
}

const CONTENT_TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
export const contentType = (name) => CONTENT_TYPES[path.extname(name).toLowerCase()] || 'application/octet-stream';

const diskStore = {
  async put(name, buf) {
    await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.promises.writeFile(path.join(UPLOAD_DIR, name), buf);
  },
  async get(name) {
    try { return await fs.promises.readFile(path.join(UPLOAD_DIR, name)); } catch { return null; }
  },
  async remove(name) { await fs.promises.rm(path.join(UPLOAD_DIR, name), { force: true }); },
};

let store = diskStore;
export function useFileStore(impl) { store = impl; }

export const files = {
  put: (name, buf) => store.put(fileName(name), buf, contentType(name)),
  get: (name) => store.get(fileName(name)),
  remove: (name) => store.remove(fileName(name)),
};
