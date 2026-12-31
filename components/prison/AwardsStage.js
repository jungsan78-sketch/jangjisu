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
  return <div className={s.tower} aria-hidden="true">
    <img src="/awards-gold.webp" width="1774" height="887" alt="" />
  </div>;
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
