/* Cloudflare build: SMTP isn't available in Workers, so nodemailer is replaced by this stub (see wrangler.jsonc
   "alias"). Email goes through the Email Service binding instead (src/cf/worker.js → useMailSender). */
export default {
  createTransport() { throw new Error('SMTP is not available on Cloudflare; configure the EMAIL binding and MAIL_FROM.'); },
};
