import { getCloudflareContext } from '@opennextjs/cloudflare';
import { buildShortsHallOfFame, isMainYoutubeUsable, isPrisonYoutubeUsable } from '../../lib/youtube-data';
import { isActivePrisonMember } from '../../lib/activePrisonMembers';

const MAIN_YOUTUBE_KEY = 'youtube:main:v1';
const PRISON_YOUTUBE_KEY = 'youtube:prison:v4';
const SHORTS_HALL_KEY = 'youtube:shorts-hall:v4';
const RUNTIME_MARKER = 'test2-shorts-hall-api-20260826-5';

async function getCacheBinding() {
  try {
    const context = await getCloudflareContext({ async: true });
    if (context?.env?.JANGJISU_CACHE) return context.env.JANGJISU_CACHE;
  } catch {}
  try {
    return getCloudflareContext()?.env?.JANGJISU_CACHE || null;
  } catch {
    return null;
  }
}

function isKvNamespace(cache) {
  return cache && typeof cache.get === 'function' && typeof cache.put === 'function';
}

async function readCachedPayload(cache, key = SHORTS_HALL_KEY) {
  if (!isKvNamespace(cache)) return null;
  try {
    const value = await cache.get(key, 'json');
    return value && typeof value === 'object' ? value : null;
  } catch {}
  try {
    const raw = await cache.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function emptyPayload(debugPayload) {
  return {
    ok: false,
    windowDays: 30,
    refreshLabel: '6시간마다 갱신',
    slots: { memberTop1: null, jangjisu: null, memberTop2: null },
    ...(debugPayload ? { debug: debugPayload } : {}),
  };
}

export default async function handler(req, res) {
  const debug = String(req.query?.debug || '') === '1';
  const refresh = String(req.query?.refresh || '') === '1';
  res.setHeader('Cache-Control', debug || refresh ? 'no-store' : 'public, s-maxage=21600, stale-while-revalidate=21600');

  const cache = await getCacheBinding();
  const cacheAvailable = isKvNamespace(cache);
  const cached = await readCachedPayload(cache);
  const slots = Object.values(cached?.slots || {}).filter(Boolean);
  const usable = slots.length > 0 && slots.every(video =>
    isActivePrisonMember(video) && Date.parse(video.publishedAt) >= Date.now() - 30 * 86400000
  );
  if (usable && !refresh) {
    return res.status(200).json({ ...cached, cached: true, cacheSource: 'cloudflare-kv' });
  }

  // The hall is a derived view. Only the source endpoints and cron collect videos.
  const [main, prison] = await Promise.all([
    readCachedPayload(cache, MAIN_YOUTUBE_KEY),
    readCachedPayload(cache, PRISON_YOUTUBE_KEY),
  ]);
  res.setHeader('Cache-Control', 'no-store');
  if (isMainYoutubeUsable(main) && isPrisonYoutubeUsable(prison)) {
    const rebuilt = buildShortsHallOfFame(main, prison);
    if (rebuilt.ok) return res.status(200).json({ ...rebuilt, cached: true, cacheSource: 'kv-sources' });
  }
  if (usable) return res.status(200).json({ ...cached, cached: true });
  return res.status(200).json(emptyPayload(debug ? { mode: 'cache-only' } : undefined));
}
