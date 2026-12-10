const test = require('node:test');
const assert = require('node:assert/strict');
const { checkInteractions } = require('../lib/interactions');

test('flags duplicate paracetamol salts across Indian brands', () => {
  const warnings = checkInteractions([
    { brand_name: 'Crocin', generic_salt: 'Paracetamol' }
  ], [
    { brand_name: 'Dolo 650', generic_salt: 'Paracetamol' }
  ]);

  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].severity, 'high');
  assert.match(warnings[0].msg, /same active ingredient \(paracetamol\)/);
});

test('flags dangerous and cautionary pairs with severity and plain language', () => {
  const warnings = checkInteractions([
    { brand_name: 'Brufen 400', generic_salt: 'Ibuprofen' },
    { brand_name: 'Omez', generic_salt: 'Omeprazole' }
  ], [
    { brand_name: 'Warf', generic_salt: 'Warfarin' },
    { brand_name: 'Clopitab', generic_salt: 'Clopidogrel' }
  ]);

  assert.ok(warnings.some((item) => item.severity === 'high' && /bleeding risk/i.test(item.msg)));
  assert.ok(warnings.some((item) => item.severity === 'moderate' && /clopidogrel/i.test(item.msg)));
});

test('does not report a duplicate when the same brand is listed twice', () => {
  const warnings = checkInteractions([
    { brand_name: 'Dolo 650' }
  ], [
    { brand_name: 'Dolo 650' }
  ]);

  assert.equal(warnings.length, 0);
});
