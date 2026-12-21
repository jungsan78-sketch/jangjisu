import { useMemo } from 'react';
import { buildPenaltyRankings, PENALTY_METRICS, PENALTY_MAX_SCORE } from '../../../lib/prisonPenaltyScore';

const numberFormat = new Intl.NumberFormat('ko-KR');
const scoreFormat = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const metals = ['금', '은', '동'];
const modes = [
  ['peakViewers', '최고 시청자', '#c4b5fd'],
  ['cumulativeViewers', '누적 시청자', '#72ebc0'],
  ['broadcastMinutes', '방송시간', '#ffda83'],
  ['donations', '별풍선', '#69e8fa'],
  ['penalty', '벌칙점수', '#ffa3b5'],
];

function RankBadge({ rank, metal }) {
  return (
    <span data-badge="" aria-label={rank ? `${rank}위${metal ? ', ' + metal : ''}` : '집계 중'}>
      {metal && (
        <svg aria-hidden="true" viewBox="0 0 80 72" fill="currentColor">
          {[1, -1].map(side => (
            <g key={side} transform={side === 1 ? undefined : 'translate(80 0) scale(-1 1)'}>
              <path d="M35 66Q-3 51 16 15Q0 52 35 65Z" />
              {[[16,17,35],[11,26,8],[10,36,-13],[13,46,-30],[19,55,-48],[28,62,-65]].map(([x,y,a]) => (
                <path key={y} transform={`translate(${x} ${y}) rotate(${a})`} d="M0 0Q-7 -4 -4 -12Q1 -9 0 0M1 0Q1 -7 7 -9Q7 -2 1 0" />
              ))}
            </g>
          ))}
        </svg>
      )}
      <span aria-hidden="true">{rank ?? '—'}</span>
    </span>
  );
}

function formatBroadcastTime(minutes) {
  const totalMinutes = Number(minutes || 0);
  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  if (!hours) return `${remainingMinutes}분`;
  if (!remainingMinutes) return `${hours}시간`;
  return `${hours}시간 ${remainingMinutes}분`;
}

export default function BroadcastDataRanking({ previous, rankings, mode, onModeChange, selectedMemberId, onSelectMember }) {
  const penaltyItems = useMemo(() => buildPenaltyRankings(rankings?.peakViewers || []), [rankings]);
  const penaltyMode = mode === 'penalty';
  const items = penaltyMode ? penaltyItems : rankings?.[mode] || [];
  const donationMode = mode === 'donations';
  const cumulativeMode = mode === 'cumulativeViewers';
  const broadcastTimeMode = mode === 'broadcastMinutes';

  const accent = modes.find(([key]) => key === mode)?.[2];
  return (
    <section style={{ '--accent': accent }} data-mode={mode}>
      <div data-toolbar="">
        <div>
          <h2>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 7 5 6m11-6h4q0 7-5 6m-5 3v6m-5 1h10" />
            </svg>
            {previous ? '지난 달' : '이번 달'} 방송 순위
          </h2>
          <p>멤버를 누르면 해당 멤버의 달력이 표시됩니다.</p>
        </div>
        <div role="group" aria-label="순위 기준">
          {modes.map(([key, label, color]) => (
            <button key={key} type="button" className="font-bold" style={{ '--accent': color }}
              aria-pressed={mode === key} onClick={() => onModeChange(key)}>
              {label}<span className="sr-only"> 순위</span>
            </button>
          ))}
        </div>
      </div>

      {penaltyMode && (
        <div className="mt-5 rounded-2xl bg-rose-300/[0.055] px-4 py-3 text-sm leading-relaxed text-rose-100/75 shadow-[inset_0_1px_0_rgba(253,164,175,0.07)]">
          <p className="font-bold">{PENALTY_METRICS.map(({ label, weight }) => `${label} ${weight}점`).join(' · ')} · 총 {PENALTY_MAX_SCORE}점 만점</p>
          <p className="mt-1 text-xs text-white/50">높을수록 좋은 성적이며, 낮을수록 벌칙 대상입니다. 같은 실적은 평균 등수로 계산하고 최종 동점은 공동 순위로 표시합니다.</p>
          <p className="mt-1 text-xs text-white/40">기존 순위와 같은 멤버 기준(장지수 포함) · 집계 중인 멤버는 계산에서 제외한 현재 점수입니다. 전원 동점이면 벌칙 대상을 정하지 않습니다.</p>
          <p className="mt-1 text-xs text-white/40">점수 표시는 소수점 둘째 자리 반올림이며, 총점과 순위는 반올림 전 값으로 계산합니다.</p>
        </div>
      )}

      <div data-ranks="">
        {items.map((member, index) => {
          const selected = member.id === selectedMemberId;
          const displayRank = penaltyMode ? member.penaltyRank : index + 1;
          const metal = displayRank ? metals[displayRank - 1] : null;
          const value = donationMode
            ? member.donations
            : cumulativeMode
              ? member.cumulativeViewers
              : broadcastTimeMode
                ? member.broadcastMinutes
                : member.peakViewers;
          return (
            <button
              type="button"
              key={member.id}
              aria-pressed={selected}
              onClick={() => onSelectMember(member.id)}
              data-metal={metal}
              data-risk={penaltyMode && member.penaltyIsLowest || undefined}
              className="sou-data-rank"
            >
              <RankBadge rank={displayRank} metal={metal} />
              <span data-avatar=""><img src={member.image} alt="" /></span>
              <span data-result="">
                <span>{member.nickname}</span>
                <strong>
                  {penaltyMode
                    ? member.penaltyReady ? `${scoreFormat.format(member.penaltyScore)}점` : '집계 중'
                    : !member.monthlyReady
                    ? '집계 중'
                    : broadcastTimeMode
                      ? formatBroadcastTime(value)
                      : `${numberFormat.format(value)}${donationMode ? '개' : '명'}`}
                </strong>
              </span>
              {penaltyMode && member.penaltyReady && (
                  <span className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-sm font-medium leading-relaxed text-slate-300">
                    {member.penaltyBreakdown.map((part) => (
                      <span key={part.key} className="min-w-0 break-keep">{part.label} <span className="font-bold text-rose-100/80">{scoreFormat.format(part.score)}</span></span>
                    ))}
                  </span>
                )}
                {penaltyMode && member.penaltyIsLowest && (
                  <span className="mt-2 inline-flex rounded-md bg-rose-300/10 px-2 py-0.5 text-[11px] font-bold text-rose-200">{member.penaltyLowestTied ? '공동 벌칙위기' : '벌칙위기'}</span>
                )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
