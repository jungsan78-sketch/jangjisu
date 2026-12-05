const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
function load(fetchImpl = async () => { throw new Error('unexpected network'); }) {
  const ctx = vm.createContext({ URL, URLSearchParams, AbortSignal, atob, fetch: fetchImpl });
  vm.runInContext(read('lib/hiruroongScheduleSource.js').replace(/export /g, '') + '\nglobalThis.api = { parseHiruroongScheduleRows, buildFreshHiruroongScheduleResponse };', ctx);
  return ctx.api;
}
const row = (id, date, title, extra = {}) => ({ id, date, end_date: date, title, type: '일반', time: null, ...extra });
const fixtures = [
  row(46, '2026-11-21', '[마크]린코님 내코가석자', { end_date: '2026-12-02' }),
  row(57, '2026-12-03', '[수용소] 춘빵님 단체 신점', { time: '15:00' }),
  row(63, '2026-12-03', '[마크] 수용소 빙고서버', { time: '19:00' }),
  row(68, '2026-12-04', '휴방'),
  row(51, '2026-12-05', '낮 소통', { end_date: '2026-12-06' }),
  row(62, '2026-12-13', '[마크]퍼드님 포켓몬서버', { end_date: '2026-12-22' }),
];

test('public calendar periods expand inclusively and are clipped to the selected month', () => {
  const items = load().parseHiruroongScheduleRows(fixtures, 2026, 12);
  assert.equal(items.length, 31);
  assert.equal(items[0].title, '[마크]린코님 내코가석자');
  assert.equal(items[1].title, '[마크]린코님 내코가석자');
  assert.equal(items[4].title, '낮 소통');
  assert.equal(items[5].title, '낮 소통');
  assert(items.slice(12, 22).every(item => item.title === '[마크]퍼드님 포켓몬서버'));
  assert.equal(items[22].empty, true);
  assert(items.every(item => item.year === 2026 && item.month === 12));
});

test('same-day rows, second parts, collaborations, and free-form time notes keep their boundaries', () => {
  const items = load().parseHiruroongScheduleRows([
    ...fixtures,
    row(70, '2026-12-10', '촌캉스 (w/후룽카카)', { time: '13:00', title2: '종겜', time2: '20:00', description: '시간 변동 가능' }),
    row(71, '2026-12-23', '크리스마스 파티', { time: '이쯤 언젠가 하루', end_date: '2026-12-24' }),
  ], 2026, 12);
  assert.equal(items[2].title, '15:00 [수용소] 춘빵님 단체 신점\n19:00 [마크] 수용소 빙고서버');
  assert.equal(items[9].title, '13:00 촌캉스 (w/후룽카카)\n20:00 종겜 (시간 변동 가능)');
  assert.equal(items[22].title, '이쯤 언젠가 하루 크리스마스 파티');
  const helper = vm.createContext({});
  vm.runInContext(read('lib/prisonScheduleCalendar.js').replace(/export /g, '') + '\nglobalThis.split = splitScheduleTitle;', helper);
  assert.equal(helper.split(items[2].title).length, 2);
  assert.equal(helper.split(items[9].title).length, 2);
  assert(helper.split(items[9].title)[0].title.includes('(w/후룽카카)'));
});

test('holiday type or literal holiday title remains visible without inventing a broadcast', () => {
  const items = load().parseHiruroongScheduleRows([row(1, '2026-12-01', '치과', { type: '휴방' }), row(2, '2026-12-02', '휴방')], 2026, 12);
  assert.equal(items[0].title, '휴방 · 치과');
  assert.equal(items[1].title, '휴방');
});

test('valid empty months clear old text, while invalid or truncated data is rejected', () => {
  const api = load();
  assert(api.parseHiruroongScheduleRows([], 2026, 12).every(item => item.empty));
  assert.throws(() => api.parseHiruroongScheduleRows({}, 2026, 12));
  assert.throws(() => api.parseHiruroongScheduleRows([row(1, '2026-02-30', 'invalid')], 2026, 12));
  assert.throws(() => api.parseHiruroongScheduleRows(Array(500).fill(fixtures[0]), 2026, 12));
  assert.throws(() => api.parseHiruroongScheduleRows([], 2026, 13));
  assert.equal(api.parseHiruroongScheduleRows([row(1, '2026-12-31', '연말', { end_date: '2027-01-03' })], 2026, 12)[30].title, '연말');
});

function network({ rows = fixtures, config, status = 200 } = {}) {
  const calls = [];
  const dummy = 'sb_publishable_test_only_not_a_real_key';
  const body = config ?? `const SUPABASE_URL = 'https://iculrzustawujleecdtp.supabase.co'; const SUPABASE_ANON = '${dummy}';`;
  const fetch = async (url, options) => {
    calls.push({ url, options });
    const first = calls.length === 1;
    return { ok: first || status === 200, status, headers: { get: () => null }, text: async () => first ? body : JSON.stringify(rows) };
  };
  return { calls, fetch, dummy };
}

test('one refresh makes two bounded reads and requests only selected-month overlaps and required fields', async () => {
  const mock = network();
  const payload = await load(mock.fetch).buildFreshHiruroongScheduleResponse({ year: 2026, month: 12 });
  assert.equal(mock.calls.length, 2);
  const url = new URL(mock.calls[1].url);
  assert.equal(url.origin, 'https://iculrzustawujleecdtp.supabase.co');
  assert.equal(url.pathname, '/rest/v1/schedule');
  assert.equal(url.searchParams.get('date'), 'lte.2026-12-31');
  assert.equal(url.searchParams.get('or'), '(end_date.gte.2026-12-01,date.gte.2026-12-01)');
  assert.equal(url.searchParams.get('limit'), '500');
  assert(!url.searchParams.get('select').includes('*'));
  for (const call of mock.calls) {
    assert.equal(call.options.redirect, 'manual');
    assert.equal(call.options.cache, 'no-store');
    assert(call.options.signal);
    assert(!call.url.includes(mock.dummy));
  }
  assert.equal(payload.ok, true);
  assert.equal(payload.member, '히루룽');
  assert.equal(payload.sourceUrl, 'https://bobobo-1yh.pages.dev/p/hiruroong/schedule/?pc=1');
  assert(!JSON.stringify(payload).includes(mock.dummy));
});

test('unexpected origins, non-public credentials, upstream failures, and invalid JSON fail safely', async () => {
  for (const config of ["const SUPABASE_URL='https://evil.example'; const SUPABASE_ANON='sb_publishable_test';", "const SUPABASE_URL='https://iculrzustawujleecdtp.supabase.co'; const SUPABASE_ANON='not-public';"]) {
    const mock = network({ config });
    await assert.rejects(load(mock.fetch).buildFreshHiruroongScheduleResponse({ year: 2026, month: 12 }));
    assert.equal(mock.calls.length, 1);
  }
  await assert.rejects(load(network({ status: 503 }).fetch).buildFreshHiruroongScheduleResponse({ year: 2026, month: 12 }), /503/);
  await assert.rejects(load(async () => { throw new Error('timeout'); }).buildFreshHiruroongScheduleResponse({ year: 2026, month: 12 }), error => error.code === 'HIRU_CONFIG_FETCH');
  await assert.rejects(load(network({ rows: { message: 'error' } }).fetch).buildFreshHiruroongScheduleResponse({ year: 2026, month: 12 }));
  let calls = 0;
  await assert.rejects(load(async (_url, options) => {
    calls++;
    assert.equal(options.redirect, 'manual');
    return { ok: false, status: 302 };
  }).buildFreshHiruroongScheduleResponse({ year: 2026, month: 12 }), error => error.code === 'HIRU_CONFIG_HTTP_302');
  assert.equal(calls, 1, 'redirect destinations must never be followed');
});
