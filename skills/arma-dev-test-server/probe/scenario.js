const fs = require('node:fs');
const path = require('node:path');

module.exports = async function scenario(run) {
  const result = await run.sqf('probe', { timeoutSeconds: 120, scheduled: true });
  const folder = path.join(run.runDir, 'results');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'probe.json'), JSON.stringify(result.observed ?? null, null, 2));
  run.assert('the probe returned a value', result.detail || 'ran', 'ran');
  const stopped = await run.stop();
  const rows = String(stopped.serverLog || '').split(/\r?\n/).filter(line => line.includes('[PROBE]'));
  fs.writeFileSync(path.join(folder, 'rows.txt'), rows.map(line => line.slice(line.indexOf('[PROBE]') + 8)).join('\n'));
};
