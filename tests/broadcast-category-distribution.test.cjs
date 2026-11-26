const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { load } = require('cheerio');
let componentPromise;
function loadComponent() {
  if (!componentPromise) componentPromise = (async () => {
    const { transform } = require('next/dist/build/swc');
    const source = fs.readFileSync(path.join(__dirname, '../components/prison/broadcast-data/BroadcastCategoryDistribution.js'), 'utf8');
    const compiled = await transform(source, {
      jsc: { parser: { syntax: 'ecmascript', jsx: true }, transform: { react: { runtime: 'automatic' } } },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} };
    vm.runInNewContext(compiled.code, { module, exports: module.exports, require, Intl });
    return module.exports.default;
  })();
  return componentPromise;
}
const fixture = () => ({
  monthLabel: '2026년 11월', totalSec: 503073, adultSec: 49904, passwordSec: 7966,
  items: [
    { category: '여행', totalSec: 390683, broadcastCount: 20 },
    { category: '마인크래프트', totalSec: 58036, broadcastCount: 2 },
    { category: '도깨비의세계', totalSec: 28491, broadcastCount: 3 },
    { category: '리그 오브 레전드', totalSec: 15495, broadcastCount: 1 },
    { category: 'FC 온라인', totalSec: 10368, broadcastCount: 2 },
  ],
});
async function render(payload, loading = false) {
  const Component = await loadComponent();
  const html = renderToStaticMarkup(React.createElement(Component, { member: { nickname: '장지수' }, payload, loading }));
  return { html, $: load(html) };
}
function categoryValues($) {
  return $('strong').filter((_i, el) => $(el).text().endsWith('%')).map((_i, el) => $(el).text()).get();
}
function gradient($) {
  return $('[style*="conic-gradient"]').attr('style');
}

test('real category shares use only category airtime and agree with the source', async () => {
  const { html, $ } = await render(fixture());
  assert.deepEqual(categoryValues($), ['77.7%', '11.5%', '5.7%', '3.1%', '2.1%']);
  assert(html.includes('139시간 44분'));
  assert(!categoryValues($).includes('69.6%'));
  assert.equal($('strong').filter((_i, el) => $(el).text() === '성인 방송').length, 0);
  assert.equal($('strong').filter((_i, el) => $(el).text() === '비밀번호 방송').length, 0);
});

test('adding overlapping settings cannot change chart segments or category percentages', async () => {
  const withSettings = await render(fixture());
  const withoutSettings = await render({ ...fixture(), adultSec: 0, passwordSec: 0 });
  assert.equal(gradient(withSettings.$), gradient(withoutSettings.$));
  assert.deepEqual(categoryValues(withSettings.$), categoryValues(withoutSettings.$));
});

test('overlapping settings remain visible separately against the actual broadcast total', async () => {
  const { html, $ } = await render(fixture());
  assert.deepEqual($('dl dt').map((_i, el) => $(el).text()).get(), ['성인 방송', '비밀번호 방송']);
  assert($('dl dd').first().text().includes('13시간 51분'));
  assert($('dl dd').first().text().includes('전체의 9.9%'));
  assert($('dl dd').last().text().includes('2시간 12분'));
  assert($('dl dd').last().text().includes('전체의 1.6%'));
  assert(html.includes('카테고리 방송시간과 중복되는 정보로, 원형 차트에는 합산하지 않습니다.'));
});

test('top-seven-plus-other aggregation preserves all category airtime without settings', async () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ category: `카테고리${i + 1}`, totalSec: 100 - i, broadcastCount: 1 }));
  const totalSec = items.reduce((sum, item) => sum + item.totalSec, 0);
  const { $ } = await render({ items, totalSec, adultSec: totalSec, passwordSec: totalSec });
  const shares = categoryValues($);
  assert.equal(shares.length, 8);
  assert.equal(shares[0], ((100 / totalSec) * 100).toFixed(1) + '%');
  assert.equal(shares[7], (((92 + 91 + 93) / totalSec) * 100).toFixed(1) + '%');
  assert.equal($('strong').filter((_i, el) => $(el).text() === '기타').length, 1);
  assert.equal($('dl dt').length, 2);
});

test('missing optional totals and settings fall back safely without NaN or Infinity', async () => {
  const { html, $ } = await render({ items: [{ category: '게임', totalSec: 3600 }], adultSec: 1800 });
  assert.deepEqual(categoryValues($), ['100.0%']);
  assert(html.includes('전체의 50.0%'));
  assert(!/NaN|Infinity/.test(html));
  const noSettings = await render({ items: [{ category: '게임', totalSec: 3600 }] });
  assert.equal(noSettings.$('dl').length, 0);
});

test('loading and empty/error states do not render a misleading settings-only chart', async () => {
  const loading = await render(fixture(), true);
  assert.equal(loading.$('[style*="conic-gradient"]').length, 0);
  assert.equal(loading.$('dl').length, 0);
  const empty = await render({ items: [], adultSec: 999, passwordSec: 999, unavailable: true });
  assert(empty.html.includes('카테고리 분포를 잠시 불러오지 못했습니다.'));
  assert.equal(empty.$('[style*="conic-gradient"]').length, 0);
  assert.equal(empty.$('dl').length, 0);
  const absent = await render(undefined);
  assert(absent.html.includes('이 달에 집계된 카테고리 데이터가 없습니다.'));
  assert(!/NaN|Infinity/.test(absent.html));
});

test('rendering does not modify the cached source payload and preserves stale notice', async () => {
  const payload = { ...fixture(), stale: true };
  const before = JSON.stringify(payload);
  const { html } = await render(payload);
  assert.equal(JSON.stringify(payload), before);
  assert(html.includes('이전 캐시를 표시하고 있습니다.'));
});
