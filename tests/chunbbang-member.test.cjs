const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
function load(file, names, globals = {}) {
  const text = fs.readFileSync(path.join(root, file), 'utf8')
    .replace(/^import[\s\S]*?from '[^']+';\r?\n/gm, '').replace(/export /g, '').replace('default async function', 'async function');
  const ctx = vm.createContext({ console, URL, AbortController, setTimeout, clearTimeout, ...globals });
  vm.runInContext(text + '\n globalThis.api = {' + names.join(',') + '};', ctx);
  return ctx.api;
}
const members = load('data/prisonMembers.js', ['ALL_PRISON_MEMBERS', 'PRISON_MEMBERS']);
const all = members.ALL_PRISON_MEMBERS;
const id = (member) => member.station.split('/').pop();
const active = load('lib/activePrisonMembers.js', ['isActivePrisonMember', 'filterPrisonMemberMap'], { ALL_PRISON_MEMBERS: all });
const sources = load('lib/prisonBroadcastDataSources.js', ['BROADCAST_TIME_VERSION', 'mapWithConcurrency', 'formatDateKey', 'reconcileBroadcastDay']);

test('Chunbbang is registered exactly once with the verified station and direct image', () => {
  const own = all.filter(m => id(m) === 's970824');
  assert.equal(own.length, 1);
  assert.equal(all.length, 12);
  assert.equal(own[0].nickname, '춘빵이');
  assert.equal(own[0].image, 'https://stimg.sooplive.com/LOGO/s9/s970824/s970824.jpg');
  assert.equal(own[0].station, 'https://www.sooplive.com/station/s970824');
  assert.equal(own[0].youtube, 'https://www.youtube.com/@chunbbang2');
  assert.equal(own[0].cafe, 'https://cafe.naver.com/chunbbang2');
  assert(!all.some(m => ['린링', '냥냥두둥', '시몽'].includes(m.nickname)));
  assert(all.find(m => m.nickname === '비비안').youtube.endsWith('@8bibian8'));
});

test('graduation notice is visible for exactly one day and never restores roster membership', () => {
  const { PRISON_DEPARTURE_NOTICE: notice, isDepartureNoticeActive } = load('data/prisonDepartureNotice.js', ['PRISON_DEPARTURE_NOTICE', 'isDepartureNoticeActive']);
  const start = Date.parse(notice.startsAt);
  assert.equal(isDepartureNoticeActive(notice, start - 1), false);
  assert.equal(isDepartureNoticeActive(notice, start), true);
  assert.equal(isDepartureNoticeActive(notice, start + 86400000 - 1), true);
  assert.equal(isDepartureNoticeActive(notice, start + 86400000), false);
  assert.equal(active.isActivePrisonMember(notice.nickname), false);
});

test('cached content ranks exclude departed members and close rank gaps', async () => {
  const ranks = load('lib/contentAwards.js', ['contentRanks', 'CONTENT_LIMIT']);
  const rows = [{ memberId: 'ximong', rank: 1, peak: 200 }, { memberId: 's970824', rank: 2, peak: 100 }];
  const payload = { limit: ranks.CONTENT_LIMIT, all: rows, membersOnly: rows, known: { a: rows[0], b: rows[1] } };
  const api = load('pages/api/prison-content-awards.js', ['read'], {
    ...active, ...ranks, readBroadcastDataCache: async () => ({ record: { payload, cachedAt: Date.now() } }),
  });
  const result = await api.read({ monthKey: '2026-12' });
  for (const list of [result.all, result.membersOnly]) {
    assert.equal(list.length, 1);
    assert.equal(list[0].memberId, 's970824');
    assert.equal(list[0].rank, 1);
  }
  assert.deepEqual(Object.keys(result.known), ['b']);
});
test('active filters and the prison group recognize the new member by name and station ID', () => {
  assert(active.isActivePrisonMember('춘빵이'));
  assert(active.isActivePrisonMember('s970824'));
  assert(active.filterPrisonMemberMap({ s970824: { id: 's970824' } }).s970824);
  const group = load('lib/dreamFreePass.js', ['getDreamFreePassGroup']);
  assert.equal(group.getDreamFreePassGroup({ userId: 's970824' }).key, 'prison');
  assert.equal(group.getDreamFreePassGroup({ nickname: '춘빵이' }).key, 'prison');
});
const offline = () => Object.fromEntries(all.map(m => [m.nickname, { nickname: m.nickname, stationId: id(m), isLive: false, liveState: 'confirmed_offline' }]));
function liveHarness(fail = false) {
  const statuses = offline();
  delete statuses['춘빵이'];
  statuses['장지수'].isLive = true;
  statuses['장지수'].liveState = 'confirmed_live';
  let record = { cachedAt: Date.now(), payload: { statuses, source: 'soop_direct' } };
  const count = { fetch: 0, writes: 0 };
  const fallback = () => Object.fromEntries(all.map(m => [m.nickname, { nickname: m.nickname, stationId: id(m), isLive: false, liveState: 'fallback' }]));
  const api = load('lib/soop/liveResponseCache.js', ['createLiveStatusCache'], {
    ...active, readSnapshotCache: async () => ({}), writeSnapshotCache: async () => 'kv',
    fetchLiveStatusPayload: async () => ({}), buildFallbackStatuses: fallback,
  });
  const get = api.createLiveStatusCache({
    fallback, readCache: async () => ({ record, storage: 'kv' }),
    writeCache: async (_cache, _key, next) => { record = next; count.writes++; return 'kv'; },
    fetchLive: async () => { count.fetch++; if (fail) throw new Error('outage'); const next = offline(); next['춘빵이'] = { ...next['춘빵이'], isLive: true, liveState: 'confirmed_live', broadNo: '777' }; return { statuses: next, source: 'soop_direct' }; },
  });
  return { get, count };
}
test('a live cache missing the new member refreshes once and then shares the current roster', async () => {
  const app = liveHarness();
  const payload = await app.get();
  assert.equal(Object.keys(payload.statuses).length, all.length);
  assert.equal(payload.statuses['춘빵이'].broadNo, '777');
  assert.equal(app.count.fetch, 1);
  await app.get();
  assert.equal(app.count.fetch, 1);
  assert.equal(app.count.writes, 1);
});
test('live outage preserves previous members and marks the new member unknown with retry protection', async () => {
  const app = liveHarness(true);
  const payload = await app.get();
  assert.equal(payload.statuses['장지수'].isLive, true);
  assert.equal(payload.statuses['춘빵이'].liveState, 'unknown_previous');
  await app.get();
  assert.equal(app.count.fetch, 1);
  assert.equal(app.count.writes, 0);
});
test('notice cache refreshes on roster change without deleting previous cache or changing its key', async () => {
  let record = { cachedAt: Date.now(), payload: { notices: [{ member: '장지수' }] } };
  const calls = { fetch: 0, writes: 0 };
  const kv = { get: async () => record, put: async (key, text, options) => { assert.equal(key, 'soop:prison-notices:aggregate:v6'); assert.equal(options.expirationTtl, 604800); record = JSON.parse(text); calls.writes++; } };
  const api = load('lib/board/noticeCache.js', ['getRecentNoticesPayload'], {
    ALL_PRISON_MEMBERS: all, isActivePrisonMember: active.isActivePrisonMember,
    getCloudflareContext: () => ({ env: { JANGJISU_CACHE: kv } }), getCachedJson: async () => null, setCachedJson: async () => {},
    fetchRecentPrisonNotices: async () => { calls.fetch++; return [{ member: '춘빵이', stationId: 's970824', title: '신입 공지' }]; },
  });
  assert.equal((await api.getRecentNoticesPayload()).notices[0].member, '춘빵이');
  assert.equal((await api.getRecentNoticesPayload()).cache, 'hit');
  assert.equal(calls.fetch, 1);
  assert.equal(calls.writes, 1);
});
test('station-post freshness records attempted membership, not presence of a post for every member', () => {
  const api = load('pages/api/soop-station-posts.js', ['stripCacheMarkers', 'isCachedPayloadFresh'], {
    ALL_PRISON_MEMBERS: all, extractStationId: url => url.split('/').pop(), ...active,
  });
  const payload = { posts: { iamquaddurup: { title: '기존 공지' } }, fetchedAt: new Date().toISOString() };
  assert.equal(api.isCachedPayloadFresh(payload), false);
  const saved = api.stripCacheMarkers(payload);
  assert(saved.collectedMemberIds.includes('s970824'));
  assert.equal(api.isCachedPayloadFresh(saved), true);
});
test('November and December include the new member for the entire month and preserve old daily records', async () => {
  for (const [month, kind] of [[11, 'previous'], [12, 'current']]) {
    const info = { year: 2026, month, monthKey: '2026-' + month, kind };
    const saved = { day: 1, dateKey: info.monthKey + '-01', donations: 88 };
    const previous = { broadcastTimeVersion: sources.BROADCAST_TIME_VERSION, members: all.filter(m => id(m) !== 's970824').map(m => ({ id: id(m), days: [saved] })), monthlyAtByMember: {}, monthlyTimeVersionByMember: {} };
    let calls = 0;
    const api = load('pages/api/prison-broadcast-data.js', ['collectPoonggoMonth', 'isFresh', 'publicPayload'], {
      ...sources, ALL_PRISON_MEMBERS: all, isActivePrisonMember: active.isActivePrisonMember,
      fetchPoonggoMonth: async ({ memberId, monthKey }) => { calls++; assert.equal(monthKey, info.monthKey); return { donations: memberId === 's970824' ? 1234 : 10, peakViewers: 200, cumulativeViewers: 5000, broadcastMinutes: 600 }; },
    });
    assert.equal(api.isFresh({ cachedAt: Date.now(), payload: previous }, info), false);
    const payload = await api.collectPoonggoMonth(info, previous);
    assert.equal(calls, all.length);
    assert.equal(payload.members.length, all.length);
    const own = payload.members.find(m => m.id === 's970824');
    assert.equal(own.days[0].day, 1);
    if (month === 11) assert.equal(own.days.length, 30);
    assert.equal(own.monthlyDonations, 1234);
    assert.equal(own.monthlyBroadcastMinutes, 600);
    assert.equal(payload.members.find(m => m.id === 'iamquaddurup').days[0], saved);
    assert(api.publicPayload(payload).members.find(m => m.id === 's970824').monthlyReady);
  }
});
test('utility search remains unrestricted', () => {
  const utility = fs.readFileSync(path.join(root, 'components/utility/StreamerAutocomplete.js'), 'utf8');
  assert(utility.includes('/api/soop-streamer-search'));
});
