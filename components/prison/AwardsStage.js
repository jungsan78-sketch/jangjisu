import s from './AwardsStage.module.css';

function Laurel({right}) {
  return <svg aria-hidden="true" className={s.laurel} viewBox="0 0 48 100" style={{transform:right?'scaleX(-1)':'none'}}>
    <path d="M43 97 Q-12 58 24 10" fill="none" stroke="currentColor" strokeWidth="2"/>
    {Array.from({length:8},(_,i) => {
      const t = i/8;
      const x = 43 - 110*t + 91*t*t;
      const y = 97 - 78*t - 9*t*t;
      return <path key={i} fill="currentColor" transform={`translate(${x} ${y}) rotate(${-54+i*13})`}
        d="M0 0Q-14 -3 -12 -19Q-1 -13 0 0M1 -4Q0 -14 10 -21Q13 -10 1 -4"/>;
    })}
  </svg>;
}

export function Heading({title}) {
  const wreath = title.length <= 12 && title !== '수용소 월말 어워즈';
  return <h1 className={s.heading}>{wreath && <Laurel/>}<span>{title}</span>{wreath && <Laurel right/>}</h1>;
}

export function Tower() {
  return <svg className={s.tower} viewBox="0 0 380 205" aria-hidden="true">
    <defs>
      <linearGradient id="brass"><stop stopColor="#935117"/><stop offset=".45" stopColor="#fff4bb"/><stop offset=".68" stopColor="#e7a349"/><stop offset="1" stopColor="#85501b"/></linearGradient>
      <radialGradient id="lamp"><stop stopColor="#fff"/><stop offset=".45" stopColor="#fff3b5"/><stop offset="1" stopColor="#ef8f20"/></radialGradient>
    </defs>
    <g stroke="url(#brass)" fill="#251509" strokeLinejoin="round" strokeWidth="3">
      <path d="M190 8L110 45L190 30L270 45Z"/>
      <path d="M128 47L190 34L252 47V96H128Z" fill="url(#lamp)"/>
      <path d="M190 34V79M149 43V87M169 39V82M211 39V82M231 43V87" stroke="#542907" strokeWidth="5"/>
      <path d="M106 92L190 69L274 92V111L190 90L106 111Z" fill="none"/>
      <path d="M106 111L190 90L274 111V119L190 100L106 119Z"/>
      <path d="M147 114L123 195M233 114L257 195M190 101V195M147 114L190 185L233 114M131 175L190 111L249 175" strokeWidth="6" fill="none"/>
    </g>
    {[false,true].map(right=><g key={String(right)} transform={right?'translate(380 0) scale(-1 1)':undefined}>
      {Array.from({length:10},(_,i)=><path key={i} transform={`rotate(${-i*7} 153 68) translate(34 68)`} fill="url(#brass)" d="M0 0Q-18 -5 -15 -24Q-1 -18 0 0 M0 0Q4 -18 21 -21Q17 -5 0 0"/>)}
    </g>)}
  </svg>;
}

export default function AwardsStage() {
  return <div className={s.stage} aria-hidden="true">
    <div className={s.beams}/>
    <svg className={s.arc} viewBox="0 0 1600 300" preserveAspectRatio="none">
      <defs>
        <linearGradient id="ribbon"><stop stopColor="#af6323"/><stop offset=".14" stopColor="#fff2b4"/><stop offset=".32" stopColor="#c77719"/><stop offset=".5" stopColor="#ffcf6d"/><stop offset=".68" stopColor="#c77719"/><stop offset=".86" stopColor="#fff2b4"/><stop offset="1" stopColor="#af6323"/></linearGradient>
      </defs>
      <path d="M-40 40 Q800 460 1640 40 Q800 488 -40 40" fill="url(#ribbon)"/>
      <path d="M-40 40 Q800 460 1640 40 M-40 7 Q800 526 1640 7" stroke="url(#ribbon)" strokeWidth="2" fill="none"/>
      <path d="M-40 137 Q800 425 1640 137" stroke="#eb9b3d" strokeWidth="1" fill="none"/>
    </svg>
    {[0,1].map(layer=><svg key={layer} className={s.dust} viewBox="0 0 1500 850" preserveAspectRatio="none">
      {Array.from({length:175},(_,i)=>{
        const k=i+layer*175+1;
        const x=(k*977)%1500;
        const y=(k*k*79%1000)/1000;
        const bottom=i%4===0;
        return <circle key={k} cx={x} cy={bottom?840-(x-750)**2*.00024-y*60:y*y*225}
          r={.5+(k%7)*.21} fill={i%3?'#ffcd76':'#fff7cd'} opacity={.2+(k%11)*.06}/>;
      })}
    </svg>)}
    {[[7,12],[25,6],[71,5],[91,11],[11,85],[89,85]].map(([x,y])=>
      <i key={x} style={{left:x+'%',top:y+'%',animationDelay:-x/10+'s'}}/>)}
  </div>;
}
