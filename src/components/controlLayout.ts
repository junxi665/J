export type ControlId =
  | 'left'
  | 'right'
  | 'sideswipeL'
  | 'sideswipeR'
  | 'brake'
  | 'gas'
  | 'fire'
  | 'nitro'
  | 'pulse'
  | 'weapon';

export interface ControlPlacement {
  xPct: number;
  yPct: number;
  scale: number;
  opacity: number;
}

export type ControlLayoutMap = Record<ControlId, ControlPlacement>;

export const CONTROL_META: Record<ControlId, { label: string }> = {
  left: { label: '左轉' },
  right: { label: '右轉' },
  sideswipeL: { label: '左側撞' },
  sideswipeR: { label: '右側撞' },
  brake: { label: '煞車' },
  gas: { label: '油門' },
  fire: { label: '開火' },
  nitro: { label: '氮氣' },
  pulse: { label: '強光' },
  weapon: { label: '武器' },
};

export const CONTROL_IDS: ControlId[] = [
  'left',
  'right',
  'sideswipeL',
  'sideswipeR',
  'brake',
  'gas',
  'fire',
  'nitro',
  'pulse',
  'weapon',
];

export const DEFAULT_CONTROL_LAYOUT: ControlLayoutMap = {
  sideswipeL: { xPct: 12, yPct: 73, scale: 0.96, opacity: 0.94 },
  sideswipeR: { xPct: 30, yPct: 73, scale: 0.96, opacity: 0.94 },
  left: { xPct: 13, yPct: 88, scale: 0.9, opacity: 0.92 },
  right: { xPct: 30, yPct: 88, scale: 0.9, opacity: 0.92 },
  pulse: { xPct: 49, yPct: 77, scale: 0.96, opacity: 0.94 },
  weapon: { xPct: 62.5, yPct: 77, scale: 0.96, opacity: 0.94 },
  nitro: { xPct: 76.5, yPct: 74, scale: 0.88, opacity: 0.92 },
  fire: { xPct: 90.5, yPct: 73.5, scale: 0.88, opacity: 0.92 },
  brake: { xPct: 75, yPct: 88, scale: 0.88, opacity: 0.92 },
  gas: { xPct: 90.5, yPct: 88, scale: 0.88, opacity: 0.92 },
};

const STORAGE_KEY = 'paigu_controls_v4';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function cloneLayout(layout: ControlLayoutMap): ControlLayoutMap {
  const out = {} as ControlLayoutMap;
  for (const id of CONTROL_IDS) {
    out[id] = { ...layout[id] };
  }
  return out;
}

export function loadControlLayout(): ControlLayoutMap {
  const base = cloneLayout(DEFAULT_CONTROL_LAYOUT);
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<ControlId, Partial<ControlPlacement>>>;
    for (const id of CONTROL_IDS) {
      const p = parsed[id];
      if (!p) continue;
      if (typeof p.xPct === 'number' && Number.isFinite(p.xPct)) {
        base[id].xPct = clamp(p.xPct, 6, 94);
      }
      if (typeof p.yPct === 'number' && Number.isFinite(p.yPct)) {
        base[id].yPct = clamp(p.yPct, 12, 95);
      }
      if (typeof p.scale === 'number' && Number.isFinite(p.scale)) {
        base[id].scale = clamp(p.scale, 0.6, 1.6);
      }
      if (typeof p.opacity === 'number' && Number.isFinite(p.opacity)) {
        base[id].opacity = clamp(p.opacity, 0.35, 1.0);
      }
    }
  } catch {
    return base;
  }
  return base;
}

export function saveControlLayout(layout: ControlLayoutMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // ignore storage errors
  }
}

export function resetControlLayout(): ControlLayoutMap {
  const fresh = cloneLayout(DEFAULT_CONTROL_LAYOUT);
  saveControlLayout(fresh);
  return fresh;
}
