import React, { useRef, useState } from 'react';
import { Crosshair, Flame, RotateCcw, Sun, Check, X } from 'lucide-react';
import {
  CONTROL_IDS,
  CONTROL_META,
  DEFAULT_CONTROL_LAYOUT,
  cloneLayout,
  type ControlId,
  type ControlLayoutMap,
} from './controlLayout';

interface ControlSettingsModalProps {
  initialLayout: ControlLayoutMap;
  frameRate: number;
  onFrameRateChange: (fps: number) => void;
  onSave: (layout: ControlLayoutMap) => void;
  onClose: () => void;
}

export function ControlSettingsModal({
  initialLayout,
  frameRate,
  onFrameRateChange,
  onSave,
  onClose,
}: ControlSettingsModalProps) {
  const [draft, setDraft] = useState<ControlLayoutMap>(() => cloneLayout(initialLayout));
  const [selected, setSelected] = useState<ControlId>('gas');
  const draggingRef = useRef<{
    id: ControlId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const arenaRef = useRef<HTMLDivElement | null>(null);

  const selCfg = draft[selected];

  const handlePointerDown = (id: ControlId, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = arenaRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSelected(id);
    const curX = (draft[id].xPct / 100) * rect.width;
    const curY = (draft[id].yPct / 100) * rect.height;
    draggingRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: e.clientX - rect.left - curX,
      offsetY: e.clientY - rect.top - curY,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const rect = arenaRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPct = Math.max(6, Math.min(94, ((e.clientX - rect.left - drag.offsetX) / rect.width) * 100));
    const yPct = Math.max(12, Math.min(95, ((e.clientY - rect.top - drag.offsetY) / rect.height) * 100));
    setDraft((prev) => ({
      ...prev,
      [drag.id]: {
        ...prev[drag.id],
        xPct,
        yPct,
      },
    }));
  };

  const handlePointerUp = () => {
    draggingRef.current = null;
  };

  const renderControlVisual = (id: ControlId) => {
    switch (id) {
      case 'left':
        return (
          <div className="relative flex h-[74px] w-[66px] items-center justify-center rounded-l-xl rounded-r-md bg-gradient-to-b from-[#262b33] to-[#101317] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_6px_16px_rgba(0,0,0,0.85)]">
            <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
              <path d="M23 7 L11 18 L23 29" fill="none" stroke="#cbd5e1" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="absolute bottom-1.5 h-0.5 w-6 rounded-full bg-white/18" />
          </div>
        );
      case 'right':
        return (
          <div className="relative flex h-[74px] w-[66px] items-center justify-center rounded-r-xl rounded-l-md bg-gradient-to-b from-[#262b33] to-[#101317] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_6px_16px_rgba(0,0,0,0.85)]">
            <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
              <path d="M13 7 L25 18 L13 29" fill="none" stroke="#cbd5e1" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="absolute bottom-1.5 h-0.5 w-6 rounded-full bg-white/18" />
          </div>
        );
      case 'sideswipeL':
        return (
          <div className="flex h-8 w-[64px] items-center justify-center rounded-sm bg-gradient-to-b from-[#2f353d] to-[#171b20] text-[10px] font-bold tracking-wider text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_3px_8px_rgba(0,0,0,0.75)]">
            ◂ 側撞
          </div>
        );
      case 'sideswipeR':
        return (
          <div className="flex h-8 w-[64px] items-center justify-center rounded-sm bg-gradient-to-b from-[#2f353d] to-[#171b20] text-[10px] font-bold tracking-wider text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_3px_8px_rgba(0,0,0,0.75)]">
            側撞 ▸
          </div>
        );
      case 'pulse':
        return (
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-b from-[#2f3640] to-[#14171c] text-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_3px_10px_rgba(0,0,0,0.8)]">
            <Sun className="h-4 w-4" />
          </div>
        );
      case 'weapon':
        return (
          <div className="flex h-9 items-center gap-1.5 rounded-sm bg-gradient-to-b from-[#2c3138] to-[#13161a] px-2.5 font-mono-num text-[11px] font-bold text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_3px_10px_rgba(0,0,0,0.8)]">
            <span className="text-slate-400">12G</span>
            <span>8</span>
          </div>
        );
      case 'nitro':
        return (
          <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#20262e] to-[#0e1217] shadow-[0_4px_12px_rgba(0,0,0,0.85)]">
            <svg width="52" height="52" viewBox="0 0 52 52" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="26" cy="26" r="22" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3" />
              <circle cx="26" cy="26" r="22" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="138" strokeDashoffset="34" />
            </svg>
            <Flame className="h-4 w-4 text-sky-300" />
          </div>
        );
      case 'fire':
        return (
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#7c1419] to-[#3f090c] text-red-100 shadow-[inset_0_1px_0_rgba(255,180,180,0.32),0_4px_14px_rgba(0,0,0,0.88)]">
            <Crosshair className="h-6 w-6" />
          </div>
        );
      case 'brake':
        return (
          <div className="relative h-[68px] w-[62px] rounded-md bg-gradient-to-b from-[#3d424a] via-[#1c1f24] to-[#0d0f12] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_18px_rgba(0,0,0,0.9)]">
            <span className="block h-1 w-full rounded-t-sm bg-[#2a2e34]" />
            <div className="mt-1.5 flex flex-col gap-1.5 px-1.5">
              <div className="h-2 rounded-[1px] bg-[#0a0c0e]" />
              <div className="h-2 rounded-[1px] bg-[#0a0c0e]" />
              <div className="h-2 rounded-[1px] bg-[#0a0c0e]" />
              <div className="h-2 rounded-[1px] bg-[#0a0c0e]" />
            </div>
            <span className="absolute bottom-1 left-1.5 h-1.5 w-1.5 rounded-full bg-[#646b75]" />
            <span className="absolute bottom-1 right-1.5 h-1.5 w-1.5 rounded-full bg-[#646b75]" />
          </div>
        );
      case 'gas':
        return (
          <div className="relative h-[108px] w-[58px] rounded-t-lg rounded-b-md bg-gradient-to-b from-[#666e7a] via-[#323842] to-[#14171c] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_22px_rgba(0,0,0,0.92)]">
            <span className="block h-1.5 w-full rounded-t-sm bg-[#2a2f36]" />
            <div className="mt-2 flex flex-col gap-2 px-2">
              <div className="h-2.5 rounded-full bg-[#090b0d]" />
              <div className="h-2.5 rounded-full bg-[#090b0d]" />
              <div className="h-2.5 rounded-full bg-[#090b0d]" />
              <div className="h-2.5 rounded-full bg-[#090b0d]" />
              <div className="h-2.5 rounded-full bg-[#090b0d]" />
            </div>
            <span className="absolute top-2.5 left-1.5 h-1.5 w-1.5 rounded-full bg-[#9aa3b0]" />
            <span className="absolute top-2.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#9aa3b0]" />
            <span className="absolute bottom-1.5 left-1.5 h-1.5 w-1.5 rounded-full bg-[#4c535e]" />
            <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#4c535e]" />
          </div>
        );
    }
  };

  return (
    <div
      ref={arenaRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="fixed inset-0 z-50 overflow-hidden bg-[#06090d] touch-none select-none"
      style={{
        backgroundImage:
          'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
        backgroundSize: '36px 36px',
      }}
    >
      {/* Top Toolbar: Selected Control Sliders & Actions */}
      <div className="absolute inset-x-0 top-0 z-20 border-b border-white/15 bg-[#0c1118]/96 px-3.5 py-3 sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wider text-slate-100 whitespace-nowrap">
                自訂觸控按鍵
              </h2>
              <p className="text-[11px] text-slate-400 whitespace-nowrap">
                拖曳調整位置 · 選取：
                <span className="font-bold text-amber-300">{CONTROL_META[selected].label}</span>
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setDraft(cloneLayout(DEFAULT_CONTROL_LAYOUT))}
                className="flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                重置
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5 shrink-0" />
                取消
              </button>
              <button
                type="button"
                onClick={() => onSave(draft)}
                className="flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 bg-amber-500 px-3 py-1.5 text-xs font-bold text-[#0a0d12] hover:bg-amber-400"
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                儲存
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-white/10 py-2">
            <div>
              <p className="text-xs font-bold tracking-wider text-slate-100">畫面更新率</p>
              <p className="text-[10px] text-slate-500">較低數值可降低手機負載與發熱</p>
            </div>
            <div className="flex items-center gap-1.5">
              {[30, 60, 90, 120].map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => onFrameRateChange(fps)}
                  aria-pressed={frameRate === fps}
                  className={`min-w-12 border px-2.5 py-2 text-xs font-mono-num font-bold transition-colors ${
                    frameRate === fps
                      ? 'border-amber-400 bg-amber-400 text-[#0a0d12]'
                      : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {fps}
                </button>
              ))}
              <span className="text-[10px] text-slate-500">FPS</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-0.5">
            <label className="flex items-center gap-2.5 text-xs text-slate-300">
              <span className="w-10 shrink-0 text-slate-400">大小</span>
              <input
                type="range"
                min="0.6"
                max="1.6"
                step="0.05"
                value={selCfg.scale}
                onChange={(e) => {
                  const scale = Number(e.target.value);
                  setDraft((prev) => ({ ...prev, [selected]: { ...prev[selected], scale } }));
                }}
                className="h-1.5 w-full accent-amber-400"
              />
              <span className="w-10 shrink-0 text-right font-mono-num text-amber-300">
                {Math.round(selCfg.scale * 100)}%
              </span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-300">
              <span className="w-12 shrink-0 text-slate-400">透明度</span>
              <input
                type="range"
                min="0.35"
                max="1.0"
                step="0.05"
                value={selCfg.opacity}
                onChange={(e) => {
                  const opacity = Number(e.target.value);
                  setDraft((prev) => ({ ...prev, [selected]: { ...prev[selected], opacity } }));
                }}
                className="h-1.5 w-full accent-amber-400"
              />
              <span className="w-10 shrink-0 text-right font-mono-num text-amber-300">
                {Math.round(selCfg.opacity * 100)}%
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Subtle center guide line */}
      <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/8" />
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/6" />

      {/* Draggable real automotive controls */}
      {CONTROL_IDS.map((id) => {
        const cfg = draft[id];
        const isSel = selected === id;
        return (
          <button
            key={id}
            type="button"
            aria-label={`調整${CONTROL_META[id].label}`}
            onPointerDown={(e) => handlePointerDown(id, e)}
            style={{
              position: 'absolute',
              left: `${cfg.xPct}%`,
              top: `${cfg.yPct}%`,
              transform: `translate(-50%, -50%) scale(${cfg.scale})`,
              opacity: cfg.opacity,
            }}
            className={`cursor-grab active:cursor-grabbing transition-shadow ${
              isSel ? 'z-10 ring-2 ring-amber-400 ring-offset-2 ring-offset-[#06090d]' : 'ring-1 ring-white/15'
            }`}
          >
            {renderControlVisual(id)}
          </button>
        );
      })}
    </div>
  );
}
