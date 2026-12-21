import { useState } from 'react';
import ReplayDayPopover from './ReplayDayPopover';

const numberFormat = new Intl.NumberFormat('ko-KR');
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function calendarCells(monthKey, days, replayDays) {
  const [year, month] = monthKey.split('-').map(Number);
  const count = new Date(year, month, 0).getDate();
  const leading = new Date(year, month - 1, 1).getDay();
  const dataByDay = new Map((days || []).map((item) => [Number(item.day), item]));
  const replayByDay = new Map((replayDays || []).map((item) => [Number(item.dayNumber), item.broadcasts || []]));
  return [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: count }, (_, index) => ({
      day: index + 1,
      data: dataByDay.get(index + 1) || null,
      replays: replayByDay.get(index + 1) || [],
    })),
  ];
}

function formatBroadcastTime(minutes) {
  const total = Math.max(0, Math.floor(Number(minutes || 0)));
  const hours = Math.floor(total / 60);
  const remain = total % 60;
  if (hours && remain) return `${hours}시간 ${remain}분`;
  if (hours) return `${hours}시간`;
  if (remain) return `${remain}분`;
  return '0분';
}

function replayMinutes(replays) {
  return Math.floor((replays || []).reduce((sum, replay) => sum + Number(replay.durationSeconds || 0), 0) / 60);
}

function dailyMinutes(cell) {
  return Number(cell.data?.broadcastMinutes || 0) || replayMinutes(cell.replays);
}

function monthlyHighs(cells) {
  const highs = { donations: 0, peakViewers: 0, broadcastMinutes: 0 };
  cells.filter(Boolean).forEach((cell) => {
    const values = { donations: Number(cell.data?.donations), peakViewers: Number(cell.data?.peakViewers), broadcastMinutes: dailyMinutes(cell) };
    Object.entries(values).forEach(([key, value]) => {
      if (Number.isFinite(value) && value > highs[key]) highs[key] = value;
    });
  });
  return highs;
}

const icons = {
  donations: 'M12 2l3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1Z',
  peakViewers: 'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 21v-2q0-5 8-5t8 5v2M17 5q6 3 0 6m2 4q4 1 3 6',
  broadcastMinutes: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  crown: 'M2 6l5 5 5-8 5 8 5-5-3 12H5ZM6 21h12',
};

function Metric({ label, value, suffix, displayValue, pending = false, best = false, metricKey }) {
  const highlighted = best && !pending;
  return (
    <div data-stat={metricKey} data-monthly-best={highlighted ? label : undefined}
      title={highlighted ? `${label} 월간 최고 기록` : undefined}>
      <span>
        <svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.9"
          strokeLinejoin="round" strokeLinecap="round" fill={highlighted ? 'currentColor' : 'none'}>
          <path d={icons[highlighted ? 'crown' : metricKey]} />
        </svg>
        {label}{highlighted && <span className="sr-only"> 월간 최고</span>}
      </span>
      <strong>{pending ? '확인 중' : (displayValue || `${numberFormat.format(value || 0)}${suffix}`)}</strong>
    </div>
  );
}

export default function BroadcastDataCalendar({ monthKey, member, verifying, replayPayload, replayLoading }) {
  const [preview, setPreview] = useState(null);
  if (!member) return null;
  const cells = calendarCells(monthKey, member.days, replayPayload?.items);
  const highs = monthlyHighs(cells);
  const todayKst = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const settled = !verifying && !replayLoading && member.monthlyReady !== false;
  const isBest = (key, value) => settled && highs[key] > 0 && Number(value) === highs[key];

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <a href={`https://www.sooplive.com/station/${member.id}`} target="_blank" rel="noreferrer" className="shrink-0">
            <img src={member.image} alt={`${member.nickname} 프로필`} className="h-12 w-12 rounded-full border border-cyan-200/25 object-cover shadow-[0_0_24px_rgba(34,211,238,0.12)]" />
          </a>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <h2 className="truncate text-xl font-black text-white">{member.nickname} 방송 데이터</h2>
              <span className="text-sm font-medium text-slate-300">(다시보기 제목에 마우스를 올리거나 누르면 목록이 나타납니다)</span>
            </div>
          </div>
        </div>
        <div className={`rounded-full px-3 py-2 text-xs font-black ${verifying || replayLoading ? 'bg-cyan-300/10 text-cyan-100' : 'bg-emerald-300/10 text-emerald-100'}`}>
          {verifying || replayLoading ? '데이터 확인 중' : '업데이트 완료'}
        </div>
      </div>

      <p className="mt-4 text-sm font-medium leading-relaxed text-slate-400">월간 최고는 선택한 멤버의 이 달 기록 기준이며, 공동 최고는 모두 표시합니다.</p>
      <div data-calendar="">
          {WEEKDAYS.map((weekday, index) => (
            <div key={weekday} data-week={index}>{weekday}</div>
          ))}
          {cells.map((cell, index) => {
            if (!cell) return <div key={`blank-${index}`} data-blank="" />;
            const future = `${monthKey}-${String(cell.day).padStart(2, '0')}` > todayKst;
            const previewKey = `${member.id}:${monthKey}:${cell.day}`;
            const data = cell.data;
            const replays = cell.replays || [];
            const dailyBroadcastMinutes = dailyMinutes(cell);
            const active = Boolean(data && (data.donations || data.peakViewers || dailyBroadcastMinutes)) || replays.length > 0;
            return (
              <article key={cell.day} data-day={cell.day} data-active={active} data-week={index % 7}>
                <div data-date="">
                  <b>{cell.day}일<small> {WEEKDAYS[index % 7]}요일</small></b>
                  <ReplayDayPopover replays={replays} active={preview === previewKey}
                    previewKey={previewKey} setPreview={setPreview} />
                </div>
                {active ? (
                  <div data-stats="">
                    <Metric label="별풍선" metricKey="donations" value={data?.donations} suffix="개" best={isBest('donations', data?.donations)} />
                    <Metric label="최고 시청자" metricKey="peakViewers" value={data?.peakViewers} suffix="명" pending={verifying && !data?.peakViewers} best={isBest('peakViewers', data?.peakViewers)} />
                    <Metric label="방송시간" metricKey="broadcastMinutes" displayValue={formatBroadcastTime(dailyBroadcastMinutes)} best={isBest('broadcastMinutes', dailyBroadcastMinutes)} />
                  </div>
                ) : future ? null : <div data-empty="">기록 없음</div>}
              </article>
            );
          })}
      </div>
    </section>
  );
}
