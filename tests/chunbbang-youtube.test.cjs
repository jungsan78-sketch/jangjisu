const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const strip = text => text.replace(/^import .*;\r?\n/gm, '').replace(/export /g, '');
const channelId = 'UCHGf_s_INL_8t6qEO4ne-0Q';
const channelUrl = 'https://www.youtube.com/@chunbbang2';
const memberContext = vm.createContext({});
vm.runInContext(strip(read('data/prisonMembers.js')) + '\nglobalThis.members = ALL_PRISON_MEMBERS;', memberContext);
const filterContext = vm.createContext({ ALL_PRISON_MEMBERS: memberContext.members });
vm.runInContext(strip(read('lib/activePrisonMembers.js')) + '\nglobalThis.filter = filterPrisonYoutubePayload;', filterContext);
const age = days => new Date(Date.now() - days * 86400000).toISOString();

function loadYoutube(fail = false) {
  const calls = [];
  const uploads = [
    ...Array.from({ length: 7 }, (_, n) => ({ id: `chun-short-${n}`, at: age(n + 1), duration: 'PT45S' })),
    { id: 'chun-long', at: age(10), duration: 'PT10M' },
    { id: 'chun-old', at: age(31), duration: 'PT30S' },
  ];
  const fetch = async url => {
    const parsed = new URL(url);
    const endpoint = parsed.pathname.split('/').pop();
    const params = parsed.searchParams;
    calls.push({ endpoint, params });
    assert.equal(parsed.hostname, 'www.googleapis.com');
    assert.notEqual(endpoint, 'search');
    let data;
    if (endpoint === 'channels') {
      if (params.has('forHandle')) data = { items: [{ id: 'UC-vivian-fixture' }] };
      else {
        const id = params.get('id');
        if (fail && id === channelId) return { ok: false, status: 503, json: async () => ({ error: { message: 'temporary outage' } }) };
        data = { items: [{ contentDetails: { relatedPlaylists: { uploads: `UU${id.slice(2)}` } } }] };
      }
    } else if (endpoint === 'playlistItems') {
      data = { items: params.get('playlistId') === `UU${channelId.slice(2)}` ? uploads.map(item => ({ contentDetails: { videoId: item.id, videoPublishedAt: item.at } })) : [] };
    } else if (endpoint === 'videos') {
      const ids = params.get('id').split(',');
      assert(!ids.includes('chun-old'));
      data = { items: ids.map(id => {
        const item = uploads.find(upload => upload.id === id);
        return { id, snippet: { title: id, publishedAt: item.at, thumbnails: {} }, contentDetails: { duration: item.duration }, statistics: { viewCount: '5000' } };
      }) };
    } else throw new Error('unexpected endpoint');
    return { ok: true, json: async () => data };
  };
  const context = vm.createContext({ URL, fetch, process: { env: {} }, getCloudflareContext: () => ({ env: {} }), filterPrisonYoutubePayload: filterContext.filter });
  vm.runInContext(strip(read('lib/youtube-data.js')) + '\nglobalThis.api = { PRISON_YOUTUBE_CHANNELS, resolvePrisonChannel, fetchPrisonYoutubePayload, isPrisonYoutubeUsable, buildShortsHallOfFame };', context);
  return { ...context.api, calls };
}

test('Chunbbang links and fixed channel are registered once while all existing channels remain', async () => {
  const api = loadYoutube();
  const own = api.PRISON_YOUTUBE_CHANNELS.filter(item => item.nickname === '춘빵이');
  assert.equal(api.PRISON_YOUTUBE_CHANNELS.length, 9);
  assert.equal(own.length, 1);
  assert.equal(own[0].channelId, channelId);
  assert.equal(own[0].url, channelUrl);
  assert.equal(await api.resolvePrisonChannel(own[0], 'test-only'), channelId);
  assert.equal(api.calls.length, 0);
  const member = memberContext.members.find(item => item.nickname === '춘빵이');
  assert.equal(member.youtube, channelUrl);
  assert.equal(member.cafe, 'https://cafe.naver.com/chunbbang2');
  assert(read('components/prison/RecentYoutubeSection.js').includes('/api/prison-youtube-cached?view=latest&members=20261203'));
  for (const name of ['후룽카카', '포포', '구월이', '유오늘', '하빵', '김메이', '이치유', '비비안']) assert(api.PRISON_YOUTUBE_CHANNELS.some(item => item.nickname === name));
});

test('Chunbbang 30-day shorts and videos join the shared ranking payload', async () => {
  const api = loadYoutube();
  const payload = await api.fetchPrisonYoutubePayload({ apiKey: 'test-only' });
  assert.equal(payload.sourceChannelCount, 9);
  assert.equal(payload.sourceSuccessCount, 9);
  assert.equal(payload.sourceComplete, true);
  assert.equal(payload.shorts.length, 7);
  assert.equal(payload.videos.length, 1);
  assert([...payload.shorts, ...payload.videos].every(item => item.member === '춘빵이' && item.channelUrl === channelUrl));
  assert.equal(api.calls.filter(item => item.endpoint === 'videos').length, 1);
  assert(api.isPrisonYoutubeUsable(payload));
  assert.equal(api.buildShortsHallOfFame({}, payload).slots.memberTop1.member, '춘빵이');
});

test('latest view keeps one upload per member and five in memberRecent without shrinking cached ranking data', async () => {
  const api = loadYoutube();
  const cached = await api.fetchPrisonYoutubePayload({ apiKey: 'test-only' });
  let writes = 0;
  const ctx = vm.createContext({
    getCloudflareContext: () => ({ env: { JANGJISU_CACHE: { get: async () => cached, put: async () => { writes++; } } } }),
    fetchPrisonYoutubePayload: async () => { throw new Error('fresh cache should be reused'); },
    isPrisonYoutubeUsable: api.isPrisonYoutubeUsable,
    filterPrisonYoutubePayload: filterContext.filter,
  });
  vm.runInContext(strip(read('lib/youtubeCachePolicy.js')), ctx);
  vm.runInContext(strip(read('pages/api/prison-youtube-cached.js')).replace('default async function', 'async function') + '\nglobalThis.run = handler;', ctx);
  const res = { setHeader() {}, status() { return this; }, json(value) { this.payload = value; } };
  await ctx.run({ query: { view: 'latest' } }, res);
  assert.equal(res.payload.shorts.length, 1);
  assert.equal(res.payload.memberRecent.shorts['춘빵이'].length, 5);
  assert.equal(res.payload.memberRecent.videos['춘빵이'].length, 1);
  assert.equal(cached.shorts.length, 7);
  assert.equal(writes, 0);
});

test('failed Chunbbang collection is incomplete and cannot replace the previous valid snapshot', async () => {
  const api = loadYoutube(true);
  const payload = await api.fetchPrisonYoutubePayload({ apiKey: 'test-only' });
  assert.equal(payload.sourceComplete, false);
  assert.equal(payload.sourceSuccessCount, 8);
  assert.equal(api.isPrisonYoutubeUsable(payload), false);
});
