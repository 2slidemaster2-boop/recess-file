// Publishes firestore.rules to Firebase using the service account in $GOOGLE_APPLICATION_CREDENTIALS.
// No packages needed: signs a Google OAuth token with Node's built-in crypto.
import { readFileSync } from 'node:fs';
import { createSign } from 'node:crypto';

const key = JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
const project = key.project_id;
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({
  iss: key.client_email, scope: 'https://www.googleapis.com/auth/firebase https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
  aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 600,
});
const jwt = unsigned + '.' + createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');

const tokRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
});
const tok = await tokRes.json();
if (!tok.access_token) { console.error('Could not sign in:', tok.error, tok.error_description); process.exit(1); }

const api = async (method, path, body) => {
  const r = await fetch('https://firebaserules.googleapis.com/v1/' + path, {
    method, headers: { Authorization: 'Bearer ' + tok.access_token, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error(method, path, r.status, JSON.stringify(j.error || j, null, 2)); process.exit(1); }
  return j;
};

const source = readFileSync('firestore.rules', 'utf8');
const ruleset = await api('POST', `projects/${project}/rulesets`, { source: { files: [{ name: 'firestore.rules', content: source }] } });
console.log('✅ Rules compiled:', ruleset.name);
const release = `projects/${project}/releases/cloud.firestore`;
await api('PATCH', release, { release: { name: release, rulesetName: ruleset.name } });
console.log('🚀 Rules published to', project);

// Realtime Database rules (3D Land). Skipped with a note if the database hasn't been created yet.
import { existsSync } from 'node:fs';
if (existsSync('database.rules.json')) {
  const url = `https://${project}-default-rtdb.firebaseio.com/.settings/rules.json`;
  const r = await fetch(url, { method: 'PUT', headers: { Authorization: 'Bearer ' + tok.access_token }, body: readFileSync('database.rules.json', 'utf8') });
  const body = await r.text();
  if (r.ok) console.log('🚀 Realtime Database rules published');
  else if (r.status === 404) console.log('::warning::Realtime Database not created yet, so its rules were skipped. Create it in the Firebase console (United States location).');
  else { console.error('Realtime Database rules failed:', r.status, body.slice(0, 400)); process.exit(1); }
}
