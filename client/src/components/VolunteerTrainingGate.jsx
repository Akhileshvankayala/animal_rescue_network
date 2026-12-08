import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, HeartPulse, Pause, Play, RotateCcw, ShieldAlert } from 'lucide-react';
import { MagneticButton } from './MotionPrimitives.jsx';

const TRAINING_SEGMENTS = [
  {
    at: 0,
    title: '1. Scene Safety & Approach',
    tip: 'Keep traffic away, speak softly, and approach slowly so the injured animal does not panic or bolt.',
  },
  {
    at: 5,
    title: '2. Control Bleeding Safely',
    tip: 'Use a clean cloth or sterile gauze with gentle, steady pressure. Never tie a tight tourniquet.',
  },
  {
    at: 10,
    title: '3. Stabilize & Keep Warm',
    tip: 'Avoid twisting the spine. Place a towel or jacket underneath and wait for Organization transport.',
  },
];

export default function VolunteerTrainingGate({
  user,
  onCompleteTraining,
  onLogout,
  isRewatch = false,
  onCloseRewatch,
}) {
  const canvasRef = useRef(null);
  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const duration = 15; // 15-second concise emergency training video

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 0.1 >= duration) {
          setPlaying(false);
          return duration;
        }
        return Number((prev + 0.1).toFixed(1));
      });
    }, 100);
    return () => clearInterval(timer);
  }, [playing]);

  // Draw crisp animated training video frames onto the canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#111315';
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    const segment =
      [...TRAINING_SEGMENTS].reverse().find((s) => elapsed >= s.at) || TRAINING_SEGMENTS[0];

    // Animated pulse circle
    const pulse = 36 + Math.sin(elapsed * 4) * 6;
    ctx.beginPath();
    ctx.arc(w / 2, 108, pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(w / 2, 108, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();

    // Cross icon inside circle
    ctx.fillStyle = '#111315';
    ctx.fillRect(w / 2 - 3, 96, 6, 24);
    ctx.fillRect(w / 2 - 12, 105, 24, 6);

    // Step title & instructions
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 18px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(segment.title, w / 2, 174);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '14px Inter, sans-serif';
    const words = segment.tip.split(' ');
    let line = '';
    let y = 204;
    for (const word of words) {
      const test = line + word + ' ';
      if (ctx.measureText(test).width > w - 70) {
        ctx.fillText(line.trim(), w / 2, y);
        line = word + ' ';
        y += 22;
      } else {
        line = test;
      }
    }
    ctx.fillText(line.trim(), w / 2, y);

    // Timecode
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `00:${String(Math.floor(elapsed)).padStart(2, '0')} / 00:${duration}`,
      w - 18,
      26
    );
  }, [elapsed]);

  const progressPct = Math.min(100, Math.round((elapsed / duration) * 100));
  const finished = elapsed >= duration;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cream)', padding: '32px 20px' }}>
      <div style={{ maxWidth: '820px', margin: '0 auto' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '20px',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <span className="neo-pill" style={{ background: 'var(--amber)' }}>
            <ShieldAlert size={14} />{' '}
            {isRewatch ? 'Volunteer First-Aid Refresher' : 'New Volunteer Onboarding Required'}
          </span>
          {isRewatch ? (
            <button type="button" onClick={onCloseRewatch} className="neo-btn">
              Back to Volunteer Panel
            </button>
          ) : (
            <button type="button" onClick={onLogout} className="neo-btn">
              Sign Out
            </button>
          )}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="neo-card"
          style={{ padding: '28px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <HeartPulse size={24} color="#ff5c35" />
            <h1 className="font-display" style={{ fontSize: '1.75rem' }}>
              Welcome, {user.name}! Watch Emergency First-Aid Training
            </h1>
          </div>
          <p style={{ color: 'var(--ink-muted)', marginBottom: '20px' }}>
            Before your Volunteer Panel unlocks to report accidents and accept rescue alerts,
            complete this short first-aid training video.
          </p>

          <div
            style={{
              border: '2px solid var(--ink)',
              borderRadius: '14px',
              overflow: 'hidden',
              background: '#111315',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <canvas
              ref={canvasRef}
              width={740}
              height={265}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />

            {/* Video Controls Bar */}
            <div
              style={{
                background: '#1c2024',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                color: '#fff',
              }}
            >
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="neo-btn"
                style={{ padding: '6px 12px', fontSize: '0.8rem' }}
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setElapsed(0);
                  setPlaying(true);
                }}
                className="neo-btn"
                style={{ padding: '6px 10px', fontSize: '0.8rem' }}
              >
                <RotateCcw size={14} />
              </button>
              <div
                style={{
                  flex: 1,
                  height: '10px',
                  background: '#334155',
                  borderRadius: '999px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${progressPct}%`,
                    height: '100%',
                    background: '#10b981',
                    transition: 'width 0.1s linear',
                  }}
                />
              </div>
              <span style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{progressPct}%</span>
            </div>
          </div>

          <div
            style={{
              marginTop: '20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
              {isRewatch
                ? 'Refresher mode — return to the Volunteer Panel anytime.'
                : finished
                ? 'Training complete! You can now unlock the Volunteer Panel.'
                : `Watching training... (${duration - Math.floor(elapsed)}s remaining)`}
            </span>

            {isRewatch ? (
              <MagneticButton onClick={onCloseRewatch} className="neo-btn neo-btn-primary">
                <CheckCircle2 size={17} /> Return to Volunteer Panel
              </MagneticButton>
            ) : (
              <MagneticButton
                disabled={!finished}
                onClick={onCompleteTraining}
                className={`neo-btn ${finished ? 'neo-btn-primary' : ''}`}
                style={{ opacity: finished ? 1 : 0.5, cursor: finished ? 'pointer' : 'not-allowed' }}
              >
                <CheckCircle2 size={17} /> Unlock Volunteer Panel
              </MagneticButton>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
