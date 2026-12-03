#!/usr/bin/env node
/**
 * HIS-15 (NF-06): HisabDoot ships with no ads, analytics or tracking SDKs.
 * Fails (exit 1) if package.json or package-lock.json contains a known
 * tracker/ads/analytics package. Run: `npm run check:trackers`.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Package-name patterns that are never allowed. */
const BANNED = [
  { label: 'Firebase', re: /^(firebase|@firebase\/|@react-native-firebase\/|@capacitor-firebase\/|capacitor-firebase)/i },
  { label: 'analytics', re: /analytics/i },
  { label: 'AdMob / ads', re: /admob|google-mobile-ads|@capacitor-community\/admob/i },
  { label: 'Sentry', re: /^(@sentry\/|sentry(-|$)|raven-js$)/i },
  { label: 'Mixpanel', re: /mixpanel/i },
  { label: 'Segment', re: /^(@segment\/|segment-analytics)/i },
  { label: 'Amplitude', re: /amplitude/i },
  { label: 'Facebook SDK', re: /^(facebook-|@facebook\/|react-native-fbsdk|fbsdk)|facebook-?sdk|fb-sdk/i },
];

function banned(name) {
  return BANNED.find((b) => b.re.test(name));
}

const hits = [];

const pkgPath = resolve(root, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
  for (const name of Object.keys(pkg[field] ?? {})) {
    const b = banned(name);
    if (b) hits.push(`package.json ${field}: ${name} (${b.label})`);
  }
}

const lockPath = resolve(root, 'package-lock.json');
if (existsSync(lockPath)) {
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  for (const key of Object.keys(lock.packages ?? {})) {
    if (!key) continue;
    const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
    const b = banned(name);
    if (b) hits.push(`package-lock.json: ${key} (${b.label})`);
  }
}

if (hits.length) {
  console.error('✖ Tracking / ads / analytics packages are not allowed (HIS-15):');
  for (const h of hits) console.error('  - ' + h);
  process.exit(1);
}
console.log('✔ No tracker, ads or analytics packages found.');
