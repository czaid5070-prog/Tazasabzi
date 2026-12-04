// v2
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules starts with default deny and rules_version 2', () => {
  assert.match(rulesContent, /rules_version = '2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
});

test('firestore.rules enforces email_verified == true on admin email check', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /request\.auth\.token\.email == 'zaidtabassum03@gmail\.com'/);
});

test('firestore.rules protects orders from public listing and short ID guessing', () => {
  assert.match(rulesContent, /orderId\.size\(\) >= 20/);
  assert.match(rulesContent, /allow list: if isAdminEmail\(\) \|\| \(isSignedIn\(\) && resource\.data\.riderId == request\.auth\.uid\);/);
});

test('firestore.rules restricts rider updates strictly to delivered status and own orders', () => {
  assert.match(rulesContent, /existing\(\)\.riderId == request\.auth\.uid/);
  assert.match(rulesContent, /existing\(\)\.status != 'delivered'/);
  assert.match(rulesContent, /incoming\(\)\.status == 'delivered'/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(\['status', 'updatedAt'\]\)/);
});

test('firestore.rules covers every collection from firebase-blueprint.json', () => {
  const blueprint = JSON.parse(fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8'));
  for (const pathKey of Object.keys(blueprint.firestore)) {
    const colName = pathKey.split('/')[1];
    assert.ok(rulesContent.includes(`match /${colName}/`), `Missing rules match block for ${colName}`);
  }
});

test('firestore.rules supports optional location and manual JazzCash/Easypaisa verification', () => {
  assert.match(rulesContent, /data\.lat == null && data\.lng == null/);
  assert.match(rulesContent, /pending_verification/);
  assert.match(rulesContent, /incoming\(\)\.transactionId\.size\(\) >= 4/);
  assert.match(rulesContent, /jazzcashEnabled/);
  assert.match(rulesContent, /easypaisaEnabled/);
});

