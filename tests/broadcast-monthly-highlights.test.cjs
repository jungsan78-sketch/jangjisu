const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { load } = require('cheerio');
let promise;
function component() {
  if (!promise) promise = (async () => {
    const { transform } = require('next/dist/build/swc');
    const source = fs.readFileSync(path.join(__dirname, '../components/prison/broadcast-data/BroadcastDataCalendar.js'), 'utf8');
    const compiled = await transform(source, {
      jsc: { parser: { syntax: 'ecmascript', jsx: true }, transform: { react: { runtime: 'automatic' } } },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} };
    const ReplayStub = ({ replays }) => React.createElement('span', { 'data-replay-count': replays.length }, replays.map(r => r.title || '').join(', '));
    vm.runInNewContext(compiled.code, { module, exports: module.exports, Intl,
      require: (name) => name === './ReplayDayPopover' ? ReplayStub : require(name),
    });
    return module.exports.default;
  })();
  return promise;
}
const day = (n, donations, peakViewers, broadcastMinutes) => ({ day: n, donations, peakViewers, broadcastMinutes });
const sample = () => [day(1, 10, 100, 60), day(2, 20, 50, 120), day(3, 5, 200, 90)];
async function render(days = sample(), extra = {}) {
  const Component = await component();
  const props = { monthKey: '2026-11', member: { id: 'a', nickname: '가', image: '', monthlyReady: true, days }, verifying: false, replayLoading: false, replayPayload: { items: [] }, ...extra };
  const html = renderToStaticMarkup(React.createElement(Component, props));
  return { html, $: load(html) };
}
function bestDays($, label) {
  return $('[data-monthly-best]').filter((_i, el) => $(el).attr('data-monthly-best') === label)
    .map((_i, el) => Number($(el).closest('article').attr('data-day'))).get();
}
test('each metric independently marks the personal monthly maximum on its date', async () => {
  const { $, html } = await render();
  assert.deepEqual(bestDays($, '별풍선'), [2]);
  assert.deepEqual(bestDays($, '최고 시청자'), [3]);
  assert.deepEqual(bestDays($, '방송시간'), [2]);
  assert.equal($('[data-monthly-best]').length, 3);
  assert.equal($('article[data-day="2"] [data-monthly-best]').length, 2);
  assert(html.includes('월간 최고') && html.includes('공동 최고는 모두 표시합니다.'));
});
test('all tied positive maxima are highlighted, including three records on one day', async () => {
  const { $ } = await render([day(1, 10, 20, 30), day(2, 10, 20, 30)]);
  assert.equal($('[data-monthly-best]').length, 6);
  for (const label of ['별풍선', '최고 시청자', '방송시간']) assert.deepEqual(bestDays($, label), [1, 2]);
});
test('zero values, missing days and sub-minute replay durations never receive a best badge', async () => {
  const { $ } = await render([day(1, 0, 0, 0)], { replayPayload: { items: [{ dayNumber: 1, broadcasts: [{ durationSeconds: 59, title: '짧은 방송' }] }] } });
  assert.equal($('[data-monthly-best]').length, 0);
  assert.equal($('article').length, 30);
  assert($('article[data-day="2"]').text().includes('기록 없음'));
});
test('loading, verification and unconfirmed monthly data suppress all highlights', async () => {
  for (const extra of [{ verifying: true }, { replayLoading: true }, { member: { id: 'a', nickname: '가', monthlyReady: false, days: sample() } }]) {
    assert.equal((await render(sample(), extra)).$('[data-monthly-best]').length, 0);
  }
});
test('broadcast-time maximum uses the exact same fallback as the visible duration', async () => {
  const { $ } = await render([day(1, 0, 0, 0), day(2, 0, 0, 130), day(3, 0, 0, 0)], {
    replayPayload: { items: [
      { dayNumber: 1, broadcasts: [{ durationSeconds: 125 * 60 }] },
      { dayNumber: 2, broadcasts: [{ durationSeconds: 600 * 60 }] },
      { dayNumber: 3, broadcasts: [{ durationSeconds: 181 * 60 }] },
    ] },
  });
  assert.deepEqual(bestDays($, '방송시간'), [3]);
  assert($('article[data-day="3"] [data-monthly-best]').text().includes('3시간 1분'));
  assert($('article[data-day="2"]').text().includes('2시간 10분'));
});
test('out-of-month dates and invalid numeric values cannot distort monthly maxima', async () => {
  const { $ } = await render([...sample(), day(0, 9999, 9999, 9999), day(31, 9999, 9999, 9999), day(4, Infinity, NaN, -4)]);
  assert.deepEqual(bestDays($, '별풍선'), [2]);
  assert.deepEqual(bestDays($, '최고 시청자'), [3]);
  assert.deepEqual(bestDays($, '방송시간'), [2]);
});
test('member and month changes compute new maxima without leaking old winners', async () => {
  const first = await render();
  const second = await render([], { monthKey: '2026-12', member: { id: 'b', nickname: '나', monthlyReady: true, days: [day(31, 1, 1, 1)] } });
  assert.deepEqual(bestDays(first.$, '최고 시청자'), [3]);
  assert.deepEqual(bestDays(second.$, '최고 시청자'), [31]);
  assert.equal(second.$('article').length, 31);
});
test('input payloads and existing replay hooks remain intact', async () => {
  const input = sample(), before = JSON.stringify(input);
  const { $ } = await render(input, { replayPayload: { items: [{ dayNumber: 1, broadcasts: [{ title: '다시보기', durationSeconds: 30 }] }] } });
  assert.equal(JSON.stringify(input), before);
  assert.equal($('article[data-day="1"] [data-replay-count]').attr('data-replay-count'), '1');
  for (const label of ['별풍선', '최고 시청자', '방송시간']) assert.equal($('[data-monthly-best]').filter((_i, el) => $(el).attr('data-monthly-best') === label).length, 1);
});
test('missing member renders nothing', async () => {
  assert.equal((await render([], { member: null })).html, '');
});
