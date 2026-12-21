import test from 'node:test';
import assert from 'node:assert/strict';
import { dateKey, nextFrom, dayAfter, firstStart, upcoming } from '../src/mensili.mjs';

const rem = (day, from = '2026-01-01', h = 9, mi = 0) => ({ id: 'x', text: 'F24', day, h, mi, start: from, from });

test('il 31 cade l\'ultimo giorno nei mesi corti e poi torna al 31', () => {
  const ks = upcoming(rem(31), new Date(2027, 0, 1), 4).map(dateKey);
  assert.deepEqual(ks, ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
});
test('anno bisestile', () => assert.equal(dateKey(nextFrom(rem(30), '2028-02-01')), '2028-02-29'));
test('passaggio d\'anno', () => assert.equal(dateKey(nextFrom(rem(16), '2026-12-21')), '2027-01-16'));
test('dodici scadenze, stessa ora anche con l\'ora legale', () => {
  const ds = upcoming(rem(16, '2026-01-01', 9, 30), new Date(2026, 11, 21), 12);
  assert.equal(ds.length, 12);
  assert.equal(dateKey(ds[11]), '2027-12-16');
  assert.ok(ds.every(d => d.getHours() === 9 && d.getMinutes() === 30));
});
test('una scadenza già pagata non suona più', () => {
  const r = rem(16); r.from = dayAfter(new Date(2027, 0, 16));
  assert.equal(dateKey(upcoming(r, new Date(2026, 11, 21), 1)[0]), '2027-02-16');
});
test('oggi, ma a ora passata, parte dal mese dopo', () => {
  const now = new Date(2026, 11, 21, 10, 0), r = rem(21);
  assert.equal(dateKey(nextFrom(r, firstStart(r, '2026-12-21', now))), '2027-01-21');
  assert.equal(firstStart(rem(21, '2026-01-01', 18), '2026-12-21', now), '2026-12-21');
});
