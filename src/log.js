/* Tiny timestamped logger; swap for pino if the host wants structured logs. */
const stamp = () => new Date().toISOString();

export const log = {
  info: (msg, extra) => process.stdout.write(`${stamp()} INFO  ${msg}${extra ? ` ${JSON.stringify(extra)}` : ''}\n`),
  error: (msg, err) => process.stderr.write(`${stamp()} ERROR ${msg}: ${err?.stack || err}\n`),
};
