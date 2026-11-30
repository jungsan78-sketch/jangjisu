const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const strip = (s) => s.replace(/^import[\s\S]*?from '[^']+';\r?\n/gm, '').replace(/export /g, '').replace('default async function', 'async function');
function sourceApi(fetchImpl) {
  const ctx = vm.createContext({ fetch: fetchImpl, URL, AbortController, setTimeout, clearTimeout });
  vm.runInContext(strip(read('lib/prisonBroadcastDataSources.js')) + '\n globalThis.api={broadcastMinutesFromText,fetchPoonggoDay,fetchPoonggoMonth,mapWithConcurrency,reconcileBroadcastDay,formatDateKey,BROADCAST_TIME_VERSION};', ctx);
  return ctx.api;
}
const api = sourceApi();
test('duration supports days, hours, minutes, seconds and genuine zero', () => {
  for (const [text, expected] of [
    ['5일 20시간 29분', 8429], ['5일 0시간 19분', 7219], ['139시간 44분', 8384],
    ['2일 3시간 4분 59초', 3064], ['1일', 1440], ['2시간', 120], ['19분', 19],
    ['0시간 0분', 0], ['0분', 0], ['59초', 0], ['1,200시간 3분', 72003],
  ]) assert.equal(api.broadcastMinutesFromText('최고 시청자 100 방송시간 ⏱ ' + text + ' 별풍선 후원 팬랭킹 TOP 500'), expected);
});
test('unsupported or missing duration throws instead of returning a false zero', () => {
  for (const text of ['', '방송시간 확인 중', '방송시간 - 별풍선 120', '방송시간 5주', '방송시간 3일 2일']) {
    assert.throws(() => api.broadcastMinutesFromText(text), /duration/);
  }
});
test('month and daily fetches reject malformed metrics and accept explicit zero', async () => {
  let duration = '5일 20시간 29분';
  const live = sourceApi(async (url) => ({ ok: true, url, text: async () => '<main>별풍선 합계 100 최고 시청자 90 누적 시청자 800 방송시간 ' + duration + '</main>' }));
  assert.equal((await live.fetchPoonggoMonth({ memberId: 'a', monthKey: '2026-11' })).broadcastMinutes, 8429);
  assert.equal((await live.fetchPoonggoDay({ memberId: 'a', dateKey: '2026-11-01' })).broadcastMinutes, 8429);
  duration = '집계 중';
  await assert.rejects(live.fetchPoonggoMonth({ memberId: 'a', monthKey: '2026-11' }), /duration/);
  duration = '0분';
  assert.equal((await live.fetchPoonggoMonth({ memberId: 'a', monthKey: '2026-11' })).broadcastMinutes, 0);
});
function loadHandler({ failId, allFail = false, record } = {}) {
  const info = { year: 2026, month: 11, monthKey: '2026-11', monthLabel: '2026년 11월', kind: 'current' };
  const savedDay = { day: 1, dateKey: '2026-11-01', donations: 37, peakViewers: 99, broadcastMinutes: 180, sources: { poonggo: { donations: 37 } } };
  let stored = record || { cachedAt: Date.now(), payload: {
    monthKey: info.monthKey, monthLabel: info.monthLabel,
    monthlyAtByMember: { a: Date.now(), b: Date.now() }, verifiedAtByMember: { a: 123 },
    verificationVersionByMember: { a: 'v2' },
    members: ['a', 'b'].map((id) => ({ id, nickname: id, monthlyDonations: 100, monthlyPeakViewers: 99, monthlyCumulativeViewers: 1000, monthlyBroadcastMinutes: 0, days: [savedDay] })),
  } };
  const calls = { month: 0, day: 0, writes: [] };
  const ctx = vm.createContext({
    ...api,
    ALL_PRISON_MEMBERS: ['a', 'b'].map(id => ({ nickname: id, image: '', station: 'https://www.sooplive.com/station/' + id })),
    isActivePrisonMember: () => true, applyPrisonBroadcastDataOverrides: p => p,
    getReplayMonthStorageTtl: () => 86400, getReplayMonthWindow: () => [info], resolveReplayMonth: () => info,
    fetchPoonggoMonth: async ({ memberId }) => { calls.month++; if (allFail || memberId === failId) throw new Error('duration missing'); return { donations: 200, peakViewers: 150, cumulativeViewers: 2000, broadcastMinutes: memberId === 'a' ? 8429 : 7219 }; },
    fetchPoonggoDay: async () => { calls.day++; throw new Error('unexpected daily fetch'); },
    readBroadcastDataCache: async () => ({ record: stored, storage: 'kv' }),
    writeBroadcastDataCache: async (cache, key, next, ttl) => { calls.writes.push({ key, next, ttl }); stored = next; return 'kv'; },
  });
  vm.runInContext(strip(read('pages/api/prison-broadcast-data.js')) + '\n globalThis.handler=handler;', ctx);
  return { calls, savedDay, run: async () => {
    const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(payload) { this.payload = payload; } };
    await ctx.handler({ query: { month: info.monthKey } }, res);
    return res.payload;
  } };
}
test('migration refreshes monthly summaries once on the same cache key and preserves daily records', async () => {
  const app = loadHandler();
  const payload = await app.run();
  assert.equal(app.calls.month, 2);
  assert.equal(app.calls.day, 0);
  assert.equal(app.calls.writes.length, 1);
  assert.equal(app.calls.writes[0].key, 'prison:broadcast-data:2026-11:v5');
  assert.equal(app.calls.writes[0].next.payload.members[0].days[0], app.savedDay);
  assert.equal(app.calls.writes[0].next.payload.verifiedAtByMember.a, 123);
  assert.equal(payload.rankings.broadcastMinutes[0].broadcastMinutes, 8429);
  assert(payload.rankings.broadcastMinutes.every(m => m.monthlyReady));
  await app.run();
  assert.equal(app.calls.month, 2, 'fresh migrated snapshot must not refetch');
});
test('a failed member retains existing values but cannot be falsely scored as a confirmed zero', async () => {
  const app = loadHandler({ failId: 'b' });
  const payload = await app.run();
  const failed = payload.rankings.broadcastMinutes.find(m => m.id === 'b');
  assert.equal(failed.donations, 100);
  assert.equal(failed.monthlyReady, false);
  assert.equal(app.calls.writes[0].next.payload.members.find(m => m.id === 'b').days[0], app.savedDay);
  await app.run();
  assert.equal(app.calls.month, 2, 'partial failure must not create an immediate retry storm');
});
test('an all-source outage preserves the old snapshot values and excludes unvalidated duration', async () => {
  const app = loadHandler({ allFail: true });
  const payload = await app.run();
  assert(payload.members.every(m => m.monthlyDonations === 100));
  assert(payload.rankings.broadcastMinutes.every(m => !m.monthlyReady));
  assert.equal(app.calls.day, 0);
});
