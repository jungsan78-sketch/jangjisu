// Scheduled refresh stays at six hours. Retention only protects missed runs.
export const YOUTUBE_RETENTION_SECONDS = 48 * 60 * 60;
const pending = new Map();

// Coalesce only within this running Worker. Never retain completed results.
export function collectYoutubeOnce(key, collect) {
  if (!pending.has(key)) {
    pending.set(key, Promise.resolve().then(collect).finally(() => pending.delete(key)));
  }
  return pending.get(key);
}

export function recentUploads(payload, now = Date.now()) {
  if (!payload) return payload;
  const cutoff = now - 30 * 86400000;
  const result = { ...payload };
  for (const field of ['videos', 'shorts']) {
    if (Array.isArray(payload[field])) {
      result[field] = payload[field].filter(item => Date.parse(item.publishedAt) >= cutoff);
    }
  }
  return result;
}
