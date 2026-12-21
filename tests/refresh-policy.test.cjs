const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function load(file, names, env = {}) {
  const source = fs.readFileSync(file, 'utf8').replace(/^export /gm, '');
  return vm.runInNewContext(source + '\n({' + names + '})', env);
}

test('visibility resumes at the original deadline and cleans up', async () => {
  let now = 0, timer, change, calls = 0;
  const document = {
    hidden: false,
    addEventListener(_, fn) { change = fn; },
    removeEventListener() { change = undefined; },
  };
  const window = {
    setTimeout(fn, ms) { timer = { fn, ms }; return 1; },
    clearTimeout() { timer = undefined; },
  };
  const { startVisibleInterval } = load('lib/visibleInterval.js', 'startVisibleInterval', {
    document, window, Date: { now: () => now },
  });
  const stop = startVisibleInterval(() => calls++, 100);
  document.hidden = true; change();
  assert.equal(timer, undefined);
  now = 5; document.hidden = false; change();
  assert.equal(timer.ms, 95);
  assert.equal(calls, 0);
  now = 200; change();
  assert.equal(timer.ms, 0);
  await timer.fn();
  assert.equal(calls, 1);
  assert.equal(timer.ms, 100);
  stop();
  assert.equal(timer, undefined);
  assert.equal(change, undefined);
});

test('concurrent requests share collection and failures do not block retries', async () => {
  const { collectYoutubeOnce, recentUploads, YOUTUBE_RETENTION_SECONDS } =
    load('lib/youtubeCachePolicy.js', 'collectYoutubeOnce, recentUploads, YOUTUBE_RETENTION_SECONDS');
  assert.equal(YOUTUBE_RETENTION_SECONDS, 172800);
  let calls = 0;
  const collect = () => { calls++; throw Error('offline'); };
  const a = collectYoutubeOnce('a', collect);
  assert.equal(a, collectYoutubeOnce('a', collect));
  await assert.rejects(a, /offline/);
  assert.equal(calls, 1);
  assert.equal(await collectYoutubeOnce('a', () => 42), 42);
  const videos = [29, 31].map(days => ({ publishedAt: new Date(Date.now() - days * 86400000).toISOString() }));
  assert.equal(recentUploads({ videos }).videos.length, 1);
  assert.equal(videos.length, 2);
});
