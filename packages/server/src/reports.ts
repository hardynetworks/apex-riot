import fs from 'node:fs/promises';
import { config } from './config.js';
import { signBody } from './outbox.js';

/** A player reported someone: keep a copy here and tell the launcher's admins. */
export async function reportToLauncher(entry: object) {
  const { apiUrl, resultSecret } = config.launcher, body = JSON.stringify(entry);
  await fs.mkdir(config.dataDir, { recursive: true });
  await fs.appendFile(`${config.dataDir}/reports.jsonl`, body + '\n');
  if (!apiUrl || !resultSecret) return;
  await fetch(`${apiUrl.replace(/\/$/, '')}/v1/reports`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-game-id': config.gameId, 'x-game-signature': signBody(body, resultSecret) }, body }).catch(() => {});
}
