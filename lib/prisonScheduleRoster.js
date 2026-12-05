// Schedule-only exclusions must not change live, posts, YouTube, or broadcast statistics.
export const EXCLUDED_SCHEDULE_MEMBERS = new Set(['구월이']);

export function filterScheduleRoster(payload = {}) {
  payload = payload || {};
  const included = value => !EXCLUDED_SCHEDULE_MEMBERS.has(typeof value === 'string' ? value : value?.member);
  return { ...payload, schedules: (payload.schedules || []).filter(included), items: (payload.items || []).filter(included), members: (payload.members || []).filter(included), sourceStatus: (payload.sourceStatus || []).filter(included) };
}
