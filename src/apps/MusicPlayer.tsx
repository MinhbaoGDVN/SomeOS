import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Icon } from '../components/Icon';
import { musicPlayer, TRACKS, trackLength } from '../audio/music';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function MusicPlayer() {
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const idxRef = useRef(idx);
  const selectRef = useRef<(i: number, autoplay: boolean) => void>(() => {});

  const track = TRACKS[idx];
  const total = trackLength(track);

  // Select track: if playing, start the new track.
  const select = (i: number, autoplay: boolean) => {
    idxRef.current = i;
    setIdx(i);
    setPos(0);
    if (autoplay) {
      musicPlayer.play(TRACKS[i], 0);
      setPlaying(true);
    } else {
      musicPlayer.stop();
      setPlaying(false);
    }
  };
  selectRef.current = select;

  useEffect(() => {
    musicPlayer.onEnded = () => {
      const next = (idxRef.current + 1) % TRACKS.length;
      selectRef.current(next, true);
    };
    return () => {
      musicPlayer.onEnded = undefined;
      musicPlayer.pause();
    };
  }, []);

  // Update the progress bar during playback.
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setPos(musicPlayer.position()), 250);
    return () => window.clearInterval(t);
  }, [playing]);

  const toggle = () => {
    if (musicPlayer.isPlaying) {
      musicPlayer.pause();
      setPos(musicPlayer.position());
      setPlaying(false);
    } else {
      musicPlayer.play(track, pos >= total ? 0 : pos);
      setPlaying(true);
    }
  };

  const seek = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const t = Math.max(0, Math.min(total, ((e.clientX - rect.left) / rect.width) * total));
    setPos(t);
    if (musicPlayer.isPlaying) musicPlayer.play(track, t);
    else musicPlayer.setOffset(t);
  };

  const step = (d: number) => select((idx + d + TRACKS.length) % TRACKS.length, playing);

  return (
    <div className="mu">
      <div className="mu-cover" style={{ background: track.color }}>
        <Icon name="music" size={56} />
        <div className="mu-cover-title">{track.title}</div>
        <div className="mu-cover-artist">{track.artist}</div>
      </div>

      <div className="mu-side">
        <div className="mu-list">
          {TRACKS.map((t, i) => (
            <button key={t.id} className={`mu-item${i === idx ? ' on' : ''}`} onClick={() => select(i, playing)}>
              <span className="mu-dot" style={{ background: t.color }} />
              <span>{t.title}</span>
              <span className="mu-len">{fmt(trackLength(t))}</span>
            </button>
          ))}
        </div>

        <div className="mu-progress" onClick={seek}>
          <div className="mu-bar" style={{ width: `${total ? (pos / total) * 100 : 0}%` }} />
        </div>
        <div className="mu-times">
          <span>{fmt(pos)}</span>
          <span>{fmt(total)}</span>
        </div>

        <div className="mu-controls">
          <button className="btn ghost" onClick={() => step(-1)} aria-label="Previous track">
            <Icon name="prev" size={18} />
          </button>
          <button className="mu-play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
            <Icon name={playing ? 'pause' : 'play'} size={22} />
          </button>
          <button className="btn ghost" onClick={() => step(1)} aria-label="Next track">
            <Icon name="next" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
