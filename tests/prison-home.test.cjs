const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const read = file => fs.readFileSync(require('node:path').join(__dirname, '..', file), 'utf8');

test('today defaults to the warden and keeps only matching dates and all parts', () => {
  const source = read('components/prison/home/HomeDashboard.js');
  const groups = vm.runInNewContext(source.slice(source.indexOf('function todayGroups'), source.indexOf('function Today(')) + 'todayGroups');
  const row = { member: '비비안', year: 2026, month: 12, day: 1, segments: [{ title: '소통' }, { title: '합방' }] };
  const result = groups([row, { ...row, member: '유오늘', month: 11 }, { ...row, member: '히루룽', day: 2 }], '2026-12-01');
  assert.deepEqual([...result.keys()], ['장지수', '비비안']);
  assert.equal(result.get('비비안').length, 2);
  assert.equal(result.get('장지수').length, 0);
});

test('podium reads a snapshot only, even on a miss, and includes tied third place', async () => {
  const src = read('pages/api/prison-broadcast-data.js');
  const monthKey = '2026-12';
  let snapshot;
  const context = {
    resolveReplayMonth: () => ({ monthKey }), cacheKey: () => 'key',
    readBroadcastDataCache: async () => ({ record: { payload: snapshot } }),
    publicPayload: p => p, applyPrisonBroadcastDataOverrides: p => p,
    withRankings: p => ({ rankings: { peakViewers: p.rows } }),
  };
  const handler = vm.runInNewContext(read('lib/prisonPenaltyScore.js').replace(/export /g, '') +
    '\n' + src.slice(src.indexOf('async function handler(')) + '\nhandler', context);
  const request = () => handler({ query: { view: 'podium' } }, {
    setHeader() {}, status(code) { assert.equal(code, 200); return this; }, json(data) { return data.podium; },
  });
  assert.equal((await request()).length, 0);
  snapshot = { monthKey, rows: [4, 3, 2, 2, 1].map((n, id) => ({
    id, nickname: String(id), peakViewers: n, donations: n, cumulativeViewers: n, broadcastMinutes: n, monthlyReady: true,
  })) };
  const podium = await request();
  assert.deepEqual(Array.from(podium, p => p.penaltyRank), [1, 2, 3, 3]);
  assert.deepEqual(Object.keys(podium[0]), ['nickname', 'penaltyRank', 'penaltyScore']);
});
