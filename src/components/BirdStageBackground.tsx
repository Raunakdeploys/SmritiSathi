import React, { useEffect, useRef } from 'react';
import { resolveBirdFrameIntervalMs } from '../utils/landingConfig';
import {
  computeBirdPose,
  computeWingKinematics,
  computeTailFeathers,
  computeGoldenHaloSpec,
  generateBinaryWakeGlyphs,
  type BirdPose,
  type WingKinematics,
} from '../utils/birdAnimation';

interface BirdStageBackgroundProps {
  containerRef: React.RefObject<HTMLElement | null>;
}

const MASK_W = 160;
const MASK_H = 100;

function drawSleekWing(
  ctx: CanvasRenderingContext2D,
  wing: WingKinematics,
  isFarWing: boolean,
  isMaskOnly: boolean
) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(wing.shoulder.x, wing.shoulder.y);
  ctx.quadraticCurveTo(
    (wing.shoulder.x + wing.elbow.x) * 0.5 - 0.03,
    (wing.shoulder.y + wing.elbow.y) * 0.5 - 0.04,
    wing.elbow.x,
    wing.elbow.y
  );
  ctx.quadraticCurveTo(
    (wing.elbow.x + wing.wrist.x) * 0.5,
    (wing.elbow.y + wing.wrist.y) * 0.5 - 0.04,
    wing.wrist.x,
    wing.wrist.y
  );
  ctx.quadraticCurveTo(
    (wing.wrist.x + wing.tip.x) * 0.52,
    (wing.wrist.y + wing.tip.y) * 0.52 - 0.04,
    wing.tip.x,
    wing.tip.y
  );
  // Sleek scalloped feathered trailing edge back to shoulder
  ctx.quadraticCurveTo(
    (wing.tip.x + wing.trailingWrist.x) * 0.52,
    (wing.tip.y + wing.trailingWrist.y) * 0.5 + 0.05,
    wing.trailingWrist.x,
    wing.trailingWrist.y
  );
  ctx.quadraticCurveTo(
    (wing.trailingWrist.x + wing.trailingElbow.x) * 0.5,
    (wing.trailingWrist.y + wing.trailingElbow.y) * 0.5 + 0.03,
    wing.trailingElbow.x,
    wing.trailingElbow.y
  );
  ctx.quadraticCurveTo(
    (wing.trailingElbow.x + wing.shoulder.x) * 0.5 + 0.05,
    (wing.trailingElbow.y + wing.shoulder.y) * 0.5 + 0.05,
    wing.shoulder.x + 0.14,
    wing.shoulder.y + 0.08
  );
  ctx.closePath();

  if (isMaskOnly) {
    ctx.fillStyle = isFarWing ? 'rgba(200, 225, 255, 0.72)' : 'rgba(255, 255, 255, 0.96)';
    ctx.fill();
    ctx.restore();
    return;
  }

  const grad = ctx.createLinearGradient(wing.shoulder.x, wing.shoulder.y, wing.tip.x, wing.tip.y);
  if (isFarWing) {
    grad.addColorStop(0, 'rgba(186, 214, 244, 0.24)');
    grad.addColorStop(0.5, 'rgba(148, 184, 224, 0.14)');
    grad.addColorStop(1, 'rgba(125, 211, 252, 0.06)');
  } else {
    grad.addColorStop(0, 'rgba(226, 240, 255, 0.30)');
    grad.addColorStop(0.42, 'rgba(165, 200, 238, 0.18)');
    grad.addColorStop(1, 'rgba(125, 211, 252, 0.08)');
  }
  ctx.fillStyle = grad;
  ctx.fill();

  // Delicate feather striations radiating across translucent wing
  ctx.lineWidth = 0.0055;
  ctx.strokeStyle = isFarWing ? 'rgba(203, 228, 252, 0.16)' : 'rgba(226, 242, 255, 0.24)';
  for (let i = 0; i < wing.featherRays.length; i++) {
    const r = wing.featherRays[i];
    ctx.beginPath();
    ctx.moveTo(r.start.x, r.start.y);
    ctx.lineTo(r.end.x, r.end.y);
    ctx.stroke();
  }

  // Luminous leading wing rim contour
  ctx.beginPath();
  ctx.moveTo(wing.shoulder.x, wing.shoulder.y);
  ctx.quadraticCurveTo(wing.elbow.x, wing.elbow.y, wing.wrist.x, wing.wrist.y);
  ctx.quadraticCurveTo(
    (wing.wrist.x + wing.tip.x) * 0.52,
    (wing.wrist.y + wing.tip.y) * 0.52 - 0.04,
    wing.tip.x,
    wing.tip.y
  );
  ctx.lineWidth = 0.011;
  ctx.strokeStyle = isFarWing ? 'rgba(186, 225, 255, 0.28)' : 'rgba(224, 244, 255, 0.42)';
  ctx.stroke();

  ctx.restore();
}

function drawGhostBirdSilhouette(
  ctx: CanvasRenderingContext2D,
  pose: BirdPose,
  isMaskOnly: boolean
) {
  ctx.save();
  ctx.translate(pose.centerX, pose.centerY);
  ctx.rotate(pose.pitchRad);
  ctx.scale(pose.scale, pose.scale);

  // 1. Far upper wing
  const farWing = computeWingKinematics(pose.wingPhase, true);
  drawSleekWing(ctx, farWing, true, isMaskOnly);

  // 2. Tapered long swallow tail
  const tail = computeTailFeathers(pose.wingPhase);
  for (let i = 0; i < tail.length; i++) {
    const f = tail[i];
    ctx.beginPath();
    ctx.moveTo(f.rootLeft.x, f.rootLeft.y);
    ctx.quadraticCurveTo(f.rootRight.x + 0.22, f.tip.y * 0.72, f.tip.x, f.tip.y);
    ctx.quadraticCurveTo(f.rootRight.x + 0.14, f.rootRight.y + 0.045, f.rootLeft.x, f.rootLeft.y + 0.04);
    ctx.closePath();
    ctx.fillStyle = isMaskOnly
      ? 'rgba(220, 235, 255, 0.85)'
      : 'rgba(186, 214, 244, 0.20)';
    ctx.fill();
  }

  // 3. Ethereal streamlined bird torso, puffed chest, sleek neck & head facing LEFT
  ctx.beginPath();
  ctx.moveTo(-0.44, -0.17); // crown
  ctx.quadraticCurveTo(-0.56, -0.145, -0.60, -0.085); // forehead
  ctx.lineTo(-0.78, -0.055); // sleek pointed beak tip
  ctx.lineTo(-0.59, -0.02); // chin
  ctx.quadraticCurveTo(-0.52, 0.055, -0.34, 0.14); // curved chest
  ctx.quadraticCurveTo(-0.02, 0.195, 0.48, 0.085); // smooth belly -> rump
  ctx.lineTo(0.51, -0.005); // tail root
  ctx.quadraticCurveTo(0.06, -0.125, -0.27, -0.135); // back -> nape
  ctx.quadraticCurveTo(-0.36, -0.17, -0.44, -0.17);
  ctx.closePath();

  if (isMaskOnly) {
    ctx.fillStyle = 'rgba(255, 255, 255, 1)';
    ctx.fill();
  } else {
    const bodyGrad = ctx.createLinearGradient(-0.65, 0.0, 0.45, 0.05);
    bodyGrad.addColorStop(0, 'rgba(165, 230, 255, 0.34)');
    bodyGrad.addColorStop(0.35, 'rgba(215, 232, 252, 0.26)');
    bodyGrad.addColorStop(1, 'rgba(120, 162, 210, 0.14)');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Soft glowing cyan chest/throat rim matching reference frames
    ctx.lineWidth = 0.012;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.stroke();
  }

  // 4. Sweeping near wing
  const nearWing = computeWingKinematics(pose.wingPhase, false);
  drawSleekWing(ctx, nearWing, false, isMaskOnly);

  ctx.restore();
}

export const BirdStageBackground: React.FC<BirdStageBackgroundProps> = ({ containerRef }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lensRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = containerRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (probe) {
        const dbg = probe.getExtension('WEBGL_debug_renderer_info');
        const renderer = dbg ? String(probe.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
        isSoftwareGl = /swiftshader|llvmpipe|software rasterizer/i.test(renderer);
        probe.getExtension('WEBGL_lose_context')?.loseContext();
      } else {
        isSoftwareGl = true;
      }
    } catch {
      isSoftwareGl = true;
    }

    const frameIntervalMs = resolveBirdFrameIntervalMs(isSoftwareGl, prefersReducedMotion);
    const ctx = canvas.getContext('2d');

    // Tiny fast CPU-backed offscreen mask canvas (160x100) for sampling binary glyphs inside the live bird silhouette
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = MASK_W;
    maskCanvas.height = MASK_H;
    const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });

    let skyBgCanvas: HTMLCanvasElement | null = null;
    let viewW = 1440;
    let viewH = 900;

    const ptr = { clientX: -999, clientY: -999, tx: -999, ty: -999, active: false };

    const renderScene = (timeSec: number) => {
      if (!ctx) return;

      // 1. Cached deep navy sky + micro dot grid background
      if (skyBgCanvas) {
        ctx.drawImage(skyBgCanvas, 0, 0, viewW, viewH);
      } else {
        ctx.fillStyle = '#002045';
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // 2. Pulsing amber-gold halftone dot halo (exact match to the golden dot cluster in reference)
      const halo = computeGoldenHaloSpec(viewW, viewH, timeSec, prefersReducedMotion);
      const gridPitch = viewW < 768 ? 16 : 18;
      const startCol = Math.max(0, Math.floor((halo.centerX - halo.radius) / gridPitch));
      const endCol = Math.min(Math.ceil(viewW / gridPitch), Math.ceil((halo.centerX + halo.radius) / gridPitch));
      const startRow = Math.max(0, Math.floor((halo.centerY - halo.radius) / gridPitch));
      const endRow = Math.min(Math.ceil(viewH / gridPitch), Math.ceil((halo.centerY + halo.radius) / gridPitch));

      for (let row = startRow; row <= endRow; row++) {
        const dy = row * gridPitch - halo.centerY;
        for (let col = startCol; col <= endCol; col++) {
          const dx = col * gridPitch - halo.centerX;
          const dist = Math.hypot(dx, dy);
          if (dist > halo.radius) continue;

          const norm = 1 - dist / halo.radius;
          const ease = norm * norm;
          const dotRadius = 1.05 + ease * 2.8;
          const r = Math.round(190 + ease * 65);
          const g = Math.round(72 + ease * 116);
          const b = Math.round(28 + ease * 22);
          const alpha = Math.min(0.88, (0.08 + ease * 0.72) * halo.intensity);

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(col * gridPitch, row * gridPitch, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Animated ethereal bird silhouette
      const pose = computeBirdPose(timeSec, viewW, viewH, prefersReducedMotion);
      if (ptr.active) {
        const dxNorm = (ptr.clientX / viewW - 0.5) * 2;
        const dyNorm = (ptr.clientY / viewH - 0.5) * 2;
        pose.centerX += dxNorm * 8;
        pose.centerY += dyNorm * 5;
      }

      drawGhostBirdSilhouette(ctx, pose, false);

      // 4. Stamp dense streaming 0/1 binary glyphs inside the bird's animated mask
      if (maskCtx) {
        maskCtx.clearRect(0, 0, MASK_W, MASK_H);
        maskCtx.save();
        maskCtx.scale(MASK_W / viewW, MASK_H / viewH);
        drawGhostBirdSilhouette(maskCtx, pose, true);
        maskCtx.restore();

        const imgData = maskCtx.getImageData(0, 0, MASK_W, MASK_H).data;
        const cellW = viewW < 768 ? 9 : 10;
        const cellH = viewW < 768 ? 10 : 11;
        const minX = Math.max(0, Math.floor((pose.centerX - pose.scale * 0.9) / cellW));
        const maxX = Math.min(Math.floor(viewW / cellW), Math.ceil((pose.centerX + pose.scale * 1.55) / cellW));
        const minY = Math.max(0, Math.floor((pose.centerY - pose.scale * 1.15) / cellH));
        const maxY = Math.min(Math.floor(viewH / cellH), Math.ceil((pose.centerY + pose.scale * 0.55) / cellH));

        ctx.font = `700 ${viewW < 768 ? 9 : 10}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const scrollRow = prefersReducedMotion ? 0 : Math.floor(timeSec * 3.8);
        const mobileFade = viewW < 768 ? 0.62 : 1.0;
        for (let r = minY; r <= maxY; r++) {
          const sy = r * cellH;
          const my = Math.min(MASK_H - 1, Math.max(0, Math.floor((sy / viewH) * MASK_H)));
          for (let c = minX; c <= maxX; c++) {
            const sx = c * cellW;
            const mx = Math.min(MASK_W - 1, Math.max(0, Math.floor((sx / viewW) * MASK_W)));
            const alphaByte = imgData[(my * MASK_W + mx) * 4 + 3];
            if (alphaByte < 42) continue;

            // Organic pseudo-random binary streams with soft gaps (no uniform checkerboard)
            const h = Math.abs(Math.sin(c * 12.9898 + (r + scrollRow) * 78.233) * 43758.5453) % 1;
            const density = alphaByte / 255;
            if (h > 0.48 + density * 0.36) continue;

            const bit = h > 0.38 ? '1' : '0';
            const highlightBoost = h < 0.14;
            const alpha = Math.min(0.84, (0.18 + density * 0.46 + (highlightBoost ? 0.2 : 0)) * mobileFade);

            ctx.fillStyle = highlightBoost
              ? `rgba(125, 211, 252, ${alpha.toFixed(2)})`
              : `rgba(226, 240, 255, ${alpha.toFixed(2)})`;
            ctx.fillText(bit, sx, sy);
          }
        }
      }

      // 5. Larger scattered rising cyan & white 0/1 binary glyphs around wings & sky
      const wakeGlyphs = generateBinaryWakeGlyphs(viewW, viewH, pose, timeSec, prefersReducedMotion);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < wakeGlyphs.length; i++) {
        const g = wakeGlyphs[i];
        const distToPtr = ptr.active ? Math.hypot(g.x - ptr.clientX, g.y - ptr.clientY) : 9999;
        const nearPtr = distToPtr < Math.min(viewW, viewH) * 0.14;
        ctx.font = `700 ${g.size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        if (nearPtr) {
          ctx.fillStyle = `rgba(255, 138, 60, ${Math.min(0.9, g.alpha + 0.35).toFixed(2)})`;
        } else if (g.tone === 'cyan') {
          ctx.fillStyle = `rgba(103, 232, 249, ${g.alpha.toFixed(2)})`;
        } else {
          ctx.fillStyle = `rgba(226, 238, 252, ${g.alpha.toFixed(2)})`;
        }
        ctx.fillText(g.char, g.x, g.y);
      }
    };

    const resizeCanvas = () => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2);
      viewW = Math.max(320, Math.round(rect.width));
      viewH = Math.max(320, Math.round(rect.height));

      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      // Cache deep SmritiSaathi navy background + subtle ambient dot matrix offscreen
      const off = document.createElement('canvas');
      off.width = viewW;
      off.height = viewH;
      const octx = off.getContext('2d');
      if (octx) {
        const bg = octx.createLinearGradient(0, 0, viewW, viewH);
        bg.addColorStop(0, '#04162E');
        bg.addColorStop(0.55, '#071F3F');
        bg.addColorStop(1, '#0D294F');
        octx.fillStyle = bg;
        octx.fillRect(0, 0, viewW, viewH);

        // Subtle uniform halftone background dot lattice
        const pitch = viewW < 768 ? 16 : 18;
        octx.fillStyle = 'rgba(148, 178, 214, 0.08)';
        for (let y = pitch / 2; y < viewH; y += pitch) {
          for (let x = pitch / 2; x < viewW; x += pitch) {
            octx.fillRect(x - 0.6, y - 0.6, 1.3, 1.3);
          }
        }
        skyBgCanvas = off;
      }

      renderScene(0);
    };

    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(host);
    resizeCanvas();

    const onPointerMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      ptr.tx = e.clientX - rect.left;
      ptr.ty = e.clientY - rect.top;
      ptr.active = true;
      if (lensRef.current) {
        lensRef.current.style.opacity = prefersReducedMotion ? '0' : '1';
        lensRef.current.style.transform = `translate3d(${ptr.tx}px, ${ptr.ty}px, 0) translate(-50%, -50%)`;
      }
    };

    const onPointerLeave = () => {
      ptr.active = false;
      if (lensRef.current) {
        lensRef.current.style.opacity = '0';
      }
    };

    host.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerleave', onPointerLeave, { passive: true });

    let rafId = 0;
    let lastDraw = 0;
    const startMs = performance.now();
    let destroyed = false;

    const tick = (now: number) => {
      if (destroyed || frameIntervalMs === 0) return;
      rafId = requestAnimationFrame(tick);
      if (now - lastDraw < frameIntervalMs) return;
      lastDraw = now;

      if (ptr.active) {
        if (ptr.clientX < 0) {
          ptr.clientX = ptr.tx;
          ptr.clientY = ptr.ty;
        } else {
          ptr.clientX += (ptr.tx - ptr.clientX) * 0.2;
          ptr.clientY += (ptr.ty - ptr.clientY) * 0.2;
        }
      }

      renderScene((now - startMs) / 1000);
    };

    if (frameIntervalMs > 0) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [containerRef]);

  return (
    <>
      <canvas
        ref={canvasRef}
        data-testid="bird-moving-canvas"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />
      <div
        ref={lensRef}
        aria-hidden="true"
        className="hidden md:block absolute top-0 left-0 w-24 h-24 rounded-full border border-white/55 pointer-events-none opacity-0 transition-opacity duration-300 z-10"
        style={{
          background:
            'linear-gradient(rgba(255,255,255,0.85), rgba(255,255,255,0.85)) center / 1px 10px no-repeat, linear-gradient(rgba(255,255,255,0.85), rgba(255,255,255,0.85)) center / 10px 1px no-repeat',
        }}
      />
    </>
  );
};
