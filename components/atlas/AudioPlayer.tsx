/**
 * Atlas AudioPlayer (web)
 * Listen-to-article audiobook player using an HTML <audio> element.
 * Free narration via edge-tts (Microsoft neural voices): Ava (female) / Andrew (male).
 * Includes a female/male voice toggle. Web port of the mobile AudioPlayer.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { IoPlay, IoPause, IoPlayBack, IoPlayForward } from 'react-icons/io5';

const SPEEDS = [1.0, 1.25, 1.5, 2.0, 0.75];
type Voice = 'female' | 'male';

interface AudioPlayerProps {
  femaleUrl?: string | null;
  maleUrl?: string | null;
  durationSeconds?: number | null;
}

function fmt(s: number): string {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function AudioPlayer({ femaleUrl, maleUrl, durationSeconds }: AudioPlayerProps) {
  const copy = useReleaseCopy();
  const ref = useRef<HTMLAudioElement>(null);
  const resume = useRef<{ t: number; play: boolean } | null>(null);
  const [voice, setVoice] = useState<Voice>(femaleUrl ? 'female' : 'male');
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(durationSeconds || 0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState(false);
  const activeVoice = voice === 'female' && femaleUrl ? 'female' : voice === 'male' && maleUrl ? 'male' : femaleUrl ? 'female' : 'male';
  const src = activeVoice === 'female' ? femaleUrl : maleUrl;
  useEffect(() => {
    setCur(0); setDur(activeVoice === 'female' ? durationSeconds || 0 : 0); setPlaying(false); setLoading(false); setError(false);
    const audio = ref.current;
    return () => { audio?.pause(); };
  }, [src]);
  if (!src) return <p className="hint">{copy('Audio is not available for this article yet.')}</p>;

  const hasBoth = !!femaleUrl && !!maleUrl;

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (!a.paused) {
      a.pause();
    } else {
      setLoading(true); setError(false);
      a.play().then(() => setLoading(false)).catch(() => { setLoading(false); setError(true); });
    }
  };
  const switchVoice = (v: Voice) => {
    if (v === activeVoice) return;
    const a = ref.current;
    resume.current = { t: a?.currentTime || 0, play: !!a && !a.paused && !a.ended };
    setVoice(v);
  };
  const onMeta = () => {
    const a = ref.current;
    if (!a) return;
    const total = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : activeVoice === 'female' ? durationSeconds || 0 : 0;
    setDur(total); a.playbackRate = SPEEDS[speedIdx];
    if (resume.current) {
      try { a.currentTime = Math.min(resume.current.t, Math.max(0, total - 0.1)); } catch {}
      a.playbackRate = SPEEDS[speedIdx];
      if (resume.current.play) a.play().catch(() => setError(true));
      resume.current = null;
    }
  };
  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const a = ref.current;
    if (a && dur > 0) { a.currentTime = Math.max(0, Math.min(dur, Number(e.target.value))); setCur(a.currentTime); }
  };
  const cycleSpeed = () => {
    const ni = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(ni);
    if (ref.current) ref.current.playbackRate = SPEEDS[ni];
  };
  const skip = (d: number) => {
    const a = ref.current;
    if (a) a.currentTime = Math.max(0, Math.min(dur || a.duration || 0, a.currentTime + d));
  };

  return (
    <div className="listen">
      <h2>{copy('Listen to this article')}</h2>
      <div className="play">
        <button type="button" className="go" onClick={toggle} aria-label={copy(playing ? 'Pause' : 'Play')}>{loading ? '…' : playing ? <IoPause size={24} /> : <IoPlay size={24} />}</button>
        <div className="line">
          <input type="range" aria-label={copy('Audio position')} aria-valuetext={`${fmt(cur)} / ${fmt(dur)}`} min={0} max={Math.max(0, dur)} step={0.1} value={Math.max(0, Math.min(cur, dur))} disabled={!dur} onChange={seek} />
          <div className="times"><span>{fmt(cur)}</span><span>{fmt(dur)}</span></div>
        </div>
      </div>
      <div className="more">
        <button type="button" onClick={() => skip(-15)} aria-label={copy('Back 15 seconds')}><IoPlayBack size={18} aria-hidden />15s</button>
        <button type="button" onClick={cycleSpeed} aria-label={copy('Playback speed')}>{SPEEDS[speedIdx]}×</button>
        <button type="button" onClick={() => skip(15)} aria-label={copy('Forward 15 seconds')}>15s<IoPlayForward size={18} aria-hidden /></button>
      </div>
      {hasBoth && <div className="chips"><button type="button" className={`chip ${activeVoice === 'female' ? 'on' : ''}`} aria-pressed={activeVoice === 'female'} onClick={() => switchVoice('female')}>{copy('Female')}</button><button type="button" className={`chip ${activeVoice === 'male' ? 'on' : ''}`} aria-pressed={activeVoice === 'male'} onClick={() => switchVoice('male')}>{copy('Male')}</button></div>}
      {error && <p role="alert">{copy('Audio could not play. Tap Play to try again.')}</p>}
      <audio
        ref={ref}
        key={src}
        src={src}
        preload="metadata"
        onLoadedMetadata={onMeta}
        onDurationChange={() => { const value = ref.current?.duration; if (value && Number.isFinite(value)) setDur(value); }}
        onWaiting={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onError={() => { setLoading(false); setPlaying(false); setError(true); }}
        onTimeUpdate={() => setCur(ref.current?.currentTime || 0)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setCur(0); }}
      />
      <style jsx global>{`
.listen{margin-top:20px;padding:16px 18px;border-radius:20px;background:var(--panel);color:var(--text)}
.ask .listen h2{margin:0 0 10px}
.listen .play{display:flex;align-items:center;gap:14px}.listen .go{flex:none;display:grid;place-items:center;width:54px;height:54px;border:0;border-radius:50%;background:var(--accent);color:#fff;font-size:20px;cursor:pointer}
.listen .line{flex:1;min-width:0}.listen input{width:100%;min-height:44px;margin:0;accent-color:var(--link);cursor:pointer}.listen .times{display:flex;justify-content:space-between;font-size:15px;color:var(--muted)}
.listen .more{display:flex;justify-content:center;gap:10px;margin-top:8px}.listen .more button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:64px;min-height:44px;border:0;background:none;color:var(--link);font:inherit;font-size:16px;font-weight:600;cursor:pointer}
.ask .listen .chip:not(.on){background:var(--bg)}.listen .chips{justify-content:center;margin-top:8px}.listen p{font-size:16px;line-height:1.4;margin:12px 0 0}
      `}</style>
    </div>
  );
}
