'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';

const WORDS = [
  { text: 'BrainSquared', x: '12%', y: '50%', delay: 80 },
  { text: 'will answer', x: '31%', y: '34%', delay: 260 },
  { text: 'whatever', x: '44%', y: '61%', delay: 460 },
  { text: 'is on', x: '59%', y: '38%', delay: 680 },
  { text: 'your mind', x: '71%', y: '64%', delay: 900 },
  { text: 'right now', x: '84%', y: '43%', delay: 1120 },
];

function drawLivingThought(canvas: HTMLCanvasElement, elapsed: number) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(rect.width, 1);
  const height = Math.max(rect.height, 1);
  if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
    canvas.width = width * dpr;
    canvas.height = height * dpr;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const progress = Math.min(elapsed / 1500, 1);
  const startX = width * 0.12;
  const endX = startX + (width * 0.76 * progress);
  const midY = height * 0.5;
  const waves = [
    { color: '#08aeb1', offset: 0, amplitude: 74, phase: 0 },
    { color: '#f39a79', offset: -4, amplitude: 54, phase: 1.8 },
    { color: '#e6b640', offset: 7, amplitude: 88, phase: 3.4 },
  ];

  waves.forEach((wave, index) => {
    ctx.beginPath();
    for (let x = startX; x <= endX; x += 3) {
      const local = (x - startX) / Math.max(width * 0.76, 1);
      const taper = Math.sin(Math.PI * Math.min(local, 1));
      const y = midY + wave.offset + Math.sin(local * Math.PI * 4.3 + wave.phase + elapsed * 0.0012) * wave.amplitude * taper;
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = wave.color;
    ctx.globalAlpha = 0.48 + index * 0.1;
    ctx.lineWidth = index === 0 ? 2.1 : 1.35;
    ctx.stroke();
  });

  const nodes = [0, 0.2, 0.4, 0.58, 0.76, 1];
  nodes.forEach((position, index) => {
    if (position > progress) return;
    const x = startX + width * 0.76 * position;
    const y = midY + Math.sin(position * Math.PI * 4.3 + (index % 3) * 1.3 + elapsed * 0.0012) * 42;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 34);
    glow.addColorStop(0, index % 2 ? 'rgba(243,154,121,0.28)' : 'rgba(8,174,177,0.28)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0b8f94';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, index === 0 ? 5.2 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  ctx.globalAlpha = 1;
}

export default function LivingThoughtIntro({ onComplete }: { onComplete: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const finishedRef = useRef(false);
  const [exiting, setExiting] = useState(false);

  const complete = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setExiting(true);
    window.setTimeout(onComplete, 280);
  }, [onComplete]);

  useEffect(() => {
    const timeout = window.setTimeout(complete, 2200);
    const onKeyDown = () => complete();
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [complete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const started = performance.now();
    const animate = (now: number) => {
      drawLivingThought(canvas, now - started);
      frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <div
      className={`living-thought${exiting ? ' intro-exit' : ''}`}
      onPointerDown={complete}
      aria-label="BrainSquared will answer whatever is on your mind right now. Press any key to continue."
    >
      <div className="living-ambient living-ambient-cyan" />
      <div className="living-ambient living-ambient-gold" />
      <canvas ref={canvasRef} className="living-canvas" aria-hidden="true" />
      <div className="living-brand" aria-hidden="true">
        <Image src="/brainsquared-logo.png" alt="" width={1120} height={312} priority />
      </div>
      <div className="living-sentence" aria-hidden="true">
        {WORDS.map((word) => (
          <span
            key={word.text}
            className="living-word"
            style={{ left: word.x, top: word.y, animationDelay: `${word.delay}ms` }}
          >
            {word.text}
          </span>
        ))}
      </div>
      <p className="sr-only">BrainSquared will answer whatever is on your mind right now.</p>
    </div>
  );
}
