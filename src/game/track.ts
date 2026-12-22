import type { TrackSample } from './types';

export const ROAD_HALF_WIDTH = 7.4; // 14.8m wide 3-lane elevated Tokyo expressway
export const TRACK_SEGMENTS = 640;

interface RawPoint {
  x: number;
  y: number;
  z: number;
}

function buildClosedTrackPoints(): { points: RawPoint[]; cumLen: number[]; totalLen: number } {
  const raw: RawPoint[] = [];
  const count = TRACK_SEGMENTS;
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    // Long sweeping elevated Tokyo expressway loop (~2900m perimeter) with flowing S-bends and gentle elevation
    const radiusX = (430 + 68 * Math.sin(t * 2 + 0.4) + 34 * Math.cos(t * 3 - 0.5)) * 1.18;
    const radiusZ = (390 + 60 * Math.cos(t * 2 - 0.6) - 42 * Math.sin(t * 4)) * 1.18;
    const x = Math.cos(t) * radiusX;
    const z = Math.sin(t) * radiusZ;
    // Rolling elevated highway grades above the dark bay floor
    const y = 3.2 * Math.sin(t * 2) + 2.1 * Math.cos(t * 5 + 0.8);
    raw.push({ x, y, z });
  }

  const cumLen: number[] = [0];
  let total = 0;
  for (let i = 1; i <= count; i++) {
    const a = raw[i - 1];
    const b = raw[i % count];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    total += Math.hypot(dx, dy, dz);
    cumLen.push(total);
  }
  return { points: raw, cumLen, totalLen: total };
}

const TRACK_DATA = buildClosedTrackPoints();

export const TRACK_LENGTH = TRACK_DATA.totalLen;

export function wrapS(s: number): number {
  const m = s % TRACK_LENGTH;
  return m < 0 ? m + TRACK_LENGTH : m;
}

export function shortestTrackDelta(fromS: number, toS: number): number {
  let diff = wrapS(toS) - wrapS(fromS);
  if (diff > TRACK_LENGTH * 0.5) diff -= TRACK_LENGTH;
  if (diff < -TRACK_LENGTH * 0.5) diff += TRACK_LENGTH;
  return diff;
}

function getRawPointAtS(s: number): RawPoint {
  const ws = wrapS(s);
  const { cumLen, points } = TRACK_DATA;
  // Binary search segment
  let lo = 0;
  let hi = TRACK_SEGMENTS;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumLen[mid] <= ws) lo = mid;
    else hi = mid;
  }
  const s0 = cumLen[lo];
  const s1 = cumLen[lo + 1];
  const alpha = s1 > s0 ? (ws - s0) / (s1 - s0) : 0;
  const p0 = points[lo % TRACK_SEGMENTS];
  const p1 = points[(lo + 1) % TRACK_SEGMENTS];
  return {
    x: p0.x + (p1.x - p0.x) * alpha,
    y: p0.y + (p1.y - p0.y) * alpha,
    z: p0.z + (p1.z - p0.z) * alpha,
  };
}

export function sampleTrack(s: number): TrackSample {
  const ws = wrapS(s);
  const eps = 2.5;
  const p = getRawPointAtS(ws);
  const pPrev = getRawPointAtS(ws - eps);
  const pNext = getRawPointAtS(ws + eps);

  let tx = pNext.x - pPrev.x;
  let ty = pNext.y - pPrev.y;
  let tz = pNext.z - pPrev.z;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;

  // Right vector on XZ plane: cross(tangent, up(0,1,0)) = (-tz, 0, tx)
  let rx = -tz;
  let rz = tx;
  const rLen = Math.hypot(rx, rz) || 1;
  rx /= rLen;
  rz /= rLen;

  // Curvature estimate from heading change
  const ax = p.x - pPrev.x;
  const az = p.z - pPrev.z;
  const bx = pNext.x - p.x;
  const bz = pNext.z - p.z;
  const crossY = ax * bz - az * bx;
  const denom = (Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1;
  const curvature = crossY / denom;

  // Two eerie overpass/tunnel stretches along the loop
  const frac = ws / TRACK_LENGTH;
  const isTunnel = (frac > 0.24 && frac < 0.31) || (frac > 0.71 && frac < 0.78);

  return {
    s: ws,
    x: p.x,
    y: p.y,
    z: p.z,
    tx,
    ty,
    tz,
    rx,
    rz,
    curvature,
    isTunnel,
  };
}

export function trackToWorld(s: number, d: number, heightOffset = 0): { x: number; y: number; z: number; sample: TrackSample } {
  const sample = sampleTrack(s);
  return {
    x: sample.x + sample.rx * d,
    y: sample.y + heightOffset,
    z: sample.z + sample.rz * d,
    sample,
  };
}
