import { useMemo, useState } from 'react';

const COLORS = ['#67e8f9', '#c4b5fd', '#fcd34d', '#6ee7b7', '#fda4af', '#93c5fd', '#fdba74', '#d8b4fe'];
const numberFormat = new Intl.NumberFormat('ko-KR');

function formatDuration(totalSeconds) {
  const seconds = Number(totalSeconds || 0);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (!hours) return `${minutes}분`;
  if (!minutes) return `${numberFormat.format(hours)}시간`;
  return `${numberFormat.format(hours)}시간 ${minutes}분`;
}

function makeDisplayItems(payload) {
  const items = [...(payload?.items || [])];
  // Adult/password settings overlap the categories; they are not extra airtime.
  items.sort((a, b) => b.totalSec - a.totalSec);
  if (items.length <= 8) return items;
  return [
    ...items.slice(0, 7),
    {
      category: '기타',
      totalSec: items.slice(7).reduce((sum, item) => sum + Number(item.totalSec || 0), 0),
      broadcastCount: items.slice(7).reduce((sum, item) => sum + Number(item.broadcastCount || 0), 0),
    },
  ];
}

function Distribution({ items, total, broadcastTotal }) {
  const [active, setActive] = useState(null);
  let cursor = 0;
  const rows = items.map((item, index) => {
    const start = cursor;
    const share = total ? Number(item.totalSec || 0) * 100 / total : 0;
    cursor += share;
    return { ...item, color: COLORS[index % COLORS.length], share, start, end: cursor };
  });
  const stops = rows.map(({ color, start, end, share }, index) => {
    const fill = active == null || active === index ? color : color + '66';
    const gap = rows.length > 1 ? Math.min(.28, share / 6) : 0;
    return `${fill} ${start}% ${end - gap}%, transparent ${end - gap}% ${end}%`;
  });
  function pointAtSlice(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const radius = Math.hypot(x, y) / box.width;
    const angle = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1 * 100;
    const index = rows.findIndex(row => angle < row.end);
    setActive(radius >= .35 && radius <= .5 && index >= 0 ? index : null);
  }
  return (
    <div data-layout="" onPointerLeave={() => setActive(null)}>
      <div data-ring="" style={{ background: total ? `conic-gradient(${stops.join(', ')})` : '#25374e' }}
        onPointerMove={pointAtSlice} onPointerLeave={() => setActive(null)}>
        <div>
          <span>총 방송시간</span>
          <strong>{formatDuration(broadcastTotal)}</strong>
        </div>
      </div>
      <table aria-label="카테고리별 방송시간과 횟수">
        <thead><tr><th>카테고리</th><th>방송 비중</th><th>방송시간</th><th>횟수</th></tr></thead>
        <tbody onPointerLeave={() => setActive(null)}>
          {rows.map((row, index) => (
            <tr key={row.category + index} style={{ '--color': row.color }} data-highlight={active === index}
              onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)}>
              <th scope="row"><strong>{row.category}</strong></th>
              <td>
                <div data-share="">
                  <span><i style={{ width: row.share + '%' }} /></span>
                  <strong>{row.share.toFixed(1)}%</strong>
                </div>
              </td>
              <td>{formatDuration(row.totalSec)}</td>
              <td>{row.broadcastCount > 0 ? numberFormat.format(row.broadcastCount) + '회' : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function BroadcastCategoryDistribution({ member, payload, loading }) {
  const items = useMemo(() => makeDisplayItems(payload), [payload]);
  const total = items.reduce((sum, item) => sum + Number(item.totalSec || 0), 0);
  const broadcastTotal = Number(payload?.totalSec || total);
  const settings = [
    { label: '성인 방송', totalSec: Number(payload?.adultSec || 0) },
    { label: '비밀번호 방송', totalSec: Number(payload?.passwordSec || 0) },
  ].filter((setting) => setting.totalSec > 0);

  return (
    <section>
      <header>
        <h2>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10 2a10 10 0 1 0 12 12H10ZM14 2v8h8a10 10 0 0 0-8-8Z" />
          </svg>
          카테고리 분포 <span>{member?.nickname || '선택한 멤버'}</span>
        </h2>
        {payload?.monthLabel && <span>{payload.monthLabel}</span>}
      </header>
      {!loading && payload?.cachedAt > 0 && (
        <div className={`mt-3 text-right text-sm font-semibold ${payload.stale ? 'text-amber-200' : 'text-slate-300'}`}>
          {payload.stale && '갱신 지연 · 이전 캐시를 표시하고 있습니다. '}
          마지막 갱신 <time dateTime={new Date(payload.cachedAt).toISOString()}>
            {new Date(payload.cachedAt).toLocaleString('ko-KR', {
              timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
            })} (한국시간)
          </time>
        </div>
      )}
      {loading ? (
        <p role="status">카테고리 분포를 불러오는 중입니다.</p>
      ) : !items.length ? (
        <p>{payload?.unavailable ? '카테고리 분포를 잠시 불러오지 못했습니다.' : '이 달에 집계된 카테고리 데이터가 없습니다.'}</p>
      ) : (
        <Distribution items={items} total={total} broadcastTotal={broadcastTotal} />
      )}

      {!loading && items.length > 0 && settings.length > 0 ? (
        <details>
          <summary>방송 설정 정보</summary>
          <p>카테고리 방송시간과 중복되는 정보로, 원형 차트에는 합산하지 않습니다.</p>
          <dl className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {settings.map((setting) => (
              <div key={setting.label} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.035] px-3.5 py-3">
                <dt className="text-sm font-bold text-slate-300">{setting.label}</dt>
                <dd className="text-right text-sm font-black text-white/80">
                  {formatDuration(setting.totalSec)}
                  {broadcastTotal > 0 ? <span className="ml-2 text-xs font-bold text-slate-400">전체의 {((setting.totalSec / broadcastTotal) * 100).toFixed(1)}%</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}

      {payload?.stale && !payload?.cachedAt ? <p className="mt-4 text-right text-sm font-medium text-amber-200/80">이전 캐시를 표시하고 있습니다.</p> : null}
    </section>
  );
}
