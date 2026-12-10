// Runs after npm install (postinstall). Patches @codetrix-studio/capacitor-google-auth 3.4.0-rc.4:
// its Android getAuthToken() asks for the hard-coded scope "oauth2:profile email", so the access
// token has no Drive permission and Drive answers 403 (phone testing 10 Dec 2026: "Google Drive
// refused access"). The token now asks for the scopes the app signed in with. The plugin also
// wrote the access token to logcat; that line is removed. Idempotent; fails loudly if the plugin
// code no longer matches (e.g. after an upgrade), so CI notices.
import fs from 'node:fs';
import path from 'node:path';

const file = path.join('node_modules', '@codetrix-studio', 'capacitor-google-auth', 'android', 'src', 'main',
  'java', 'com', 'codetrixstudio', 'capacitor', 'GoogleAuth', 'GoogleAuth.java');
if (!fs.existsSync(file)) { console.log('patch-google-auth: plugin not installed, skipped'); process.exit(0); }
let t = fs.readFileSync(file, 'utf8');
if (t.includes('HISABDOOT_PATCH')) { console.log('patch-google-auth: already patched'); process.exit(0); }

const edits = [
  ['  private GoogleSignInClient googleSignInClient;\n',
   '  private GoogleSignInClient googleSignInClient;\n  // HISABDOOT_PATCH: scopes for the access token (was hard-coded "profile email")\n  private String[] tokenScopes = new String[] { "profile", "email" };\n'],
  ['    Scope[] scopes = new Scope[scopeArray.length - 1];\n',
   '    tokenScopes = scopeArray;\n    Scope[] scopes = new Scope[scopeArray.length - 1];\n'],
  ['manager.getAuthToken(account, "oauth2:profile email", null, false, null, null);',
   'manager.getAuthToken(account, "oauth2:" + android.text.TextUtils.join(" ", tokenScopes), null, false, null, null);'],
  ['    Log.d("AuthenticatedBackend", "token: " + authToken + ", verification: " + stringResponse);\n', ''],
];
for (const [from, to] of edits) {
  if (!t.includes(from)) { console.error('patch-google-auth: plugin code changed, cannot patch: ' + from.trim().slice(0, 60)); process.exit(1); }
  t = t.replace(from, to);
}
fs.writeFileSync(file, t);
console.log('patch-google-auth: patched token scopes');
