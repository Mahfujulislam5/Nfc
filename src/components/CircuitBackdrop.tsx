import { useEffect, useRef, useState } from 'react';
import { CIRCUIT_BG_PATH } from '../config/profileConfig';

interface NetworkNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  pulseTimer: number;
}

interface DataPacket {
  points: { x: number; y: number }[];
  segment: number;
  t: number;
  speed: number;
  trail: number;
}

interface PulseRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

export function CircuitBackdrop() {
  const [bgFailed, setBgFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const speedScale = prefersReduced ? 0.35 : 1;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let pointerX = width * 0.5;
    let pointerY = height * 0.4;
    let pointerActive = false;
    let gridOffset = 0;
    let sweepAngle = 0;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const nodes: NetworkNode[] = [];
    const packets: DataPacket[] = [];
    const rings: PulseRing[] = [];

    const createPacket = (): DataPacket => {
      const mode = Math.random();
      const points: { x: number; y: number }[] = [];

      if (mode < 0.62) {
        const fromLeft = Math.random() < 0.5;
        const y0 = Math.round((0.06 + Math.random() * 0.88) * height);
        const shift1 = (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 90);
        const y1 = Math.max(24, Math.min(height - 24, y0 + shift1));
        const xA = Math.round(width * (0.2 + Math.random() * 0.22));
        const xB = Math.round(width * (0.58 + Math.random() * 0.22));
        if (fromLeft) {
          points.push(
            { x: -20, y: y0 },
            { x: xA, y: y0 },
            { x: xA + Math.abs(shift1), y: y1 },
            { x: xB, y: y1 },
            { x: width + 20, y: y1 }
          );
        } else {
          points.push(
            { x: width + 20, y: y0 },
            { x: xB, y: y0 },
            { x: xB - Math.abs(shift1), y: y1 },
            { x: xA, y: y1 },
            { x: -20, y: y1 }
          );
        }
      } else {
        const fromTop = Math.random() < 0.5;
        const x0 = Math.round((0.06 + Math.random() * 0.88) * width);
        const shift = (Math.random() < 0.5 ? -1 : 1) * (35 + Math.random() * 80);
        const x1 = Math.max(24, Math.min(width - 24, x0 + shift));
        const yA = Math.round(height * (0.22 + Math.random() * 0.22));
        const yB = Math.round(height * (0.62 + Math.random() * 0.18));
        if (fromTop) {
          points.push(
            { x: x0, y: -20 },
            { x: x0, y: yA },
            { x: x1, y: yA + Math.abs(shift) * 0.7 },
            { x: x1, y: yB },
            { x: x1, y: height + 20 }
          );
        } else {
          points.push(
            { x: x0, y: height + 20 },
            { x: x0, y: yB },
            { x: x1, y: yB - Math.abs(shift) * 0.7 },
            { x: x1, y: yA },
            { x: x1, y: -20 }
          );
        }
      }

      return {
        points,
        segment: 0,
        t: 0,
        speed: (0.011 + Math.random() * 0.012) * speedScale,
        trail: 0.42 + Math.random() * 0.34,
      };
    };

    const seedScene = () => {
      nodes.length = 0;
      const nodeCount = width < 640 ? 34 : Math.min(72, Math.floor((width * height) / 16500));
      for (let i = 0; i < nodeCount; i++) {
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.68 * speedScale,
          vy: (Math.random() - 0.5) * 0.62 * speedScale,
          radius: 1.6 + Math.random() * 2.0,
          phase: Math.random() * Math.PI * 2,
          pulseTimer: Math.random() * 180 + 60,
        });
      }

      packets.length = 0;
      const packetCount = width < 640 ? 9 : 16;
      for (let i = 0; i < packetCount; i++) {
        const pkt = createPacket();
        pkt.segment = Math.floor(Math.random() * (pkt.points.length - 1));
        pkt.t = Math.random();
        packets.push(pkt);
      }

      rings.length = 0;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedScene();
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerActive = true;
    };

    const onPointerLeave = () => {
      pointerActive = false;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);

    let lastTime = performance.now();
    let paused = false;

    const onVisibilityChange = () => {
      paused = document.hidden;
      if (!paused) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(draw);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const draw = (now: number) => {
      if (paused) return;
      const dt = Math.min(2.2, (now - lastTime) / 16.67);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // 1. Crisp animated full-background cyber circuit grid
      const cell = width < 640 ? 46 : 60;
      gridOffset = (gridOffset + 0.42 * speedScale * dt) % cell;
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.085)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = gridOffset - cell; x < width + cell; x += cell) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = gridOffset - cell; y < height + cell; y += cell) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // 2. Smooth ambient sweeping cyan radar scanner cone
      sweepAngle += 0.0085 * speedScale * dt;
      const cx = width * 0.5;
      const cy = height * 0.45;
      const maxR = Math.hypot(width, height) * 0.62;
      const sweepGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
      sweepGrad.addColorStop(0, 'rgba(0, 229, 255, 0.14)');
      sweepGrad.addColorStop(0.55, 'rgba(0, 229, 255, 0.055)');
      sweepGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, sweepAngle, sweepAngle + 0.62);
      ctx.closePath();
      ctx.fillStyle = sweepGrad;
      ctx.fill();
      ctx.restore();

      // Pointer energy aura on desktop
      if (pointerActive) {
        const pGrad = ctx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, 240);
        pGrad.addColorStop(0, 'rgba(0, 229, 255, 0.14)');
        pGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
        ctx.fillStyle = pGrad;
        ctx.fillRect(pointerX - 240, pointerY - 240, 480, 480);
      }

      // 3. Full-viewport floating cyan neural network mesh
      const linkDist = width < 640 ? 135 : 178;
      const linkDistSq = linkDist * linkDist;

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.phase += 0.042 * dt;
        a.pulseTimer -= dt;

        if (a.x < -16) a.x = width + 16;
        if (a.x > width + 16) a.x = -16;
        if (a.y < -16) a.y = height + 16;
        if (a.y > height + 16) a.y = -16;

        if (a.pulseTimer <= 0) {
          a.pulseTimer = 180 + Math.random() * 320;
          if (rings.length < 8) {
            rings.push({ x: a.x, y: a.y, r: 4, maxR: 54 + Math.random() * 44, alpha: 0.65 });
          }
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < linkDistSq) {
            const alpha = (1 - Math.sqrt(dSq) / linkDist) * 0.34;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(0, 229, 255, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.05;
            ctx.stroke();
          }
        }

        if (pointerActive) {
          const pdx = a.x - pointerX;
          const pdy = a.y - pointerY;
          const pdSq = pdx * pdx + pdy * pdy;
          const maxP = 215;
          if (pdSq < maxP * maxP) {
            const pAlpha = (1 - Math.sqrt(pdSq) / maxP) * 0.5;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointerX, pointerY);
            ctx.strokeStyle = `rgba(103, 240, 255, ${pAlpha.toFixed(3)})`;
            ctx.lineWidth = 1.15;
            ctx.stroke();
          }
        }

        const glow = 0.58 + 0.38 * Math.sin(a.phase);
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(115, 242, 255, ${glow.toFixed(3)})`;
        ctx.shadowColor = 'rgba(0, 229, 255, 0.85)';
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 4. Expanding cyan radar ping rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.r += 0.9 * dt;
        ring.alpha -= 0.011 * dt;
        if (ring.alpha <= 0 || ring.r >= ring.maxR) {
          rings.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 229, 255, ${ring.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // 5. Full-screen orthogonal circuit data packet streams
      for (let i = 0; i < packets.length; i++) {
        const pkt = packets[i];
        pkt.t += pkt.speed * dt;
        if (pkt.t >= 1) {
          pkt.t = 0;
          pkt.segment++;
          if (pkt.segment >= pkt.points.length - 1) {
            packets[i] = createPacket();
            continue;
          }
        }

        const p0 = pkt.points[pkt.segment];
        const p1 = pkt.points[pkt.segment + 1];
        const x = p0.x + (p1.x - p0.x) * pkt.t;
        const y = p0.y + (p1.y - p0.y) * pkt.t;

        // Visible circuit trace lane
        ctx.beginPath();
        ctx.moveTo(pkt.points[0].x, pkt.points[0].y);
        for (let k = 1; k < pkt.points.length; k++) {
          ctx.lineTo(pkt.points[k].x, pkt.points[k].y);
        }
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.14)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Bright trailing light pulse
        const tailT = Math.max(0, pkt.t - pkt.trail);
        const tx = p0.x + (p1.x - p0.x) * tailT;
        const ty = p0.y + (p1.y - p0.y) * tailT;

        const grad = ctx.createLinearGradient(tx, ty, x, y);
        grad.addColorStop(0, 'rgba(0, 229, 255, 0)');
        grad.addColorStop(1, 'rgba(130, 245, 255, 1)');

        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(x, y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Luminous data packet head
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#ebfdff';
        ctx.shadowColor = 'rgba(0, 229, 255, 1)';
        ctx.shadowBlur = 16;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    /* z-0 (NOT -z-10!) guarantees the animated layer renders ABOVE body background across all browsers and iframes */
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Generated PCB macro surface with soft obsidian scrim */}
      {!bgFailed && (
        <img
          src={CIRCUIT_BG_PATH}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="h-full w-full object-cover object-center opacity-35"
        />
      )}

      {/* Atmospheric obsidian gradient wash preserving high contrast */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 25%, rgba(0, 229, 255, 0.14) 0%, rgba(5, 11, 18, 0.56) 52%, rgba(5, 11, 18, 0.88) 100%)',
        }}
      />

      {/* Full-viewport live tech animation canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle architectural cyan circuit traces */}
      <svg
        className="absolute inset-0 h-full w-full opacity-80"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="traceFade" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00e5ff" stopOpacity="0" />
            <stop offset="50%" stopColor="#8ff4ff" stopOpacity="1" />
            <stop offset="100%" stopColor="#00e5ff" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d="M0 160 H180 L230 210 H360" stroke="#00e5ff" strokeOpacity="0.24" strokeWidth="1.2" />
        <path d="M1440 190 H1240 L1190 240 H1060" stroke="#00e5ff" strokeOpacity="0.24" strokeWidth="1.2" />
        <path d="M0 680 H160 L220 620 H340" stroke="#00e5ff" strokeOpacity="0.22" strokeWidth="1.2" />
        <path d="M1440 720 H1220 L1160 660 H1040" stroke="#00e5ff" strokeOpacity="0.22" strokeWidth="1.2" />

        <path
          d="M0 160 H180 L230 210 H360"
          stroke="url(#traceFade)"
          strokeWidth="2.2"
          className="animate-trace"
        />
        <path
          d="M1440 190 H1240 L1190 240 H1060"
          stroke="url(#traceFade)"
          strokeWidth="2"
          className="animate-trace-fast"
        />
        <path
          d="M1440 720 H1220 L1160 660 H1040"
          stroke="url(#traceFade)"
          strokeWidth="2.2"
          className="animate-trace-delay"
        />
      </svg>
    </div>
  );
}
