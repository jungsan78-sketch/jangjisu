const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const strip = (source) => source.replace(/^import .*;\r?\n/gm, '').replace(/export /g, '');
const memberCtx = vm.createContext({});
vm.runInContext(strip(read('data/prisonMembers.js')) + '\n globalThis.members = ALL_PRISON_MEMBERS;', memberCtx);
const filterCtx = vm.createContext({ ALL_PRISON_MEMBERS: memberCtx.members });
vm.runInContext(strip(read('lib/activePrisonMembers.js')) + '\n globalThis.filter = filterPrisonYoutubePayload;', filterCtx);
const channelId = 'UCsIptGGqd1tMIOhUV1n7_TA';
const channelUrl = 'https://www.youtube.com/@%EC%9C%A0%EC%98%A4%EB%8A%98-p9q';
const age = (days) => new Date(Date.now() - days * 86400000).toISOString();

function loadYoutube(fetchImpl = async () => { throw new Error('unexpected fetch'); }) {
  const ctx = vm.createContext({
    URL, fetch: fetchImpl, process: { env: {} }, filterPrisonYoutubePayload: filterCtx.filter,
    getCloudflareContext: () => ({ env: {} }),
  });
  vm.runInContext(strip(read('lib/youtube-data.js')) + '\n globalThis.api = { PRISON_YOUTUBE_CHANNELS, resolvePrisonChannel, fetchPrisonYoutubePayload, isPrisonYoutubeUsable, buildShortsHallOfFame };', ctx);
  return ctx.api;
}

function mockYoutube({ fail = false } = {}) {
  const calls = [];
  const uploads = Array.from({ length: 8 }, (_, index) => ({ id: `short-${index}`, at: age(index + 1), duration: 'PT45S' }));
  uploads.push({ id: 'long', at: age(10), duration: 'PT8M' }, { id: 'old', at: age(31), duration: 'PT30S' });
  const fetch = async (url) => {
    const parsed = new URL(url);
    assert.equal(parsed.hostname, 'www.googleapis.com');
    const endpoint = parsed.pathname.split('/').pop();
    calls.push({ endpoint, params: parsed.searchParams });
    assert.notEqual(endpoint, 'search', 'fixed IDs must not use channel search');
    let data;
    if (endpoint === 'channels') {
      if (parsed.searchParams.has('forHandle')) return { ok: true, json: async () => ({ items: [{ id: 'UC-vivian-fixture' }] }) };
      const id = parsed.searchParams.get('id');
      if (fail && id === channelId) return { ok: false, status: 503, json: async () => ({ error: { message: 'temporary failure' } }) };
      data = { items: [{ contentDetails: { relatedPlaylists: { uploads: `UU${id.slice(2)}` } } }] };
    } else if (endpoint === 'playlistItems') {
      const own = parsed.searchParams.get('playlistId') === `UU${channelId.slice(2)}`;
      data = { items: own ? uploads.map((item) => ({ contentDetails: { videoId: item.id, videoPublishedAt: item.at } })) : [] };
    } else if (endpoint === 'videos') {
      const ids = parsed.searchParams.get('id').split(',');
      assert(!ids.includes('old'), 'older uploads must not request video details');
      data = { items: ids.map((id) => {
        const upload = uploads.find((item) => item.id === id);
        return { id, snippet: { title: id, publishedAt: upload.at, thumbnails: {} }, contentDetails: { duration: upload.duration }, statistics: { viewCount: '1234' } };
      }) };
    } else throw new Error('unexpected endpoint');
    return { ok: true, json: async () => data };
  };
  return { fetch, calls };
}

function loadCachedHandler({ cached, live, api }) {
  const calls = { fetches: 0, writes: [] };
  const cache = { get: async () => cached, put: async (...args) => calls.writes.push(args) };
  const ctx = vm.createContext({
    getCloudflareContext: () => ({ env: { JANGJISU_CACHE: cache } }),
    fetchPrisonYoutubePayload: async () => { calls.fetches += 1; return live; },
    isPrisonYoutubeUsable: api.isPrisonYoutubeUsable, filterPrisonYoutubePayload: filterCtx.filter,
  });
  vm.runInContext(strip(read('lib/youtubeCachePolicy.js')), ctx);
  vm.runInContext(strip(read('pages/api/prison-youtube-cached.js')).replace('default async function', 'async function') + '\n globalThis.run = handler;', ctx);
  const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(payload) { this.payload = payload; return this; } };
  return { calls, run: async (query = {}) => { await ctx.run({ query }, res); return res.payload; } };
}

test('Youoneul has one verified fixed channel and the same link in member metadata', () => {
  const channels = loadYoutube().PRISON_YOUTUBE_CHANNELS;
  assert(channels.length >= 7);
  assert.equal(new Set(channels.map((item) => item.channelId || item.url)).size, channels.length);
  const channel = channels.filter((item) => item.nickname === '유오늘');
  assert.equal(channel.length, 1);
  assert.equal(channel[0].channelId, channelId);
  assert.equal(channel[0].url, channelUrl);
  assert.equal(memberCtx.members.find((item) => item.nickname === '유오늘').youtube, channelUrl);
  assert(channels.every((item) => !['린링', '냥냥두둥'].includes(item.nickname)));
});

test('fixed ID resolution requires no extra API lookup', async () => {
  const api = loadYoutube();
  const channel = api.PRISON_YOUTUBE_CHANNELS.find((item) => item.nickname === '유오늘');
  assert.equal(await api.resolvePrisonChannel(channel, 'test-only-key'), channelId);
});

test('30-day collection includes Youoneul shorts and longform with only three additional calls', async () => {
  const mock = mockYoutube();
  const api = loadYoutube(mock.fetch);
  const payload = await api.fetchPrisonYoutubePayload({ apiKey: 'test-only-key', debug: true });
  assert.equal(payload.sourceComplete, true);
  assert.equal(payload.sourceChannelCount, api.PRISON_YOUTUBE_CHANNELS.length);
  assert.equal(payload.sourceSuccessCount, api.PRISON_YOUTUBE_CHANNELS.length);
  assert.equal(payload.shorts.length, 8);
  assert.equal(payload.videos.length, 1);
  assert.equal(payload.uploadWindowDays, 30);
  assert([...payload.shorts, ...payload.videos].every((item) => item.member === '유오늘' && item.channelUrl === channelUrl));
  assert(payload.shorts.every((item) => item.url.startsWith('https://www.youtube.com/shorts/')));
  assert(payload.videos[0].url.includes('watch?v='));
  assert(mock.calls.filter(({ endpoint }) => endpoint === 'channels').length >= api.PRISON_YOUTUBE_CHANNELS.length);
  assert.equal(mock.calls.filter(({ endpoint }) => endpoint === 'playlistItems').length, api.PRISON_YOUTUBE_CHANNELS.length);
  assert.equal(mock.calls.filter(({ endpoint }) => endpoint === 'videos').length, 1);
  assert(api.isPrisonYoutubeUsable(payload));
});

test('latest view retains full ranking data in KV and serves one latest plus at most five per member', async () => {
  const api = loadYoutube(mockYoutube().fetch);
  const payload = await api.fetchPrisonYoutubePayload({ apiKey: 'test-only-key' });
  const cachedSize = payload.shorts.length;
  const app = loadCachedHandler({ cached: payload, api });
  const latest = await app.run({ view: 'latest' });
  assert.equal(latest.shorts.length, 1);
  assert.equal(latest.shorts[0].id, 'short-0');
  assert.equal(latest.memberRecent.shorts['유오늘'].length, 5);
  assert.equal(latest.memberRecent.videos['유오늘'].length, 1);
  assert.equal(latest.recentPerMemberLimit, 5);
  assert.equal(latest.cacheSource, 'cloudflare-kv');
  assert.equal(payload.shorts.length, cachedSize);
  assert.equal((await app.run()).shorts.length, 8);
  assert.equal(app.calls.fetches, 0);
  assert.equal(app.calls.writes.length, 0);
});

test('Youoneul is eligible for the existing monthly shorts ranking', async () => {
  const api = loadYoutube(mockYoutube().fetch);
  const payload = await api.fetchPrisonYoutubePayload({ apiKey: 'test-only-key' });
  const hall = api.buildShortsHallOfFame({}, payload);
  assert.equal(hall.slots.memberTop1.member, '유오늘');
  assert.equal(hall.windowDays, 30);
});

test('upstream channel failure cannot overwrite a previous valid KV snapshot', async () => {
  const goodApi = loadYoutube(mockYoutube().fetch);
  const cached = await goodApi.fetchPrisonYoutubePayload({ apiKey: 'test-only-key' });
  const api = loadYoutube(mockYoutube({ fail: true }).fetch);
  const failed = await api.fetchPrisonYoutubePayload({ apiKey: 'test-only-key', debug: true });
  assert.equal(failed.sourceComplete, false);
  assert.equal(failed.sourceSuccessCount, api.PRISON_YOUTUBE_CHANNELS.length - 1);
  assert.equal(api.isPrisonYoutubeUsable(failed), false);
  const app = loadCachedHandler({ cached, live: failed, api });
  const result = await app.run({ debug: '1' });
  assert.equal(result.cacheSource, 'cloudflare-kv-after-live-empty');
  assert.equal(result.shorts.length, 8);
  assert.equal(app.calls.writes.length, 0);
});
