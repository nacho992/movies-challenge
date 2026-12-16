const TAU = Math.PI * 2;

/** CSS-pixel padding around the orb so glows and organic overshoot are not clipped. */
export const ORB_CANVAS_PAD = 14;

/** Label fade cycle on the orb. */
const LABEL_CYCLE_MS = 4400;
/** Keep in sync with `.translation-orb__color`. */
const IRIDESCENCE_PERIOD_MS = 3800;
const SWEEP_PERIOD_MS = 3200;

/** Optional lifecycle envelope supplied by the component during enter/leave transitions. */
export interface OrbRenderState {
  /** 0 = condensed point, 1 = fully entered. */
  readonly entryProgress?: number;
  /** 0 = active, 1 = fully evaporated. */
  readonly exitProgress?: number;
}

interface Particle {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly speed: number;
  readonly phase: number;
  readonly ring: boolean;
}

/** Deterministic bubbles suspended inside the glass; positions are shape-relative. */
const PARTICLES: readonly Particle[] = [
  { x: -0.34, y: -0.12, size: 1.5, speed: 0.82, phase: 0.3, ring: false },
  { x: -0.22, y: 0.17, size: 1.15, speed: 1.1, phase: 1.7, ring: true },
  { x: -0.1, y: -0.2, size: 1.35, speed: 0.67, phase: 2.8, ring: false },
  { x: 0.02, y: 0.12, size: 1.75, speed: 0.94, phase: 4.1, ring: true },
  { x: 0.14, y: -0.1, size: 1.1, speed: 1.24, phase: 5.3, ring: false },
  { x: 0.25, y: 0.16, size: 1.45, speed: 0.76, phase: 0.9, ring: false },
  { x: 0.35, y: -0.03, size: 1.05, speed: 1.42, phase: 3.6, ring: true },
  { x: -0.27, y: 0.02, size: 0.95, speed: 1.2, phase: 4.8, ring: false },
  { x: 0.08, y: 0.2, size: 1.05, speed: 1.06, phase: 5.9, ring: false },
  { x: 0.19, y: -0.19, size: 1.25, speed: 0.71, phase: 2.2, ring: false },
];

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeOutCubic(progress: number): number {
  const p = clamp01(progress);
  return 1 - (1 - p) ** 3;
}

/** Slight elastic overshoot on stretch so the glass feels liquid instead of mechanical. */
function easeOutBack(progress: number): number {
  const p = clamp01(progress);
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
}

/**
 * True capsule silhouette (semicircular caps, straight centre) with a gentle
 * radial wobble so the glass stays organic without distorting into a boxy blob.
 */
function traceOrb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  timeSeconds: number,
  expansion: number,
): void {
  const radius = height / 2;
  const left = cx - width / 2 + radius;
  const right = cx + width / 2 - radius;
  const wobbleAmount = 0.011 - 0.0025 * expansion;
  let started = false;

  const emit = (x: number, y: number): void => {
    const dx = x - cx;
    const dy = y - cy;
    const theta = Math.atan2(dy, dx);
    const radial =
      1 +
      Math.sin(theta * 3 + timeSeconds * 1.8) * wobbleAmount +
      Math.sin(theta * 5 - timeSeconds * 2.2 + 0.7) * wobbleAmount * 0.55;
    const px = cx + dx * radial;
    const py = cy + dy * radial;

    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
  };

  const edgeSteps = Math.max(10, Math.round(width / 5));
  const capSteps = 20;

  ctx.beginPath();
  // Top straight edge (left → right).
  for (let index = 0; index <= edgeSteps; index++) {
    const t = index / edgeSteps;
    emit(left + (right - left) * t, cy - radius);
  }
  // Right semicircular cap.
  for (let index = 1; index <= capSteps; index++) {
    const angle = -Math.PI / 2 + (index / capSteps) * Math.PI;
    emit(right + radius * Math.cos(angle), cy + radius * Math.sin(angle));
  }
  // Bottom straight edge (right → left).
  for (let index = 1; index <= edgeSteps; index++) {
    const t = index / edgeSteps;
    emit(right + (left - right) * t, cy + radius);
  }
  // Left semicircular cap.
  for (let index = 1; index <= capSteps; index++) {
    const angle = Math.PI / 2 + (index / capSteps) * Math.PI;
    emit(left + radius * Math.cos(angle), cy + radius * Math.sin(angle));
  }
  ctx.closePath();
}

function fillOrbBase(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  left: number,
  top: number,
  width: number,
  height: number,
  angle: number,
): void {
  const conicFactory = (
    ctx as CanvasRenderingContext2D & {
      createConicGradient?: (startAngle: number, x: number, y: number) => CanvasGradient;
    }
  ).createConicGradient;

  if (typeof conicFactory === 'function') {
    const conic = conicFactory.call(ctx, angle - Math.PI / 2, cx, cy);
    conic.addColorStop(0, '#aa0fe4');
    conic.addColorStop(0.25, '#6c4bff');
    conic.addColorStop(0.5, '#4ad4ff');
    conic.addColorStop(0.72, '#6c4bff');
    conic.addColorStop(1, '#aa0fe4');
    ctx.fillStyle = conic;
  } else {
    const fallback = ctx.createLinearGradient(left, top, left + width, top + height);
    fallback.addColorStop(0, '#aa0fe4');
    fallback.addColorStop(0.4, '#6c4bff');
    fallback.addColorStop(0.65, '#4ad4ff');
    fallback.addColorStop(1, '#aa0fe4');
    ctx.fillStyle = fallback;
  }
  ctx.fillRect(left, top, width, height);
}

function drawLiquidBlobs(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  left: number,
  top: number,
  width: number,
  height: number,
  timeSeconds: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const blobs = [
    {
      x: Math.sin(timeSeconds * 0.9) * 0.24,
      y: Math.cos(timeSeconds * 1.1) * 0.22,
      radius: Math.max(width * 0.44, height * 0.72),
      inner: 'rgba(74, 212, 255, 0.52)',
      mid: 'rgba(74, 212, 255, 0.16)',
    },
    {
      x: Math.cos(timeSeconds * 0.7 + 1.4) * 0.28,
      y: Math.sin(timeSeconds * 0.85 + 0.6) * 0.24,
      radius: Math.max(width * 0.52, height * 0.82),
      inner: 'rgba(108, 75, 255, 0.56)',
      mid: 'rgba(108, 75, 255, 0.16)',
    },
    {
      x: Math.sin(timeSeconds * 1.25 + 2.3) * 0.18,
      y: Math.cos(timeSeconds * 0.95 + 1.8) * 0.2,
      radius: Math.max(width * 0.34, height * 0.6),
      inner: 'rgba(214, 132, 255, 0.42)',
      mid: 'rgba(170, 15, 228, 0.14)',
    },
    {
      x: Math.cos(timeSeconds * 1.05 + 0.4) * 0.14,
      y: Math.sin(timeSeconds * 1.35 + 2.6) * 0.16,
      radius: Math.max(width * 0.22, height * 0.48),
      inner: 'rgba(255, 255, 255, 0.22)',
      mid: 'rgba(255, 255, 255, 0.05)',
    },
  ];

  for (const blob of blobs) {
    const bx = cx + blob.x * width;
    const by = cy + blob.y * height;
    const gradient = ctx.createRadialGradient(bx, by, 0, bx, by, blob.radius);
    gradient.addColorStop(0, blob.inner);
    gradient.addColorStop(0.55, blob.mid);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(left, top, width, height);
  }

  ctx.restore();
}

function drawCaustics(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  left: number,
  top: number,
  width: number,
  height: number,
  timeSeconds: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Soft internal light ribbons: controlled blur simulates refraction inside glass.
  if ('filter' in ctx) {
    ctx.filter = `blur(${Math.max(1.5, height * 0.05).toFixed(2)}px)`;
  }

  for (let index = 0; index < 3; index++) {
    const drift = Math.sin(timeSeconds * 0.42 + index * 1.7) * height * 0.09;
    const swing = Math.cos(timeSeconds * 0.31 + index * 1.3) * height * 0.14;
    const verticalOffset = (index - 1) * height * 0.14;
    ctx.beginPath();
    ctx.moveTo(left + width * 0.1, cy + height * 0.08 + drift + verticalOffset);
    ctx.bezierCurveTo(
      cx - width * 0.12,
      cy + height * 0.34 + swing + verticalOffset,
      cx + width * 0.12,
      cy - height * 0.36 - swing + verticalOffset,
      left + width * 0.9,
      cy - height * 0.06 - drift + verticalOffset,
    );
    ctx.strokeStyle =
      index === 0
        ? 'rgba(190, 245, 255, 0.42)'
        : index === 1
          ? 'rgba(170, 15, 228, 0.3)'
          : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = Math.max(1.4, height * 0.06);
    ctx.stroke();
  }

  // Curved refraction lens near the bottom.
  ctx.beginPath();
  ctx.ellipse(
    cx - width * 0.03,
    cy + height * 0.19,
    width * 0.32,
    height * 0.2,
    Math.sin(timeSeconds * 0.35) * 0.12,
    0.12 * Math.PI,
    0.88 * Math.PI,
  );
  ctx.strokeStyle = 'rgba(190, 245, 255, 0.36)';
  ctx.lineWidth = Math.max(1.2, height * 0.045);
  ctx.stroke();

  if ('filter' in ctx) {
    ctx.filter = 'none';
  }

  // Bottom caustic pool, as if light gathered through the glass.
  const poolX = cx - width * 0.05;
  const poolY = cy + height * 0.28;
  const poolRadius = Math.max(width * 0.24, height * 0.36);
  const pool = ctx.createRadialGradient(poolX, poolY, 0, poolX, poolY, poolRadius);
  pool.addColorStop(0, 'rgba(185, 245, 255, 0.58)');
  pool.addColorStop(0.48, 'rgba(74, 212, 255, 0.2)');
  pool.addColorStop(1, 'rgba(74, 212, 255, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(left, top, width, height);

  ctx.restore();
}

function drawGlossSweep(
  ctx: CanvasRenderingContext2D,
  cy: number,
  left: number,
  top: number,
  width: number,
  height: number,
  timeMs: number,
): void {
  const progress =
    (((timeMs % SWEEP_PERIOD_MS) + SWEEP_PERIOD_MS) % SWEEP_PERIOD_MS) / SWEEP_PERIOD_MS;
  const bandWidth = Math.max(height * 0.55, 20);
  const sweepX = left - bandWidth + progress * (width + bandWidth * 2);
  const sweep = ctx.createLinearGradient(
    sweepX - bandWidth,
    cy - height * 0.5,
    sweepX + bandWidth,
    cy + height * 0.5,
  );
  sweep.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sweep.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
  sweep.addColorStop(0.5, 'rgba(255, 255, 255, 0.3)');
  sweep.addColorStop(0.55, 'rgba(255, 255, 255, 0.08)');
  sweep.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = sweep;
  ctx.fillRect(left, top, width, height);
  ctx.restore();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  timeSeconds: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  for (const particle of PARTICLES) {
    const driftX = Math.sin(timeSeconds * particle.speed * 0.7 + particle.phase) * width * 0.04;
    const driftY =
      Math.cos(timeSeconds * particle.speed * 0.9 + particle.phase * 1.3) * height * 0.08;
    const px = cx + particle.x * width + driftX;
    const py = cy + particle.y * height + driftY;
    const twinkle = 0.5 + 0.4 * Math.sin(timeSeconds * particle.speed * 1.6 + particle.phase);
    const radius = particle.size * (height / 45.1);
    const glow = ctx.createRadialGradient(px, py, 0, px, py, radius * 3.4);
    glow.addColorStop(0, `rgba(255, 255, 255, ${(0.92 * twinkle).toFixed(3)})`);
    glow.addColorStop(0.35, `rgba(190, 240, 255, ${(0.46 * twinkle).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(74, 212, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, radius * 3.4, 0, TAU);
    ctx.fill();

    if (particle.ring) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.38 * twinkle).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.7, radius * 0.42);
      ctx.beginPath();
      ctx.arc(px, py, radius * 1.45, 0, TAU);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function easeInCubic(progress: number): number {
  const p = clamp01(progress);
  return p ** 3;
}

/**
 * Soft iridescent aura behind the glass. Colors orbit the silhouette and breathe
 * with the same violet/indigo/cyan palette as the orb itself.
 */
function drawAura(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  timeSeconds: number,
  pad: number,
): void {
  const sx = Math.max(1, width / 2 + pad * 0.94);
  const sy = Math.max(1, height / 2 + pad * 0.94);
  const palette: readonly (readonly [number, number, number])[] = [
    [170, 15, 228],
    [108, 75, 255],
    [74, 212, 255],
  ];
  const pulse = 0.86 + 0.14 * Math.sin(timeSeconds * 2.1);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sx, sy);

  for (let index = 0; index < palette.length; index++) {
    const angle = timeSeconds * 0.65 + (index * TAU) / 3;
    const gx = Math.cos(angle) * 0.26;
    const gy = Math.sin(angle * 1.15) * 0.2;
    const radius = 0.74;
    const [r, g, b] = palette[index];
    const gradient = ctx.createRadialGradient(gx, gy, 0.04, gx, gy, radius);
    gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.32 * pulse).toFixed(3)})`);
    gradient.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(0.13 * pulse).toFixed(3)})`);
    gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(-1.02, -1.02, 2.04, 2.04);
  }

  ctx.restore();
}

/** Label opacity synced with the pill hold phase (visible 12%–46% of the cycle). */
function labelOpacityAt(elapsedMs: number): number {
  const phase = (((elapsedMs % LABEL_CYCLE_MS) + LABEL_CYCLE_MS) % LABEL_CYCLE_MS) / LABEL_CYCLE_MS;
  if (phase <= 0.08 || phase >= 0.58) {
    return 0;
  }
  if (phase < 0.12) {
    return easeOutCubic((phase - 0.08) / 0.04);
  }
  if (phase <= 0.46) {
    return 1;
  }
  return 1 - easeOutCubic((phase - 0.46) / 0.12);
}

function traceSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rotation: number,
): void {
  const outer = size * 0.5;
  const inner = size * 0.15;
  ctx.beginPath();
  for (let index = 0; index < 8; index++) {
    const angle = rotation - Math.PI / 2 + (index * Math.PI) / 4;
    const radius = index % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
}

function drawOrbLabel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  timeMs: number,
  timeSeconds: number,
  exit: number,
): void {
  if (exit >= 0.3) {
    return;
  }
  const labelAlpha = labelOpacityAt(timeMs) * (1 - clamp01(exit / 0.3));
  if (labelAlpha <= 0.01) {
    return;
  }

  const fontSize = Math.max(11.5, height * 0.285);
  const text = 'IA';
  const textFont = `600 ${fontSize.toFixed(2)}px Poppins, system-ui, -apple-system, sans-serif`;
  ctx.save();
  ctx.globalAlpha = ctx.globalAlpha * labelAlpha;
  ctx.font = textFont;

  const textWidth = ctx.measureText(text).width;
  const sparkleSize = fontSize * 0.95;
  const gap = fontSize * 0.24;
  const contentWidth = sparkleSize + gap + textWidth;
  // Shift the compact group slightly left so the heavier "IA" sits optically centered.
  const groupShift = fontSize * 0.34;
  const contentCenterX = cx - groupShift;
  const glowHalfWidth = Math.min(width * 0.42, contentWidth / 2 + fontSize * 0.95);
  const glowHalfHeight = height * 0.34;

  // Soft violet-tinted glass smudge behind the icon + text (borderless).
  ctx.save();
  ctx.translate(contentCenterX, cy);
  ctx.scale(Math.max(1, glowHalfWidth), Math.max(1, glowHalfHeight));
  const backdrop = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
  backdrop.addColorStop(0, 'rgba(58, 20, 88, 0.56)');
  backdrop.addColorStop(0.5, 'rgba(64, 24, 102, 0.4)');
  backdrop.addColorStop(0.78, 'rgba(72, 34, 138, 0.16)');
  backdrop.addColorStop(1, 'rgba(72, 34, 138, 0)');
  ctx.fillStyle = backdrop;
  ctx.fillRect(-1.05, -1.05, 2.1, 2.1);
  ctx.restore();

  const startX = contentCenterX - contentWidth / 2;
  // Nudge only the sparkle slightly right, keeping the IA text position fixed.
  const iconCx = startX + sparkleSize / 2 + fontSize * 0.13;
  const textX = startX + sparkleSize + gap;
  const pulse = 0.88 + 0.12 * Math.sin(timeSeconds * 3.1);

  // Sparkle icon with soft glow, gently rotating and breathing.
  const iconGlow = ctx.createRadialGradient(iconCx, cy, 0, iconCx, cy, sparkleSize * 0.85);
  iconGlow.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
  iconGlow.addColorStop(0.45, 'rgba(190, 240, 255, 0.16)');
  iconGlow.addColorStop(1, 'rgba(74, 212, 255, 0)');
  ctx.fillStyle = iconGlow;
  ctx.beginPath();
  ctx.arc(iconCx, cy, sparkleSize * 0.85, 0, TAU);
  ctx.fill();

  traceSparkle(ctx, iconCx, cy, sparkleSize * pulse, timeSeconds * 0.55);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(170, 15, 228, 0.55)';
  ctx.shadowBlur = sparkleSize * 0.35;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Crisp "IA" label.
  ctx.font = textFont;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(46, 16, 78, 0.88)';
  ctx.shadowBlur = fontSize * 0.35;
  ctx.shadowOffsetY = 1;
  ctx.fillText(text, textX, cy + fontSize * 0.04);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.restore();
}

/**
 * Paints one frame of the translation orb into a DPR-scaled canvas whose CSS box
 * includes `ORB_CANVAS_PAD` CSS pixels on every side. The orb stays right-aligned
 * inside the padded box so it lines up with the DOM label and fallback CSS orb.
 */
export function drawTranslationOrb(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  elapsedMs: number,
  reducedMotion = false,
  state: OrbRenderState = {},
): void {
  if (canvasWidth <= 0 || canvasHeight <= 0) {
    return;
  }

  const pad = ORB_CANVAS_PAD;
  const containerHeight = Math.max(1, canvasHeight - pad * 2);
  const orbSize = containerHeight;
  const time = reducedMotion ? 0 : elapsedMs;
  const entry = reducedMotion ? 1 : clamp01(state.entryProgress ?? 1);
  const exit = reducedMotion ? 0 : clamp01(state.exitProgress ?? 0);

  // Enter from a small spark with elastic overshoot; leave by shrinking/fading
  // out as particles and aura dissipate. The shape stays a sphere.
  const entryScale = 0.22 + 0.78 * easeOutBack(entry);
  const exitScale = 1 - 0.3 * easeOutCubic(exit);
  const scale = entryScale * exitScale;
  const alpha = clamp01(entry / 0.4) * (1 - easeInCubic(clamp01((exit - 0.12) / 0.88)));
  if (alpha <= 0.002) {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    return;
  }

  const width = Math.max(2, orbSize * scale);
  const height = width;
  const expansion = 0;
  const timeSeconds = time / 1000;
  const cx = canvasWidth - pad - width / 2;
  const cy = canvasHeight / 2;
  const left = cx - width / 2;
  const top = cy - height / 2;
  const angle = (time / IRIDESCENCE_PERIOD_MS) * TAU;

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.save();
  ctx.globalAlpha = alpha;

  drawAura(ctx, cx, cy, width, height, timeSeconds, pad);

  // Clip to the organic silhouette.
  traceOrb(ctx, cx, cy, width, height, timeSeconds, expansion);
  ctx.save();
  ctx.clip();

  fillOrbBase(ctx, cx, cy, left, top, width, height, angle);
  drawLiquidBlobs(ctx, cx, cy, left, top, width, height, timeSeconds);
  drawCaustics(ctx, cx, cy, left, top, width, height, timeSeconds);
  drawGlossSweep(ctx, cy, left, top, width, height, time);
  drawParticles(ctx, cx, cy, width, height, timeSeconds);

  // Shape-following vignette gives volume and darker glass edges.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(Math.max(1, width / 2), Math.max(1, height / 2));
  const vignette = ctx.createRadialGradient(0, -0.08, 0.15, 0, 0, 1.06);
  vignette.addColorStop(0, 'rgba(20, 12, 28, 0)');
  vignette.addColorStop(0.68, 'rgba(20, 12, 28, 0.05)');
  vignette.addColorStop(1, 'rgba(20, 12, 28, 0.52)');
  ctx.fillStyle = vignette;
  ctx.fillRect(-1.15, -1.15, 2.3, 2.3);
  ctx.restore();

  // Top sheen and bottom depth keep the body reading as 3D glass.
  const sheen = ctx.createLinearGradient(0, top, 0, top + height * 0.54);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, width, height);

  const depth = ctx.createLinearGradient(0, top + height * 0.55, 0, top + height);
  depth.addColorStop(0, 'rgba(30, 22, 36, 0)');
  depth.addColorStop(1, 'rgba(30, 22, 36, 0.4)');
  ctx.fillStyle = depth;
  ctx.fillRect(left, top, width, height);

  // Specular highlight stays anchored near the left cap.
  const specX = left + height * 0.4;
  const specY = cy - height * 0.26;
  const haloRadius = height * 0.52;
  const halo = ctx.createRadialGradient(specX, specY, 0, specX, specY, haloRadius);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.46)');
  halo.addColorStop(0.4, 'rgba(255, 255, 255, 0.15)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(left, top, width, height);

  const specRadius = height * 0.18;
  const spec = ctx.createRadialGradient(specX, specY, 0, specX, specY, specRadius);
  spec.addColorStop(0, 'rgba(255, 255, 255, 1)');
  spec.addColorStop(0.56, 'rgba(255, 255, 255, 0.74)');
  spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spec;
  ctx.fillRect(left, top, width, height);

  // Secondary glint near the top right for extra glassiness.
  const glintX = left + width - height * 0.34;
  const glintY = cy - height * 0.24;
  const glint = ctx.createRadialGradient(glintX, glintY, 0, glintX, glintY, height * 0.14);
  glint.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glint;
  ctx.fillRect(left, top, width, height);

  drawOrbLabel(ctx, cx, cy, width, height, time, timeSeconds, exit);

  ctx.restore();
  ctx.restore();
}
