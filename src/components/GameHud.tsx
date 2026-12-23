import React, { useMemo, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  RotateCcw,
  ShieldAlert,
  Crosshair,
  Flame,
  Sun,
  Settings,
  SlidersHorizontal,
  Eye,
  Car,
  CornerUpLeft,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { TRACK_LENGTH, sampleTrack } from '../game/track';
import type { CameraViewMode, HudSnapshot, WeaponId } from '../game/types';
import { type ControlId, type ControlLayoutMap } from './controlLayout';
import { useIsTouchMobile } from './useIsTouchMobile';

export type TouchControlKey = 'throttle' | 'brake' | 'left' | 'right' | 'nitro' | 'fire';

interface GameHudProps {
  hud: HudSnapshot;
  cameraMode: CameraViewMode;
  controlLayout: ControlLayoutMap;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenControls: () => void;
  onOpenSettings: () => void;
  onToggleCamera: () => void;
  onManualReset: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onSelectWeapon: (w: WeaponId) => void;
  onPulse: () => void;
  onSideswipe: (dir: -1 | 1) => void;
  onTouchControl: (key: TouchControlKey, active: boolean) => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const tenthsTotal = Math.floor(safe * 10 + 1e-6);
  const mins = Math.floor(tenthsTotal / 600);
  const seconds = Math.floor((tenthsTotal % 600) / 10);
  const tenths = tenthsTotal % 10;
  return `${mins}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export function GameHud({
  hud,
  cameraMode,
  controlLayout,
  isFullscreen,
  onToggleFullscreen,
  onOpenControls,
  onOpenSettings,
  onToggleCamera,
  onManualReset,
  onToggleMute,
  onTogglePause,
  onRestart,
  onSelectWeapon,
  onPulse,
  onSideswipe,
  onTouchControl,
}: GameHudProps) {
  const [pressed, setPressed] = useState<Partial<Record<TouchControlKey, boolean>>>({});
  const { isMobileTouch } = useIsTouchMobile();

  const minimapPath = useMemo(() => {
    const pts: Array<{ x: number; z: number }> = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i <= 72; i++) {
      const sm = sampleTrack((i / 72) * TRACK_LENGTH);
      pts.push({ x: sm.x, z: sm.z });
      if (sm.x < minX) minX = sm.x;
      if (sm.x > maxX) maxX = sm.x;
      if (sm.z < minZ) minZ = sm.z;
      if (sm.z > maxZ) maxZ = sm.z;
    }
    const pad = 10;
    const span = Math.max(maxX - minX, maxZ - minZ) || 1;
    const toSvg = (x: number, z: number) => ({
      sx: pad + ((x - minX) / span) * (100 - pad * 2),
      sy: pad + ((z - minZ) / span) * (100 - pad * 2),
    });
    const d =
      pts
        .map((p, i) => {
          const { sx, sy } = toSvg(p.x, p.z);
          return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
        })
        .join(' ') + ' Z';
    return { d, toSvg };
  }, []);

  if (hud.phase !== 'playing' && hud.phase !== 'paused') {
    return null;
  }

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const hpDanger = hpPct <= 35;
  const vignetteAlpha = Math.min(
    0.78,
    0.08 + hud.damageFlash * 0.5 + hud.heartbeat * 0.25 + (hpDanger ? 0.16 : 0)
  );

  const speedRatio = Math.min(1, hud.speedKmh / 260);
  const arcLen = 188;
  const arcOffset = arcLen * (1 - speedRatio);
  const nosCircum = 2 * Math.PI * 22;
  const nosOffset = nosCircum * (1 - hud.nitro / 100);

  const bindHold = (key: TouchControlKey) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* Synthetic QA events have no active pointer to capture. */ }
      setPressed((p) => ({ ...p, [key]: true }));
      onTouchControl(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setPressed((p) => ({ ...p, [key]: false }));
      onTouchControl(key, false);
    },
    onPointerCancel: () => {
      setPressed((p) => ({ ...p, [key]: false }));
      onTouchControl(key, false);
    },
    onPointerLeave: () => {
      setPressed((p) => ({ ...p, [key]: false }));
      onTouchControl(key, false);
    },
  });

  // The editor and live HUD share one viewport coordinate system.
  // Do not remap landscape anchors or apply a second scale here: either changes
  // the saved position/size after the user closes the editor.
  const ctrlStyle = (id: ControlId): React.CSSProperties => {
    const cfg = controlLayout[id];
    return {
      left: `${cfg.xPct}%`,
      top: `${cfg.yPct}%`,
      transform: `translate(-50%, -50%) scale(${cfg.scale})`,
      opacity: cfg.opacity,
    };
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden touch-none select-none">
      {/* Cinematic atmospheric edge vignette + crimson hurt glow */}
      <div
        className="fixed inset-0 transition-opacity duration-150"
        style={{
          background: hpDanger
            ? 'radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 44%, rgba(28,8,12,0.68) 82%, rgba(118,12,18,0.92) 100%)'
            : 'radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 44%, rgba(6,8,12,0.28) 82%, rgba(6,8,12,0.56) 100%)',
          opacity: vignetteAlpha,
        }}
      />

      {/* Water beads and short gravity trails on the windshield in driver view. */}
      {cameraMode === 'cockpit' && (
        <svg className="pointer-events-none fixed inset-0 h-full w-full windshield-rain" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="windshieldDrop" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#e8f5ff" stopOpacity="0.62" />
              <stop offset="0.42" stopColor="#8eb8d2" stopOpacity="0.20" />
              <stop offset="1" stopColor="#dceeff" stopOpacity="0.06" />
            </linearGradient>
          </defs>
          {[
            [154, 176, 5], [318, 290, 3], [492, 132, 4], [690, 245, 5],
            [856, 160, 3], [1030, 305, 4], [1210, 188, 5], [1320, 392, 3],
            [248, 540, 3], [580, 470, 4], [940, 555, 3], [1160, 660, 4],
          ].map(([x, y, radius], index) => (
            <g key={index} className="windshield-drop" style={{ animationDelay: `${index * -0.43}s` }}>
              <ellipse cx={x} cy={y} rx={radius * 0.78} ry={radius * 1.35} fill="url(#windshieldDrop)" stroke="#d9efff" strokeOpacity="0.22" strokeWidth="1" />
              <path d={`M${x - radius * 0.38} ${y - radius * 0.35} Q${x - radius * 0.12} ${y - radius * 0.9} ${x + radius * 0.18} ${y - radius * 0.55}`} fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
            </g>
          ))}
        </svg>
      )}

      {/* Cracked windshield fractures */}
      {hud.glassCracks > 0.04 && (
        <svg
          className="fixed inset-0 h-full w-full opacity-90"
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <g
            stroke="rgba(220,235,248,0.52)"
            strokeWidth="1.8"
            fill="none"
            opacity={Math.min(0.9, hud.glassCracks * 1.1)}
          >
            <path d="M980 210 L920 265 L860 250 M920 265 L905 340 L835 390 M920 265 L995 310 L1065 295" />
            <path d="M980 210 L1040 165 L1120 145 M980 210 L945 120" />
            {hud.glassCracks > 0.32 && (
              <>
                <path d="M360 310 L420 355 L495 330 M420 355 L445 430 L515 470 M420 355 L340 415" />
                <path d="M360 310 L315 245 L240 210" />
              </>
            )}
          </g>
        </svg>
      )}

      {/* Subtle organic crimson glass-edge mist on heavy damage */}
      {hud.bloodSmear > 0.18 && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-300"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(ellipse at 12% 18%, rgba(110,12,18,0.42) 0%, rgba(110,12,18,0) 42%), radial-gradient(ellipse at 88% 22%, rgba(105,10,16,0.38) 0%, rgba(105,10,16,0) 40%), radial-gradient(ellipse at 50% 98%, rgba(92,8,14,0.32) 0%, rgba(92,8,14,0) 38%)',
            opacity: Math.min(0.85, (hud.bloodSmear - 0.18) * 1.15),
          }}
        />
      )}

      {/* Minimal Center Aim Reticle */}
      <div className="fixed left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2">
        <svg width="28" height="28" viewBox="0 0 34 34" aria-hidden="true">
          <g
            stroke={hud.clingerPhase !== 'none' ? '#dc2626' : '#f1f5f9'}
            strokeWidth="1.5"
            strokeOpacity={hud.clingerPhase !== 'none' ? 0.92 : 0.65}
            fill="none"
          >
            <path d="M17 5v5M17 24v5M5 17h5M24 17h5" />
            <circle cx="17" cy="17" r="1.5" fill={hud.clingerPhase !== 'none' ? '#dc2626' : '#e2e8f0'} stroke="none" />
          </g>
        </svg>
      </div>

      {/* Top-Left: Rank, Lap & Time */}
      <div className="fixed left-3 top-2.5 sm:left-6 sm:top-4 flex items-center gap-2.5 sm:gap-5">
        <div className="flex items-baseline gap-0.5">
          <span className="font-display hud-stroke text-[38px] sm:text-[54px] font-extrabold leading-none tracking-tight text-[#f4f6fa] italic tabular-nums">
            {hud.rank}
          </span>
          <span className="font-display text-sm sm:text-lg font-semibold text-slate-400">
            /{hud.totalRacers}
          </span>
        </div>
        <div className="h-8 sm:h-10 w-px bg-white/18" />
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 font-mono-num text-[10px] sm:text-[11px] tracking-wider text-slate-200/90">
            <span className="text-amber-300 font-semibold">L{hud.lap}/{hud.totalLaps}</span>
            <span className="text-white/25">·</span>
            <span className="text-red-400">{hud.kills}毀</span>
            <span className="hidden sm:inline text-white/25">·</span>
            <span className="hidden sm:inline text-slate-300">{hud.monstersCleared}斬</span>
          </div>
          <div className="font-mono-num text-sm sm:text-xl font-bold tracking-wide text-slate-100 hud-stroke">
            {formatTime(hud.raceTime)}
          </div>
        </div>
      </div>

      {/* Top-Right: Utility Controls + Hull Integrity + Live Minimap */}
      <div className="fixed right-3 top-2.5 sm:right-6 sm:top-4 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onManualReset();
            }}
            aria-label="重置回賽道"
            title="重置回賽道 (T)"
            className="hidden sm:flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#13171d]/90 text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.65)] active:translate-y-px"
          >
            <CornerUpLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCamera();
            }}
            aria-label={cameraMode === 'chase' ? '切換駕駛座視角' : '切換車外追逐視角'}
            title={cameraMode === 'chase' ? '駕駛座視角 (V)' : '車外追逐視角 (V)'}
            className="flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#13171d]/95 text-slate-100 ring-1 ring-white/15 shadow-[0_3px_12px_rgba(0,0,0,0.7)] active:translate-y-px"
          >
            {cameraMode === 'chase' ? <Eye className="h-3.5 w-3.5" /> : <Car className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenControls();
            }}
            aria-label="按鍵設定"
            title="按鍵設定"
            className="flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#13171d]/95 text-slate-100 ring-1 ring-white/15 shadow-[0_3px_12px_rgba(0,0,0,0.7)] active:translate-y-px"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label="遊戲設定"
            title="遊戲設定"
            data-testid="settings-open"
            className="flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#13171d]/95 text-amber-300 ring-1 ring-white/15 shadow-[0_3px_12px_rgba(0,0,0,0.7)] active:translate-y-px"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullscreen();
            }}
            aria-label={isFullscreen ? '退出全螢幕' : '進入全螢幕'}
            title={isFullscreen ? '退出全螢幕' : '進入全螢幕'}
            className="hidden sm:flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#13171d]/90 text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.65)] active:translate-y-px"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? '開啟音效' : '靜音'}
            className="hidden sm:flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#13171d]/90 text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.65)] active:translate-y-px"
          >
            {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label="暫停遊戲"
            className="flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#13171d]/95 text-slate-100 ring-1 ring-white/15 shadow-[0_3px_12px_rgba(0,0,0,0.7)] active:translate-y-px"
          >
            <Pause className="h-3.5 w-3.5" />
          </button>
          {!isMobileTouch && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="重新開始"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#13171d]/90 text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.65)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-col items-end gap-0.5">
          <div className="flex items-baseline gap-1 font-mono-num text-[10px] sm:text-[11px] text-slate-300">
            <span className="text-slate-400">耐久度</span>
            <span className={hpDanger ? 'text-red-400 font-bold' : 'text-slate-100 font-bold'}>
              {hud.hp}%
            </span>
          </div>
          <div className="h-1.5 w-20 sm:w-32 overflow-hidden rounded-sm bg-black/55">
            <div
              className={`h-full transition-all duration-150 ${hpDanger ? 'bg-red-500' : 'bg-slate-200'}`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        <svg width={isMobileTouch ? 88 : 64} height={isMobileTouch ? 88 : 64} viewBox="0 0 100 100" className="opacity-90 rounded-lg bg-[#070b12]/65 p-1 ring-1 ring-white/20" aria-label="賽道地圖">
            <path d={minimapPath.d} fill="none" stroke="rgba(226,232,240,0.34)" strokeWidth="4.5" strokeLinejoin="round" />
            <path d={minimapPath.d} fill="none" stroke="rgba(245,158,11,0.45)" strokeWidth="1.2" strokeDasharray="4 4" />
            {hud.rivalsStatus.map((rv) => {
              if (!rv.alive) return null;
              const rs = sampleTrack(hud.playerS + rv.relativeS);
              const pt = minimapPath.toSvg(rs.x, rs.z);
              return <circle key={rv.id} cx={pt.sx} cy={pt.sy} r="3.2" fill="#ef4444" />;
            })}
            {(() => {
              const ps = sampleTrack(hud.playerS);
              const pt = minimapPath.toSvg(ps.x, ps.z);
              return <circle cx={pt.sx} cy={pt.sy} r="4.2" fill="#fbbf24" stroke="#0b1016" strokeWidth="1.4" />;
            })()}
          </svg>
      </div>

      {/* Crash Auto-Reset Recovery Indicator */}
      {hud.resetting && (
        <div className="fixed left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-2">
          <div className="border-b-2 border-amber-400 bg-[#0d1117]/92 px-4 py-1.5 text-xs sm:text-sm font-bold tracking-[0.18em] text-amber-200 whitespace-nowrap">
            撞牆失控 · 重置回賽道...
          </div>
          <div className="h-1 w-40 overflow-hidden bg-white/15">
            <div className="h-full w-2/3 animate-pulse bg-amber-400" />
          </div>
        </div>
      )}

      {/* Transient Warning Banner */}
      {(hud.eventBanner || hud.clingerPhase !== 'none') && !hud.resetting && (
        <div className="fixed left-1/2 top-[112px] sm:top-[110px] -translate-x-1/2 flex flex-col items-center">
          {hud.clingerPhase !== 'none' ? (
            <div className="flex items-center gap-1.5 border-b-2 border-red-600 bg-[#140507]/94 px-3 py-1 text-[11px] sm:text-xs font-bold tracking-wider text-red-100 whitespace-nowrap">
              <ShieldAlert className="h-3.5 w-3.5 text-red-500" />
              <span>
                {hud.clingerPhase === 'approaching' ? '異形撲窗 — 開火！' : '怪物抓窗 — 開火或甩尾！'}
              </span>
              <span className="font-mono-num text-red-300">{Math.round(hud.clingerHpPct * 100)}%</span>
            </div>
          ) : hud.eventBanner ? (
            <div
              className={`border-b-2 px-3 py-1 text-[11px] sm:text-xs font-bold tracking-wider whitespace-nowrap ${
                hud.eventBanner.tone === 'danger'
                  ? 'border-red-600 bg-[#160709]/92 text-red-100'
                  : hud.eventBanner.tone === 'amber'
                    ? 'border-amber-400 bg-[#161106]/92 text-amber-100'
                    : 'border-slate-200 bg-[#0d1216]/92 text-slate-100'
              }`}
            >
              {hud.eventBanner.text}
            </div>
          ) : null}
        </div>
      )}

      {/* === DESKTOP BOTTOM HUD (Only rendered on non-touch desktop!) === */}
      {!isMobileTouch && (
        <>
          <div className="flex fixed bottom-4 left-6 items-end gap-4">
            <div className="relative h-[96px] w-[142px]">
              <svg viewBox="0 0 160 108" className="h-full w-full overflow-visible" aria-hidden="true">
                <path d="M20 96 A 60 60 0 1 1 140 96" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="6" strokeLinecap="round" />
                <path
                  d="M20 96 A 60 60 0 1 1 140 96"
                  fill="none"
                  stroke={hud.nitroActive ? '#f59e0b' : speedRatio > 0.78 ? '#dc2626' : '#f1f5f9'}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={arcLen}
                  strokeDashoffset={arcOffset}
                />
              </svg>
              <div className="absolute inset-x-0 bottom-1.5 flex flex-col items-center leading-none">
                <span className="font-display hud-stroke text-[42px] font-extrabold text-[#f8fafc] italic tabular-nums">
                  {hud.speedKmh}
                </span>
                <span className="font-mono-num text-[10px] font-semibold tracking-[0.22em] text-slate-300">
                  KM/H
                </span>
              </div>
            </div>
            <div className="mb-2 flex flex-col gap-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between font-mono-num text-[10px] text-slate-300 w-24">
                  <span>NOS</span>
                  <span className={hud.nitroActive ? 'text-amber-300' : 'text-sky-300'}>{hud.nitro}</span>
                </div>
                <div className="h-1 w-24 overflow-hidden bg-white/15">
                  <div className={`h-full ${hud.nitroActive ? 'bg-amber-400' : 'bg-sky-400'}`} style={{ width: `${hud.nitro}%` }} />
                </div>
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between font-mono-num text-[10px] text-slate-300 w-24">
                  <span>車燈</span>
                  <span className={hud.headlightPower < 0.45 ? 'text-red-400' : 'text-slate-200'}>
                    {Math.round(hud.headlightPower * 100)}%
                  </span>
                </div>
                <div className="h-1 w-24 overflow-hidden bg-white/15">
                  <div className={`h-full ${hud.headlightPower < 0.45 ? 'bg-red-500' : 'bg-amber-200'}`} style={{ width: `${Math.round(hud.headlightPower * 100)}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex fixed bottom-5 right-6 flex-col items-end gap-2">
            <div className="flex items-center gap-5">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => { e.currentTarget.blur(); onSelectWeapon('shotgun'); }}
                className={`flex flex-col items-end border-b-2 pb-1 cursor-pointer ${
                  hud.weapon === 'shotgun' ? 'border-slate-100 text-white' : 'border-white/15 text-slate-500'
                }`}
              >
                <span className="font-mono-num text-[10px] tracking-widest">[1] 12G 霰彈</span>
                <span className="font-display text-2xl font-bold leading-tight tabular-nums hud-stroke">
                  {hud.shotgunAmmo}<span className="text-xs text-slate-400">/{hud.shotgunMaxAmmo}</span>
                </span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => { e.currentTarget.blur(); onSelectWeapon('mg'); }}
                className={`flex flex-col items-end border-b-2 pb-1 cursor-pointer ${
                  hud.weapon === 'mg' ? 'border-slate-100 text-white' : 'border-white/15 text-slate-500'
                }`}
              >
                <span className="font-mono-num text-[10px] tracking-widest">[2] 機槍</span>
                <span className="font-display text-2xl font-bold leading-tight tabular-nums hud-stroke">
                  {hud.mgAmmo}<span className="text-xs text-slate-400">/{hud.mgMaxAmmo}</span>
                </span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* === FORCED MOBILE TOUCH HARDWARE CONTROLS (Portrait AND Landscape!) === */}
      {isMobileTouch && (
        <>
          {/* Bottom-Center Digital Cluster Speed Readout */}
          <div
            data-testid="mobile-touch-hud"
            className="fixed bottom-2.5 left-1/2 -translate-x-1/2 flex flex-col items-center leading-none"
          >
            <span className="font-display hud-stroke text-[26px] font-extrabold text-[#f8fafc] italic tabular-nums">
              {hud.speedKmh}
            </span>
            <span className="font-mono-num text-[9px] tracking-[0.2em] text-slate-400">KM/H</span>
          </div>

          {/* Sideswipe Bumper Paddles */}
          <button
            type="button"
            aria-label="向左側撞"
            onClick={() => onSideswipe(-1)}
            style={ctrlStyle('sideswipeL')}
            className="pointer-events-auto fixed flex h-11 w-[68px] items-center justify-center rounded-sm bg-gradient-to-b from-[#2f353d] to-[#171b20] text-[10px] font-bold tracking-wider text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_3px_8px_rgba(0,0,0,0.75)] active:brightness-125"
          >
            ◂ 側撞
          </button>
          <button
            type="button"
            aria-label="向右側撞"
            onClick={() => onSideswipe(1)}
            style={ctrlStyle('sideswipeR')}
            className="pointer-events-auto fixed flex h-11 w-[68px] items-center justify-center rounded-sm bg-gradient-to-b from-[#2f353d] to-[#171b20] text-[10px] font-bold tracking-wider text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_3px_8px_rgba(0,0,0,0.75)] active:brightness-125"
          >
            側撞 ▸
          </button>

          {/* Directional Steering Pads */}
          <button
            type="button"
            aria-label="左轉"
            aria-pressed={Boolean(pressed.left)}
            {...bindHold('left')}
            style={ctrlStyle('left')}
            className={`pointer-events-auto fixed flex h-[68px] w-[64px] items-center justify-center rounded-l-xl rounded-r-md bg-gradient-to-b from-[#262b33] to-[#101317] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_6px_16px_rgba(0,0,0,0.85)] transition-[filter] duration-75 ${
              pressed.left ? 'brightness-135' : ''
            }`}
          >
            <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
              <path d="M23 7 L11 18 L23 29" fill="none" stroke={pressed.left ? '#f8fafc' : '#cbd5e1'} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className={`absolute bottom-1.5 h-0.5 w-6 rounded-full ${pressed.left ? 'bg-amber-400' : 'bg-white/18'}`} />
          </button>

          <button
            type="button"
            aria-label="右轉"
            aria-pressed={Boolean(pressed.right)}
            {...bindHold('right')}
            style={ctrlStyle('right')}
            className={`pointer-events-auto fixed flex h-[68px] w-[64px] items-center justify-center rounded-r-xl rounded-l-md bg-gradient-to-b from-[#262b33] to-[#101317] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_6px_16px_rgba(0,0,0,0.85)] transition-[filter] duration-75 ${
              pressed.right ? 'brightness-135' : ''
            }`}
          >
            <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
              <path d="M13 7 L25 18 L13 29" fill="none" stroke={pressed.right ? '#f8fafc' : '#cbd5e1'} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className={`absolute bottom-1.5 h-0.5 w-6 rounded-full ${pressed.right ? 'bg-amber-400' : 'bg-white/18'}`} />
          </button>

          {/* High-beam pulse switch */}
          <button
            type="button"
            aria-label="雨刷強光"
            disabled={hud.pulseCooldownPct > 0.02}
            onClick={onPulse}
            style={ctrlStyle('pulse')}
            className={`pointer-events-auto fixed flex h-11 w-11 items-center justify-center rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_3px_10px_rgba(0,0,0,0.8)] ${
              hud.pulseCooldownPct > 0.02
                ? 'bg-[#171a1f] text-slate-600'
                : 'bg-gradient-to-b from-[#2f3640] to-[#14171c] text-amber-200 active:brightness-125'
            }`}
          >
            <Sun className="h-5 w-5" />
          </button>

          {/* Weapon selector chip */}
          <button
            type="button"
            aria-label="切換武器"
            onClick={() => onSelectWeapon(hud.weapon === 'shotgun' ? 'mg' : 'shotgun')}
            style={ctrlStyle('weapon')}
            className="pointer-events-auto fixed flex h-11 min-w-[52px] items-center gap-1.5 rounded-sm bg-gradient-to-b from-[#2c3138] to-[#13161a] px-2.5 font-mono-num text-[11px] font-bold text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_3px_10px_rgba(0,0,0,0.8)] active:brightness-125"
          >
            <span className="text-slate-400">{hud.weapon === 'shotgun' ? '12G' : 'MG'}</span>
            <span>{hud.weapon === 'shotgun' ? hud.shotgunAmmo : hud.mgAmmo}</span>
          </button>

          {/* NOS Dial Switch with live SVG ring */}
          <button
            type="button"
            aria-label="氮氣"
            aria-pressed={Boolean(pressed.nitro)}
            {...bindHold('nitro')}
            style={ctrlStyle('nitro')}
            className={`pointer-events-auto fixed flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#20262e] to-[#0e1217] shadow-[0_4px_12px_rgba(0,0,0,0.85)] transition-[filter] duration-75 ${
              pressed.nitro ? 'brightness-135' : ''
            }`}
          >
            <svg width="52" height="52" viewBox="0 0 52 52" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="26" cy="26" r="22" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3" />
              <circle
                cx="26"
                cy="26"
                r="22"
                fill="none"
                stroke={hud.nitroActive ? '#f59e0b' : '#38bdf8'}
                strokeWidth="3"
                strokeDasharray={nosCircum}
                strokeDashoffset={nosOffset}
              />
            </svg>
            <Flame className={`h-4 w-4 ${hud.nitroActive ? 'text-amber-300' : 'text-sky-300'}`} />
          </button>

          {/* Tactile Crimson Hardware Gun Trigger */}
          <button
            type="button"
            aria-label="開火"
            aria-pressed={Boolean(pressed.fire)}
            {...bindHold('fire')}
            style={ctrlStyle('fire')}
            className={`pointer-events-auto fixed flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#7c1419] to-[#3f090c] text-red-100 shadow-[inset_0_1px_0_rgba(255,180,180,0.32),0_4px_14px_rgba(0,0,0,0.88)] transition-[filter] duration-75 ${
              pressed.fire ? 'brightness-135' : ''
            }`}
          >
            <Crosshair className="h-6 w-6" />
          </button>

          {/* Ribbed Automotive Brake Pedal */}
          <button
            type="button"
            aria-label="煞車"
            aria-pressed={Boolean(pressed.brake)}
            {...bindHold('brake')}
            style={ctrlStyle('brake')}
            className={`pointer-events-auto fixed h-[60px] w-[56px] rounded-md bg-gradient-to-b from-[#3d424a] via-[#1c1f24] to-[#0d0f12] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_18px_rgba(0,0,0,0.9)] transition-[filter] duration-75 ${
              pressed.brake ? 'brightness-125' : ''
            }`}
          >
            <span className={`block h-1 w-full rounded-t-sm ${pressed.brake ? 'bg-red-500' : 'bg-[#2a2e34]'}`} />
            <div className="mt-1.5 flex flex-col gap-1.5 px-1.5">
              <div className="h-2 rounded-[1px] bg-[#0a0c0e] shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)]" />
              <div className="h-2 rounded-[1px] bg-[#0a0c0e] shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)]" />
              <div className="h-2 rounded-[1px] bg-[#0a0c0e] shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)]" />
              <div className="h-2 rounded-[1px] bg-[#0a0c0e] shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)]" />
            </div>
            <span className="absolute bottom-1 left-1.5 h-1.5 w-1.5 rounded-full bg-[#646b75]" />
            <span className="absolute bottom-1 right-1.5 h-1.5 w-1.5 rounded-full bg-[#646b75]" />
          </button>

          {/* Tall Slotted Machined-Aluminum Accelerator (GAS) Pedal */}
          <button
            type="button"
            aria-label="加速油門"
            aria-pressed={Boolean(pressed.throttle)}
            {...bindHold('throttle')}
            style={ctrlStyle('gas')}
            className={`pointer-events-auto fixed h-[88px] w-[54px] rounded-t-lg rounded-b-md bg-gradient-to-b from-[#666e7a] via-[#323842] to-[#14171c] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_22px_rgba(0,0,0,0.92)] transition-[filter] duration-75 ${
              pressed.throttle ? 'brightness-125' : ''
            }`}
          >
            <span className={`block h-1.5 w-full rounded-t-sm ${pressed.throttle ? 'bg-amber-400' : 'bg-[#2a2f36]'}`} />
            <div className="mt-1.5 flex flex-col gap-1.5 px-2">
              <div className="h-2.5 rounded-full bg-[#090b0d] shadow-[inset_0_1px_2px_rgba(0,0,0,0.95)]" />
              <div className="h-2.5 rounded-full bg-[#090b0d] shadow-[inset_0_1px_2px_rgba(0,0,0,0.95)]" />
              <div className="h-2.5 rounded-full bg-[#090b0d] shadow-[inset_0_1px_2px_rgba(0,0,0,0.95)]" />
              <div className="h-2.5 rounded-full bg-[#090b0d] shadow-[inset_0_1px_2px_rgba(0,0,0,0.95)]" />
              <div className="h-2.5 rounded-full bg-[#090b0d] shadow-[inset_0_1px_2px_rgba(0,0,0,0.95)]" />
            </div>
            <span className="absolute top-2.5 left-1.5 h-1.5 w-1.5 rounded-full bg-[#9aa3b0]" />
            <span className="absolute top-2.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#9aa3b0]" />
            <span className="absolute bottom-1.5 left-1.5 h-1.5 w-1.5 rounded-full bg-[#4c535e]" />
            <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#4c535e]" />
          </button>
        </>
      )}
    </div>
  );
}
