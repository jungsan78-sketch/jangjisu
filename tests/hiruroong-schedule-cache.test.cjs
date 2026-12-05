const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
function moduleApi(file, names, globals = {}) {
  const ctx = vm.createContext({ URL, URLSearchParams, AbortSignal, atob, ...globals });
  vm.runInContext(read(file).replace(/^import .*;\r?\n/gm, '').replace(/export /g, '').replace('default async function', 'async function') + '\nglobalThis.api = {' + names.join(',') + '};', ctx);
  return ctx.api;
}
const roster = moduleApi('lib/prisonScheduleRoster.js', ['EXCLUDED_SCHEDULE_MEMBERS', 'filterScheduleRoster']);
const source = moduleApi('lib/hiruroongScheduleSource.js', ['HIRUROONG_SCHEDULE_URL', 'HIRUROONG_SCHEDULE_VERSION', 'selectHiruroongSnapshot']);
const info = { year: 2026, month: 12, monthLabel: '2026년 12월' };
const item = title => ({ year: 2026, month: 12, dayNumber: 5, title, empty: !title });
const hiru = title => ({ ok: true, member: '히루룽', monthLabel: info.monthLabel, sourceUrl: source.HIRUROONG_SCHEDULE_URL, items: [item(title)] });
function app(initial, { fail = false, empty = false, allFail = false } = {}) {
  let record = initial;
  const calls = { hiru: 0, writes: 0, unexpected: 0 };
  const api = moduleApi('pages/api/prison-schedule.js', ['handler'], {
    ...roster, ...source, VIVIAN_SHEET_ID: 'fixture', PRISON_SCHEDULE_MONTH_GIDS: {}, PRISON_MANUAL_SCHEDULES: {},
    getAllowedScheduleMonth: () => info,
    readSnapshotCache: async () => ({ record, storage: 'kv' }),
    writeSnapshotCache: async (_cache, key, value, seconds) => { assert.equal(key, 'prison:schedules:2026-12:v4'); assert.equal(seconds, 8640000); record = value; calls.writes++; return 'kv'; },
    filterPrisonSchedulePayload: value => value,
    buildFreshJangjisuScheduleResponse: async () => { if (allFail) throw new Error('outage'); return { ok: true, member: '장지수', items: [item('기존 점호')] }; },
    buildFreshVivianScheduleResponse: async () => ({ ok: false, member: '비비안', items: [] }),
    buildFreshHiruroongScheduleResponse: async () => { calls.hiru++; if (fail || allFail) throw new Error('upstream timeout'); return hiru(empty ? '' : '낮 소통'); },
    resolveSheetGid: async () => '',
    fetch: async () => { calls.unexpected++; throw new Error('unexpected raw fetch'); },
  });
  return { calls, get record() { return record; }, run: async (query = {}) => {
    const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(payload) { this.payload = payload; return this; } };
    await api.handler({ query }, res);
    return { ...res.payload, status: res.code };
  } };
}

test('fresh old snapshots migrate once, preserving other members and removing Guweol from all schedule fields', async () => {
  const saved = { ok: true, member: '유오늘', items: [item('기존 일정')] };
  const retired = { ok: true, member: '구월이', items: [item('삭제할 일정')] };
  const harness = app({ cachedAt: Date.now(), payload: { schedules: [saved, retired], members: ['유오늘', '구월이'], items: [{ ...item('삭제할 일정'), member: '구월이' }], sourceStatus: [{ member: '구월이', ok: true }] } });
  const payload = await harness.run();
  assert.equal(harness.calls.hiru, 1);
  assert.equal(harness.calls.writes, 1);
  assert.equal(payload.schedules.find(schedule => schedule.member === '유오늘'), saved);
  for (const field of ['schedules', 'items', 'sourceStatus']) assert(!payload[field].some(value => value.member === '구월이'));
  assert(!payload.members.includes('구월이'));
  assert(payload.members.includes('히루룽'));
  assert.equal((await harness.run()).cache, 'hit');
  assert.equal(harness.calls.hiru, 1);
});

test('cached per-member route and twenty concurrent visitors share the hourly snapshot', async () => {
  const harness = app({ cachedAt: Date.now(), payload: { schedules: [], sourceStatus: [] } });
  const payloads = await Promise.all(Array.from({ length: 20 }, () => harness.run({ key: 'hiruroong' })));
  assert.equal(harness.calls.hiru, 1);
  assert.equal(harness.calls.writes, 1);
  for (const payload of payloads) {
    assert.equal(payload.members.length, 1);
    assert.equal(payload.members[0], '히루룽');
    assert.equal(payload.sourceUrl, source.HIRUROONG_SCHEDULE_URL);
  }
  await harness.run({ key: 'hiruroong' });
  assert.equal(harness.calls.hiru, 1);
});

test('upstream failure preserves the last Hiruroong schedule and marks it stale', async () => {
  const saved = hiru('이전 정상 일정');
  const harness = app({ cachedAt: Date.now() - 3600001, payload: { schedules: [saved], sourceStatus: [{ member: '히루룽', ok: true }] } }, { fail: true });
  const payload = await harness.run();
  assert.equal(payload.schedules.find(schedule => schedule.member === '히루룽'), saved);
  assert(payload.sourceStatus.find(status => status.member === '히루룽').stale);
  await harness.run();
  assert.equal(harness.calls.hiru, 1);
});

test('a failed initial attempt does not trigger another upstream call for every visitor', async () => {
  const harness = app(null, { fail: true });
  const first = await harness.run();
  assert.equal(first.sourceStatus.find(status => status.member === '히루룽').ok, false);
  assert.equal((await harness.run()).cache, 'hit');
  assert.equal(harness.calls.hiru, 1);
});

test('valid empty upstream clears only Hiruroong text instead of retaining a deleted schedule', async () => {
  const harness = app({ cachedAt: Date.now() - 3600001, payload: { schedules: [hiru('삭제된 일정')], sourceStatus: [] } }, { empty: true });
  const payload = await harness.run();
  assert.equal(payload.schedules.find(schedule => schedule.member === '히루룽').items[0].title, '');
  assert(!payload.items.some(value => value.member === '히루룽'));
  assert(payload.items.some(value => value.member === '장지수'));
});

test('all-source outage and fresh cache hits still suppress old Guweol schedule data', async () => {
  for (const age of [0, 3600001]) {
    const harness = app({ cachedAt: Date.now() - age, payload: { schedules: [{ member: '구월이', items: [item('과거 일정')] }, hiru('이전 정상 일정')], members: ['구월이', '히루룽'], sourceStatus: [{ member: '히루룽', ok: true }, { member: '구월이', ok: true }] } }, { allFail: true });
    const payload = await harness.run();
    assert(!payload.schedules.some(schedule => schedule.member === '구월이'));
    assert(!payload.members.includes('구월이'));
    assert.equal(harness.calls.writes, 0);
  }
});

test('Guweol is removed only from schedules, not member, live, or YouTube registration', async () => {
  const config = moduleApi('data/prisonScheduleSources.js', ['PRISON_SCHEDULE_SOURCES']).PRISON_SCHEDULE_SOURCES;
  assert(!config.some(value => value.member === '구월이'));
  assert(config.some(value => value.member === '히루룽'));
  const members = moduleApi('data/prisonMembers.js', ['ALL_PRISON_MEMBERS']).ALL_PRISON_MEMBERS;
  assert(members.some(value => value.nickname === '구월이'));
  assert(read('lib/youtube-data.js').includes("nickname: '구월이'"));
  const harness = app(null);
  assert.equal((await harness.run({ key: 'guweol' })).status, 404);
  assert.equal(harness.calls.hiru, 0);
  const preview = read('components/prison/CalendarPreview.js');
  assert(preview.includes('!EXCLUDED_SCHEDULE_MEMBERS.has(member.nickname)'));
  assert(preview.includes("selectedSource.key === 'hiruroong' ? '원본 일정' : '시트보기'"));
});
