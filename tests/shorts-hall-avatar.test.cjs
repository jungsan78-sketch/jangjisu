const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { load } = require('cheerio');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'components/prison/ShortsHallOfFame.js'), 'utf8');
const memberCtx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'data/prisonMembers.js'), 'utf8').replace(/export /g, '') + '\nglobalThis.members = ALL_PRISON_MEMBERS;', memberCtx);
let compiled;
async function components(react = React) {
  if (!compiled) {
    const { transform } = require('next/dist/build/swc');
    compiled = (await transform(source + '\nexport { HallSpot, HallMemberAvatar };', {
      jsc: { parser: { syntax: 'ecmascript', jsx: true }, transform: { react: { runtime: 'automatic' } } },
      module: { type: 'commonjs' },
    })).code;
  }
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: name => {
    if (name === 'react') return react;
    if (name === '../../data/prisonMembers') return { ALL_PRISON_MEMBERS: memberCtx.members };
    if (name === './prisonShared') return { formatRelativeTime: () => '1일 전' };
    if (name === './MemberBadges') return { MemberBadges: ({ nickname }) => nickname === '장지수' ? React.createElement('span', { 'data-warden': true }, '수장') : null };
    if (name === '../../lib/visibleInterval') return { startVisibleInterval: () => () => {} };
    if (name === '../../lib/activePrisonMembers') return { filterPrisonHallPayload: value => value };
    return require(name);
  } });
  return module.exports;
}
async function render(member, extra = {}) {
  const { HallSpot } = await components();
  const video = { member, title: '테스트 쇼츠', url: 'https://www.youtube.com/shorts/example', viewsText: '1,234', publishedAt: '2026-12-01', thumbnail: '' };
  return load(renderToStaticMarkup(React.createElement(HallSpot, { medal: '🥇', award: '조회수 대상', video, ...extra })));
}

test('all three award names show the matching existing profile directly before the name', async () => {
  for (const [nickname, highlight] of [['하빵', false], ['장지수', true], ['춘빵이', false]]) {
    const $ = await render(nickname, { highlight });
    const image = $(`img[alt="${nickname} 프로필"]`);
    const member = memberCtx.members.find(item => item.nickname === nickname);
    assert.equal(image.length, 1);
    assert.equal(image.attr('src'), member.image);
    assert.equal(image.next().text(), nickname);
    assert.equal($('a').attr('href'), 'https://www.youtube.com/shorts/example');
    assert($('a').text().includes('조회수 1,234'));
    if (highlight) assert.equal($('[data-warden]').length, 1);
    else assert($('a').text().includes('🥇'));
  }
});

test('rank changes follow the new member rather than retaining an old profile', async () => {
  for (const nickname of ['하빵', '춘빵이', '구월이']) {
    const $ = await render(nickname);
    assert.equal($('img').attr('src'), memberCtx.members.find(item => item.nickname === nickname).image);
    assert.equal($('img').length, 1);
  }
});

test('avatars stay 28px on mobile and 32px on larger screens without a white outline', async () => {
  const $ = await render('춘빵이');
  const image = $('img');
  assert.equal(image.attr('width'), '32');
  assert.equal(image.attr('height'), '32');
  for (const cls of ['h-7', 'w-7', 'sm:h-8', 'sm:w-8', 'shrink-0', 'rounded-full', 'object-cover']) assert(image.hasClass(cls));
  assert(!/\bborder\b|ring-white/.test(image.attr('class')));
  assert.equal(image.attr('loading'), 'lazy');
});

test('unknown or empty slots never render a broken avatar', async () => {
  assert.equal((await render('없는멤버'))('img').length, 0);
  const $ = await render('', { video: undefined });
  assert.equal($('img').length, 0);
  assert($('a').text().includes('쇼츠 데이터 준비중'));
  const chief = await render('', { video: undefined, highlight: true });
  assert.equal(chief('img[alt="장지수 프로필"]').length, 1);
});

test('image failure hides only that image and does not block a later winning member', async () => {
  let failedImage = '';
  const api = await components({ ...React, useState: () => [failedImage, value => { failedImage = value; }] });
  const first = api.HallMemberAvatar({ nickname: '하빵' });
  assert(first.props.src.endsWith('/habbang2.jpg'));
  first.props.onError();
  assert.equal(api.HallMemberAvatar({ nickname: '하빵' }), null);
  assert(api.HallMemberAvatar({ nickname: '춘빵이' }).props.src.endsWith('/s970824.jpg'));
});

test('existing ranking requests and refresh interval remain unchanged', () => {
  assert(source.includes('6 * 60 * 60 * 1000'));
  assert(source.includes("fetch('/api/shorts-hall-of-fame?members=20261002')"));
  assert(!source.includes('api/profile') && !source.includes('api/avatar'));
});
