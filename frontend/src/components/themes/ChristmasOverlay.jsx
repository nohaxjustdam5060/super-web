import React, { useEffect, useRef } from 'react';

const FIREWORK_COLORS = ['#FDE047', '#4ADE80', '#EF4444', '#FFFFFF', '#FB923C'];
const MAX_FIREWORK_PARTICLES = 180;

function drawSnowflake(ctx, x, y, radius, rotation, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
  ctx.lineWidth = Math.max(1, radius * 0.16);
  ctx.lineCap = 'round';

  const branchPos = radius * 0.56;
  const branchLen = radius * 0.34;

  for (let i = 0; i < 6; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Main crystal arm
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    // Symmetrical V-shaped crystalline branches
    ctx.beginPath();
    ctx.moveTo(-branchLen * 0.72, -branchPos - branchLen * 0.55);
    ctx.lineTo(0, -branchPos);
    ctx.lineTo(branchLen * 0.72, -branchPos - branchLen * 0.55);
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Lightweight 60 FPS GPU-friendly Christmas overlay:
 * - Crystalline 6-pointed rotating snowflakes
 * - On-demand festive firework bursts triggered via 'christmas:firework'
 * - Single <canvas> with pointer-events: none
 */
export default function ChristmasOverlay() {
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

    const flakeCount = width < 768 ? 18 : 34;
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 4.5 + 4.5,
      speedY: Math.random() * 0.75 + 0.45,
      drift: Math.random() * 0.4 - 0.2,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.022,
      opacity: Math.random() * 0.4 + 0.35
    }));

    const sparks = [];
    const rings = [];

    const spawnFirework = (x, y) => {
      if (document.hidden) return;
      const count = 28;
      for (let i = 0; i < count; i += 1) {
        if (sparks.length >= MAX_FIREWORK_PARTICLES) {
          sparks.shift();
        }
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
        const speed = Math.random() * 3.4 + 1.8;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          size: Math.random() * 2.2 + 1.4,
          color: FIREWORK_COLORS[i % FIREWORK_COLORS.length],
          alpha: 1,
          decay: Math.random() * 0.014 + 0.018
        });
      }
      rings.push({
        x,
        y,
        r: 6,
        maxR: 46,
        alpha: 0.75,
        color: FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)]
      });
    };

    const handleFireworkEvent = (e) => {
      const detail = e?.detail || {};
      const x = typeof detail.x === 'number' ? detail.x : width / 2;
      const y = typeof detail.y === 'number' ? detail.y : height / 2;
      spawnFirework(x, y);
    };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const renderFrame = () => {
      if (document.hidden) {
        animationFrameId = window.requestAnimationFrame(renderFrame);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Snowflakes
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.speedY;
        f.x += f.drift + Math.sin(f.y * 0.015) * 0.28;
        f.rotation += f.rotationSpeed;

        if (f.y > height + 12) {
          f.y = -12;
          f.x = Math.random() * width;
        }
        if (f.x > width + 12) f.x = -12;
        if (f.x < -12) f.x = width + 12;

        drawSnowflake(ctx, f.x, f.y, f.r, f.rotation, f.opacity);
      }

      // 2. Firework shockwave rings
      for (let i = rings.length - 1; i >= 0; i -= 1) {
        const ring = rings[i];
        ring.r += 2.2;
        ring.alpha -= 0.035;
        if (ring.alpha <= 0 || ring.r >= ring.maxR) {
          rings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = ring.alpha;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Firework sparks
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.96;
        s.vy = s.vy * 0.96 + 0.075;
        s.alpha -= s.decay;

        if (s.alpha <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      animationFrameId = window.requestAnimationFrame(renderFrame);
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('christmas:firework', handleFireworkEvent);
    animationFrameId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('christmas:firework', handleFireworkEvent);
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
