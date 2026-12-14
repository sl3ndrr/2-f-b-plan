import { get } from './dom';

const colors = ['#ffc54d', '#6ee7ff', '#f68dff', '#ffefaf', '#ff7796', '#80ffcc', '#9c98ff'];
const duration = 8.5;
const tau = Math.PI * 2;
const random = (a: number, b: number) => a + Math.random() * (b - a);
const pick = () => colors[Math.floor(Math.random() * colors.length)];

function showFireworks(canvas: HTMLCanvasElement, onEnd: () => void) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let w = 0,
    h = 0;
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(4_000_000 / (w * h)));
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx!.setTransform(scale, 0, 0, scale, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);
  // Positions are evaluated from elapsed time, so slower frames do not slow the show.
  const stars = Array.from({ length: 180 }, () => ({
    x: Math.random(),
    y: Math.random(),
    phase: random(0, tau),
    size: random(0.6, 2),
  }));
  const bursts = Array.from({ length: 18 }, (_, i) => {
    const x = i % 2 ? random(0.72, 0.97) : random(0.03, 0.28);
    return {
      x,
      y: random(0.08, 0.57),
      time: 0.45 + i * 0.36,
      color: pick(),
      sparks: Array.from({ length: 74 }, (_, j) => {
        const angle = (tau * j) / 74;
        const speed = random(0.07, 0.38);
        return {
          dx: speed * Math.cos(angle),
          dy: speed * Math.sin(angle),
          life: random(0.75, 1.55),
        };
      }),
    };
  });
  const confetti = Array.from({ length: 720 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const wave = Math.floor(i / 240);
    const rain = wave === 1;
    return {
      start: [0.38, 1.5, 4.35][wave] + random(0, rain ? 2.7 : 0.6),
      x: rain ? Math.random() : side > 0 ? 0 : 1,
      y: rain ? -0.04 : random(0.7, 1),
      vx: rain ? random(-0.12, 0.12) : side * random(0.1, 0.94),
      vy: rain ? 0 : random(-1.82, -0.6),
      rotation: random(-9, 9),
      phase: random(0, tau),
      size: random(4, 10),
      color: pick(),
    };
  });
  const start = performance.now();
  let frame = 0;
  function draw(now: number) {
    const t = (now - start) / 1000;
    if (t >= duration) {
      onEnd();
      return;
    }
    const c = ctx!;
    const size = Math.min(w, h);
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#fffbdd';
    for (const s of stars) {
      c.globalAlpha = 0.5 + 0.4 * Math.sin(s.phase + t * 3);
      c.fillRect(w * s.x, h * s.y, s.size, s.size);
    }
    c.lineCap = 'round';
    c.globalCompositeOperation = 'lighter';
    for (const b of bursts) {
      const age = t - b.time;
      if (age < -0.42 || age > 1.55) continue;
      const x = b.x * w,
        y = b.y * h;
      c.strokeStyle = c.fillStyle = b.color;
      if (age < 0) {
        c.globalAlpha = 0.86;
        c.fillRect(x, y - age * size * 1.6, 2.25, size * 0.045);
        continue;
      }
      // The visible tail follows a ballistic arc with exponential air resistance.
      const distance = 1 - Math.exp(-2.7 * age);
      const tail = 1 - Math.exp(-2.7 * Math.max(0, age - 0.075));
      for (const s of b.sparks) {
        if (age > s.life) continue;
        c.globalAlpha = Math.pow(1 - age / s.life, 1.4);
        c.lineWidth = 1.6 + 1.6 * c.globalAlpha;
        c.beginPath();
        c.moveTo(
          x + size * s.dx * tail,
          y + size * (s.dy * tail + 0.124 * Math.max(0, age - 0.075) ** 2),
        );
        c.lineTo(x + size * s.dx * distance, y + size * (s.dy * distance + 0.124 * age * age));
        c.stroke();
      }
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    for (const p of confetti) {
      const a = t - p.start;
      if (a <= 0 || a > 4.5) continue;
      const flight = 1 - Math.exp(-a);
      const spin = p.phase + a * p.rotation;
      const y = h * (p.y + p.vy * flight + 0.45 * (a - flight));
      if (y < -20 || y > h + 20) continue;
      const x = w * (p.x + p.vx * flight) + 18 * Math.sin(spin * 0.55);
      c.save();
      c.translate(x, y);
      c.rotate(spin);
      c.fillStyle = p.color;
      c.fillRect(-p.size * 0.5, -p.size * 0.6, p.size * Math.cos(spin * 0.78), 1.2 * p.size);
      c.restore();
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => {
    window.removeEventListener('resize', resize);
    cancelAnimationFrame(frame);
  };
}

export function burst(credits: number) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || document.hidden || document.querySelector('.celebration')) return;
  const fragment = get<HTMLTemplateElement>('#finale').content.cloneNode(true) as DocumentFragment;
  const dialog = fragment.querySelector('dialog')!;
  dialog.querySelector('.victory-score span')!.textContent = String(credits);
  document.body.append(dialog);
  dialog.showModal();
  const close = () => dialog.close();
  const stop = showFireworks(dialog.querySelector('canvas')!, () => dialog.classList.add('ending'));
  const timeout = window.setTimeout(close, (duration + 0.5) * 1000);
  dialog.querySelector('button')!.addEventListener('click', close);
  reduced.addEventListener('change', close);
  document.addEventListener('visibilitychange', close);
  dialog.addEventListener(
    'close',
    () => {
      stop();
      clearTimeout(timeout);
      reduced.removeEventListener('change', close);
      document.removeEventListener('visibilitychange', close);
      dialog.remove();
    },
    { once: true },
  );
}
