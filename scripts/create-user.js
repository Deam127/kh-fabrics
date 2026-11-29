/**
 * Create a portal user.
 *   npm run create-user -- <username> "<Full Name>" [owner|staff]
 * The password is read from the KH_PASSWORD environment variable, or prompted for.
 */
import readline from 'node:readline';
import '../src/db-node.js';
import { db } from '../src/db.js';
import { hashPassword } from '../src/auth.js';

const [username, name, role = 'owner'] = process.argv.slice(2);
if (!username || !name) {
  process.stderr.write('Usage: npm run create-user -- <username> "<Full Name>" [owner|staff]\n');
  process.exit(1);
}

async function readPassword() {
  if (process.env.KH_PASSWORD) return process.env.KH_PASSWORD;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question('Password (10+ characters): ', (a) => { rl.close(); resolve(a); }));
}

const password = await readPassword();
if (password.length < 10) {
  process.stderr.write('Password must be at least 10 characters.\n');
  process.exit(1);
}
try {
  db.prepare('INSERT INTO users (username, name, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(username.toLowerCase(), name, hashPassword(password), role === 'staff' ? 'staff' : 'owner');
  process.stdout.write(`Created ${role} user "${username}".\n`);
} catch (err) {
  process.stderr.write(`Could not create user: ${err.message}\n`);
  process.exit(1);
}
