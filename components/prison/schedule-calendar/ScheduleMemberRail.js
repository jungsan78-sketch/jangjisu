import styles from './Calendar.module.css';

function MemberButton({ entry, active, onClick }) {
  const hasItems = entry.items.length > 0;
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={styles.member}>
      {entry.image ? <img src={entry.image} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover shadow-[0_8px_18px_rgba(0,0,0,0.18)]" loading="lazy" referrerPolicy="no-referrer" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.065] text-xs font-black">{entry.member.slice(0, 1)}</span>}
      <span className="whitespace-nowrap font-black">{entry.member}</span>
      <span className={`h-2 w-2 shrink-0 rounded-full ${entry.failed ? 'bg-amber-300' : !entry.loaded ? 'bg-cyan-200/35' : hasItems ? 'bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,0.72)]' : 'bg-slate-600'}`} />
    </button>
  );
}

export default function ScheduleMemberBar({ entries, selected, onSelect }) {
  return (
    <div className={styles.members} role="group" aria-label="멤버 일정 선택">
      {entries.map((entry) => <MemberButton key={entry.key} entry={entry} active={selected === entry.key} onClick={() => onSelect(entry.key)} />)}
    </div>
  );
}
