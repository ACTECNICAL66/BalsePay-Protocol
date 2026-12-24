import { useEffect, useRef } from 'react';
import './particle-field.css';

type Particle = { x: number; y: number; vx: number; vy: number; radius: number; life: number; maxLife: number; hue: number };
type Props = { className?: string; density?: number; interactive?: boolean };

/** Decorative, pointer-reactive canvas. It never captures input or runs while off-screen. */
export function ParticleField({ className = '', density = 58, interactive = true }: Props) {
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
      const count = Math.max(18, Math.min(105, Math.round(width * height / 15000 * (density / 58))));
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
      const accountPalette = host.classList.contains('particle-field--account');
      const particleColor = accountPalette ? '165, 227, 211' : '36, 157, 103';
      for (let a = 0; a < particles.length; a++) {
        const first = particles[a]!;
        for (let b = a + 1; b < particles.length; b++) {
          const second = particles[b]!;
          const distance = Math.hypot(first.x - second.x, first.y - second.y);
          if (distance < 138) {
            context.beginPath(); context.moveTo(first.x, first.y); context.lineTo(second.x, second.y);
            context.strokeStyle = `rgba(${particleColor}, ${(1 - distance / 138) * (accountPalette ? .27 : .23)})`;
            context.lineWidth = 1; context.stroke();
          }
        }
      }
      if (pointer.active && interactive && !reduceMotion.matches) {
        const glow = context.createRadialGradient(pointer.x, pointer.y, 1, pointer.x, pointer.y, 115);
        glow.addColorStop(0, `rgba(${particleColor}, .16)`); glow.addColorStop(1, `rgba(${particleColor}, 0)`);
        context.fillStyle = glow; context.fillRect(pointer.x - 115, pointer.y - 115, 230, 230);
      }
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
        const opacity = p.maxLife === 1 ? (accountPalette ? .92 : .76) : Math.min(1, p.life / 15, (p.maxLife - p.life + 4) / 12) * .95;
        const radius = p.maxLife === 1 ? Math.max(p.radius, 1.5) : p.radius;
        context.beginPath(); context.arc(p.x, p.y, radius, 0, Math.PI * 2);
        context.fillStyle = `rgba(${particleColor}, ${opacity})`; context.shadowBlur = radius * 7; context.shadowColor = `rgba(${particleColor}, ${opacity})`; context.fill(); context.shadowBlur = 0;
      }
      if (particles.length < 105) while (particles.length < Math.max(18, Math.min(105, Math.round(width * height / 15000 * (density / 58))))) particles.push(create());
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
