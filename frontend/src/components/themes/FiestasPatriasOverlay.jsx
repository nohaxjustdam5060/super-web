import React, { useEffect, useRef } from 'react';

const PATRIA_COLORS = ['#DC2626', '#FFFFFF', '#9E1B26', '#FDE047'];
const AMBIENT_COLORS = ['#DC2626', '#FFFFFF', '#B91C1C'];
const MAX_BURST_PARTICLES = 160;

/**
 * Lightweight 60 FPS GPU-friendly Fiestas Patrias overlay:
 * - Gentle continuous ambient patriotic ribbons drifting down slowly
 * - On-demand patriotic confetti bursts triggered via 'fiestas:confetti'
 * - Single <canvas> with pointer-events: none
 */
export default function FiestasPatriasOverlay() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let animationFrameId = null;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const ambientCount = width < 768 ? 14 : 26;
    const ambientRibbons = Array.from({ length: ambientCount }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      w: Math.random() * 5 + 5,
      h: Math.random() * 3 + 2.5,
      speedY: Math.random() * 0.65 + 0.45,
      drift: Math.random() * 0.35 - 0.175,
      swayPhase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.035,
      color: AMBIENT_COLORS[idx % AMBIENT_COLORS.length],
      opacity: Math.random() * 0.3 + 0.35
    }));

    const burstParticles = [];

    const spawnBurst = (x, y, count = 28, upwardBias = 1.5) => {
      if (document.hidden) return;
      for (let i = 0; i < count; i += 1) {
        if (burstParticles.length >= MAX_BURST_PARTICLES) {
          burstParticles.shift();
        }
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = Math.random() * 3.8 + 1.8;
        burstParticles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - upwardBias,
          w: Math.random() * 5 + 4,
          h: Math.random() * 3 + 2.5,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.18,
          color: PATRIA_COLORS[i % PATRIA_COLORS.length],
          alpha: 1,
          decay: Math.random() * 0.011 + 0.013
        });
      }
    };

    const handleConfettiEvent = (e) => {
      const detail = e?.detail || {};
      const x = typeof detail.x === 'number' ? detail.x : width / 2;
      const y = typeof detail.y === 'number' ? detail.y : height / 2;
      spawnBurst(x, y, 28, 1.5);
    };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const renderFrame = () => {
      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);

        // 1. Continuous ambient patriotic ribbons
        for (let i = 0; i < ambientRibbons.length; i += 1) {
          const r = ambientRibbons[i];
          r.y += r.speedY;
          r.swayPhase += 0.02;
          r.x += r.drift + Math.sin(r.swayPhase) * 0.35;
          r.rotation += r.rotationSpeed;

          if (r.y > height + 14) {
            r.y = -14;
            r.x = Math.random() * width;
          }
          if (r.x > width + 14) r.x = -14;
          if (r.x < -14) r.x = width + 14;

          ctx.save();
          ctx.globalAlpha = r.opacity;
          ctx.translate(r.x, r.y);
          ctx.rotate(r.rotation);
          ctx.fillStyle = r.color;
          ctx.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
          ctx.restore();
        }

        // 2. On-click patriotic confetti bursts
        for (let i = burstParticles.length - 1; i >= 0; i -= 1) {
          const p = burstParticles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.97;
          p.vy = p.vy * 0.97 + 0.095;
          p.rotation += p.rotationSpeed;
          p.alpha -= p.decay;

          if (p.alpha <= 0 || p.y > height + 20) {
            burstParticles.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }

      animationFrameId = window.requestAnimationFrame(renderFrame);
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('fiestas:confetti', handleConfettiEvent);
    animationFrameId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('fiestas:confetti', handleConfettiEvent);
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[80]"
    />
  );
}
