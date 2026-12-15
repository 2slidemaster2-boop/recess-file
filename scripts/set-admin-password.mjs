// Sets a new password on the index.games admin account.
// The new password comes from the ADMIN_NEW_PASSWORD GitHub secret and is never printed.
import { readFileSync } from 'node:fs';
import { createSign } from 'node:crypto';

const ADMIN_UID = 'O9bgwGrjgRVZUgXKbzf6UsyEzTx2';
const pw = process.env.NEW_PW || '';
if (pw.length < 6) { console.error('::error::ADMIN_NEW_PASSWORD must be at least 6 characters.'); process.exit(1); }

const key = JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({
  iss: key.client_email, scope: 'https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/cloud-platform',
  aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 600,
});
const jwt = unsigned + '.' + createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
const tok = await (await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
})).json();
if (!tok.access_token) { console.error('Could not sign in:', tok.error, tok.error_description); process.exit(1); }

const r = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${key.project_id}/accounts:update`, {
  method: 'POST', headers: { Authorization: 'Bearer ' + tok.access_token, 'Content-Type': 'application/json' },
  body: JSON.stringify({ localId: ADMIN_UID, password: pw }),
});
const j = await r.json().catch(() => ({}));
if (!r.ok) { console.error('Update failed:', r.status, j.error?.message || ''); process.exit(1); }
console.log('✅ Admin password updated for', j.email || ADMIN_UID);
