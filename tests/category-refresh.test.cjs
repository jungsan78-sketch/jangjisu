const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(file, name, context) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
    .replace(/^import .*$/gm, '').replace(/export (default )?/g, '');
  return vm.runInNewContext(source + '\n' + name, context);
}

async function refresh(body, status = 200, debug = false) {
  const fetchTrackifyCategoryDistribution = load('lib/prisonCategoryDistribution.js', 'fetchTrackifyCategoryDistribution', {
    URL, AbortSignal, fetch: async () => new Response(JSON.stringify(body), { status }),
  });
  const previous = { cachedAt: 123, payload: { items: [{ category: '여행', totalSec: 60 }] } };
  const writes = [];
  const handler = load('pages/api/prison-category-distribution.js', 'handler', {
    ALL_PRISON_MEMBERS: [{ station: 'https://www.sooplive.com/station/member' }],
    readSnapshotCache: async () => ({ record: previous }),
    writeSnapshotCache: async (_, key, record) => writes.push(record),
    resolveReplayMonth: () => ({ year: 2026, month: 11, monthKey: '2026-11' }),
    isReplayMonthCacheFresh: () => false, getReplayMonthStorageTtl: () => 3600,
    fetchTrackifyCategoryDistribution,
  });
  const result = await handler({ query: { member: 'member', debug: debug ? '1' : '' } }, {
    setHeader() {}, status() { return this; }, json(data) { return data; },
  });
  return { result, writes };
}

test('category refresh preserves the previous snapshot on unavailable, invalid or empty results', async () => {
  for (const input of [[{}, 403], [{}], [{ items: [], totalSec: 0 }], [{ items: [], totalSec: 12 }]]) {
    const { result, writes } = await refresh(...input);
    assert.equal(result.stale, true);
    assert.equal(result.cachedAt, 123);
    assert.equal(writes.length, 0);
    assert.equal(result.refreshError, undefined);
  }
  assert.equal((await refresh({}, 503, true)).result.refreshError, 'http-503');
});

test('category refresh saves the updated total and success timestamp', async () => {
  const { result, writes } = await refresh({ totalSec: 120, items: [{ category: '여행', totalSec: 120 }] });
  assert.equal(result.stale, false);
  assert.equal(result.cachedAt, writes[0].cachedAt);
  assert.equal(result.totalSec, 120);
});
