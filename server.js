import './src/db-node.js'; // attach the SQLite file before anything touches the database
import app from './src/app.js';
import { PORT, HOST } from './src/config.js';
import { purgeExpiredSessions } from './src/auth.js';
import { startInstagramScheduler } from './src/instagram.js';
import { log } from './src/log.js';
import { PAYFAST } from './src/config.js';

app.listen(PORT, HOST, () => {
  log.info(`K & H Fabrics running on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  if (PAYFAST.merchantId) {
    if (PAYFAST.sandbox) log.info('PayFast is in SANDBOX mode: no real money is taken. Set PAYFAST_SANDBOX=0 to go live.');
    else if (!PAYFAST.passphrase) log.error('PayFast', 'Live mode without PAYFAST_PASSPHRASE: card payments are disabled until a passphrase is set.');
  }
  startInstagramScheduler();
  setInterval(purgeExpiredSessions, 6 * 60 * 60 * 1000).unref();
});
