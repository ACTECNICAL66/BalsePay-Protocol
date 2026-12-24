import { useEffect, useRef } from 'react';
import './particle-field.css';

type Particle = { x: number; y: number; vx: number; vy: number; radius: number; life: number; maxLife: number; hue: number };
type Props = { className?: string; density?: number; interactive?: boolean };

/** Decorative, pointer-reactive canvas. It never captures input or runs while off-screen. */
export function ParticleField({ className = '', density = 42, interactive = true }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !host || !context) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const particles: Particle[] = [];
    const pointer = { x: -10_000, y: -10_000, active: false };
    let width = 0; let height = 0; let frame = 0; let visible = false; let lastTime = 0;
    const create = (x = Math.random() * width, y = Math.random() * height, burst = false): Particle => {
      const angle = Math.random() * Math.PI * 2;
      const speed = burst ? 0.7 + Math.random() * 2.4 : 0.08 + Math.random() * 0.3;
      return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius: burst ? 1 + Math.random() * 2.4 : 0.8 + Math.random() * 1.8, life: burst ? 40 + Math.random() * 50 : Number.POSITIVE_INFINITY, maxLife: burst ? 90 : 1, hue: Math.random() > .5 ? 153 : 190 };
    };
    const resize = () => {
      const bounds = host.getBoundingClientRect();
      width = bounds.width; height = bounds.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.max(12, Math.min(90, Math.round(width * height / 18000 * (density / 42))));
      while (particles.length < count) particles.push(create());
      particles.length = count;
    };
    const pointerMove = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      pointer.x = event.clientX - rect.left; pointer.y = event.clientY - rect.top;
      pointer.active = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    };
    const pointerLeave = () => { pointer.active = false; };
    const burst = (event: PointerEvent) => {
      if (!interactive || !visible || reduceMotion.matches) return;
      const rect = host.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
      const x = event.clientX - rect.left; const y = event.clientY - rect.top;
      for (let index = 0; index < 13 && particles.length < 88; index++) particles.push(create(x, y, true));
    };
    const draw = (time: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      const elapsed = Math.min(2, (time - (lastTime || time)) / 16.67 || 1); lastTime = time;
      context.clearRect(0, 0, width, height);
      for (let index = particles.length - 1; index >= 0; index--) {
        const p = particles[index]!;
        if (interactive && pointer.active && !reduceMotion.matches) {
          const dx = p.x - pointer.x; const dy = p.y - pointer.y; const distance = Math.hypot(dx, dy);
          if (distance < 105 && distance > 0.01) { const force = (105 - distance) / 105 * .055; p.vx += dx / distance * force; p.vy += dy / distance * force; }
        }
        p.x += p.vx * elapsed; p.y += p.vy * elapsed; p.vx *= .992; p.vy *= .992;
        if (p.life !== Number.POSITIVE_INFINITY) p.life -= elapsed;
        if (p.x < -8) p.x = width + 8; if (p.x > width + 8) p.x = -8;
        if (p.y < -8) p.y = height + 8; if (p.y > height + 8) p.y = -8;
        if (p.life <= 0) { particles.splice(index, 1); continue; }
        const opacity = p.maxLife === 1 ? .36 : Math.min(1, p.life / 15, (p.maxLife - p.life + 4) / 12) * .82;
        context.beginPath(); context.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        context.fillStyle = `hsla(${p.hue}, 78%, 70%, ${opacity})`; context.shadowBlur = p.radius * 5; context.shadowColor = `hsla(${p.hue}, 80%, 68%, ${opacity})`; context.fill(); context.shadowBlur = 0;
      }
      if (particles.length < 90) while (particles.length < Math.max(12, Math.min(90, Math.round(width * height / 18000 * (density / 42))))) particles.push(create());
      if (!reduceMotion.matches) frame = window.requestAnimationFrame(draw);
    };
    const start = () => { if (!frame && visible && !document.hidden) frame = window.requestAnimationFrame(draw); };
    const visibility = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? false; if (visible) start(); else if (frame) { cancelAnimationFrame(frame); frame = 0; } }, { threshold: 0 });
    const resizeObserver = new ResizeObserver(resize);
    resize(); resizeObserver.observe(host); visibility.observe(host);
    window.addEventListener('pointermove', pointerMove, { passive: true }); window.addEventListener('pointerleave', pointerLeave); window.addEventListener('pointerdown', burst);
    document.addEventListener('visibilitychange', start); reduceMotion.addEventListener('change', start);
    return () => { if (frame) cancelAnimationFrame(frame); visibility.disconnect(); resizeObserver.disconnect(); window.removeEventListener('pointermove', pointerMove); window.removeEventListener('pointerleave', pointerLeave); window.removeEventListener('pointerdown', burst); document.removeEventListener('visibilitychange', start); reduceMotion.removeEventListener('change', start); };
  }, [density, interactive]);

  return <div ref={hostRef} className={`particle-field ${className}`} aria-hidden="true"><canvas ref={canvasRef}/></div>;
}
