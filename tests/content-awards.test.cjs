const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync('lib/contentAwards.js','utf8').replace(/export /g,'');
const { candidatesFor, confirmedStream, contentRanks } = new Function(source +
  ';return {candidatesFor,confirmedStream,contentRanks}')();

test('stream IDs dedupe parts and reject unmatched or live sessions', () => {
  const rows = [2,1].map(part => ({ userId:'a', titleNo:part,
    ucc:{ thumb:'https://videoimg.sooplive.com/php/SnapshotLoad.php?rowKey=20261208_D5D69DC8_299168509_' + part + '_r' } }));
  const matches = candidatesFor({id:'a',days:[]},rows);
  assert.equal(matches.length,1);
  assert.equal(matches[0].part,1);
  const html = 'streamNo:"299168509",streamerId:"a",startedAt:new Date(1796726462000),isLive:false,peakViewers:"57545"';
  assert.equal(confirmedStream(html,matches[0],'2026-12').peak,57545);
  assert.equal(confirmedStream(html,matches[0],'2026-11').inMonth,false);
  assert.equal(confirmedStream(html.replace('false','true'),matches[0],'2026-12'),null);
  assert.equal(confirmedStream(html.replace('299168509','9'),matches[0],'2026-12'),null);
});
test('ten distinct scores including joint winners, separate warden exclusion', () => {
  const hits = [90,80,80,70,60,50,40,30,20,10,10,9,9,8].map((peak,i)=>({peak,memberId:i?'a':'iamquaddurup'}));
  assert.deepEqual(contentRanks(hits).map(v=>v.rank),[1,2,2,3,4,5,6,7,8,9,9,10,10]);
  assert.deepEqual(contentRanks(hits,true).map(v=>v.peak),[80,80,70,60,50,40,30,20,10,10,9,9,8]);
  assert.equal(contentRanks(hits,true)[0].joint,true);
});
