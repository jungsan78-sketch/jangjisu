import { useEffect, useRef, useState } from 'react';
import s from './AwardsPlayer.module.css';

const DEFAULT_VOLUME = 25;

export default function AwardsPlayer() {
  const audio = useRef(null);
  const panel = useRef(null);
  const gain = useRef(null);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  function play() {
    const track = audio.current;
    setFailed(false);
    if (track.error) track.load();
    gain.current?.context.resume().catch(() => {});
    track.play().catch(error => {
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') setFailed(true);
    });
  }

  useEffect(() => {
    const track = audio.current;
    const level = DEFAULT_VOLUME / 100;
    track.volume = level;
    // Some mobile browsers ignore media element volume.
    if (Math.abs(track.volume - level) > 0.01) {
      if (!gain.current) {
        const context = new AudioContext();
        gain.current = context.createGain();
        gain.current.gain.value = level;
        context.createMediaElementSource(track).connect(gain.current).connect(context.destination);
      }
    } else play();
    function unlock(event) {
      if (!panel.current.contains(event.target) && track.paused && !track.error) play();
    }
    document.addEventListener('click', unlock, { once: true, capture: true });
    return () => {
      document.removeEventListener('click', unlock, true);
      track.pause();
      const context = gain.current?.context;
      if (context) queueMicrotask(() => { if (!track.isConnected) context.close(); });
    };
  }, []);

  function adjust(value, mute) {
    setVolume(value);
    setMuted(mute);
    const level = mute ? 0 : value / 100;
    if (gain.current) gain.current.gain.value = level;
    else audio.current.volume = level;
  }

  const silent = muted || !volume;
  const action = failed ? '다시 시도' : playing ? '일시중지' : '재생';
  return <div className={s.player} ref={panel} role="group" aria-label="배경 음악">
    <audio ref={audio} loop src="/awards-sane.mp3" onPlaying={() => setPlaying(true)}
      onPause={() => setPlaying(false)} onError={() => { setPlaying(false); setFailed(true); }} />
    <button aria-label={action} title={action} onClick={() => playing ? audio.current.pause() : play()}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3v18l15-9z'}/></svg>
    </button>
    <div className={s.info}>
      <strong><i data-active={playing && !silent} aria-hidden="true"><b/><b/><b/><b/></i>
        {failed ? '음원 로드 실패 · 다시 시도' : '장지수용소 월말결산 BGM - SANE'}</strong>
      <div className={s.row}>
        <button aria-label={silent ? '음소거 해제' : '음소거'} onClick={() => adjust(volume || DEFAULT_VOLUME, !silent)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h4l6-5v16l-6-5H2z"/>
            <path fill="none" stroke="currentColor" strokeWidth="2" d={silent ? 'M15 9l6 6m0-6-6 6' : 'M15 8q4 4 0 8M18 5q7 7 0 14'}/></svg>
        </button>
        <input type="range" aria-label="배경 음악 볼륨" min="0" max="100" value={silent ? 0 : volume}
          onChange={e => adjust(Number(e.target.value), false)} />
        <span>{silent ? 0 : volume}%</span>
      </div>
    </div>
  </div>;
}
