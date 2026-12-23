import React from 'react';
import { ChevronRight, RotateCcw, SlidersHorizontal, Settings, Maximize2, Minimize2 } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import titleHeroUrl from '../assets/images/paigu_title_hero_1797856441859.jpg';

interface OverlaysProps {
  hud: HudSnapshot;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onStart: () => void;
  onOpenControls:()=>void;
  onOpenSettings: () => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return `${mins}:${String(s).padStart(2, '0')}.${tenths}`;
}

export function Overlays({
  hud,
  isFullscreen,
  onToggleFullscreen,
  onStart,
  onOpenControls,
  onOpenSettings,
  onResume,
  onRestart,
  onTitle,
}: OverlaysProps) {
  if (hud.phase === 'title') {
    return (
      <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-transparent text-[#f3f5f8]">
        {/* Original static cover artwork; the title page is no longer a live animated 3D scene. */}
        <img src={titleHeroUrl} alt="排骨遊戲封面" className="pointer-events-none absolute inset-0 h-full w-full object-cover" draggable={false} />

        {/* Balanced cinematic scrims keeping the wet GT widebody vivid in the center while anchoring title & buttons */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,6,10,0.82) 0%, rgba(4,6,10,0.38) 32%, rgba(4,6,10,0.12) 56%, rgba(4,6,10,0.84) 86%, rgba(4,6,10,0.95) 100%)',
          }}
        />

        {/* Clean empty spacer so title sits naturally above the car */}
        <div className="relative z-10 h-6 sm:h-10" />

        {/* Center Minimal Title */}
        <div className="relative z-10 mx-auto flex flex-col items-center px-6 text-center sm:-mt-32">
          <h1
            className="font-display text-[76px] font-black italic leading-[0.96] tracking-[0.24em] text-[#f8fafc] sm:text-[132px] sm:tracking-[0.28em]"
            style={{
              textShadow: '0 6px 0 #180608, 0 18px 42px rgba(0,0,0,0.92)',
            }}
          >
            排骨
          </h1>
        </div>

        {/* Lower Sharp Motorsport Menu Actions */}
        <footer className="relative z-10 flex flex-col items-center gap-4 px-6 pb-10 sm:pb-12">
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
            {/* Primary Start Race Button — slanted brushed metal motorsport CTA */}
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="group relative flex h-[54px] w-[264px] cursor-pointer items-center justify-between overflow-hidden bg-gradient-to-r from-[#b91c1c] via-[#dc2626] to-[#991b1b] px-7 text-[#f8fafc] shadow-[0_14px_38px_rgba(220,38,38,0.34),inset_0_1px_0_rgba(255,220,220,0.45)] transition-all duration-150 hover:brightness-110 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400 sm:h-[58px] sm:w-[290px]"
              style={{
                clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
              }}
            >
              <span className="flex items-center gap-2.5">
                <span className="h-5 w-1 bg-amber-300" />
                <span className="font-display text-lg font-extrabold italic tracking-[0.22em] sm:text-xl">
                  開始競速
                </span>
              </span>
              <ChevronRight className="h-5 w-5 text-amber-200 transition-transform duration-150 group-hover:translate-x-1" />
            </button>

            {/* Fullscreen display toggle */}
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? '退出全螢幕' : '進入全螢幕'}
              className="flex h-[50px] w-[220px] cursor-pointer items-center justify-center gap-2 border border-white/22 bg-[#12161d]/95 px-6 font-display text-sm font-bold italic tracking-[0.18em] text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_28px_rgba(0,0,0,0.72)] transition-colors hover:border-amber-400/70 hover:bg-[#1a202b] hover:text-white sm:h-[58px] sm:w-[196px]"
              style={{
                clipPath: 'polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%)',
              }}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4 text-amber-400" /> : <Maximize2 className="h-4 w-4 text-amber-400" />}
              <span>{isFullscreen ? '退出全螢幕' : '全螢幕'}</span>
            </button>

            {/* Game settings */}
            <button
              type="button"
              onClick={onOpenSettings}
              data-testid="settings-open"
              className="flex h-[50px] w-[220px] cursor-pointer items-center justify-center gap-2 border border-white/22 bg-[#12161d]/95 px-6 font-display text-sm font-bold italic tracking-[0.18em] text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_28px_rgba(0,0,0,0.72)] transition-colors hover:border-amber-400/70 hover:bg-[#1a202b] hover:text-white sm:h-[58px] sm:w-[196px]"
              style={{ clipPath: 'polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%)' }}
            >
              <Settings className="h-4 w-4 text-amber-400" />
              <span>遊戲設定</span>
            </button>

            {/* Secondary Button: Customize Controls */}
            <button
              type="button"
              data-settings="true"
              onClick={onOpenControls}
              className="flex h-[50px] w-[220px] cursor-pointer items-center justify-center gap-2 border border-white/22 bg-[#12161d]/95 px-6 font-display text-sm font-bold italic tracking-[0.18em] text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_28px_rgba(0,0,0,0.72)] transition-colors hover:border-amber-400/70 hover:bg-[#1a202b] hover:text-white sm:h-[58px] sm:w-[196px]"
              style={{
                clipPath: 'polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%)',
              }}
            >
              <SlidersHorizontal className="h-4 w-4 text-amber-400" />
              <span>按鍵設定</span>
            </button>
          </div>
        </footer>
      </div>
    );
  }

  if (hud.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-4">
        <div className="w-full max-w-sm border-y border-white/20 bg-[#0b1016]/96 px-8 py-9 text-center shadow-2xl">
          <div className="font-mono-num text-[11px] tracking-[0.26em] text-amber-400/90 uppercase">
            Paused
          </div>
          <h2 className="mt-1 font-display text-3xl font-extrabold tracking-[0.18em] text-[#f4f6f9]">
            暫停競速
          </h2>
          <p className="mt-2 font-mono-num text-xs text-slate-400">
            第 {hud.lap}/{hud.totalLaps} 圈 · 排名 {hud.rank}/{hud.totalRacers} · 車體 {hud.hp}%
          </p>
          <div className="mt-7 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="cursor-pointer bg-amber-500 px-5 py-2.5 font-display text-sm font-bold tracking-[0.18em] text-[#0c1015] hover:bg-amber-400"
            >
              繼續競速
            </button>
            <button
              type="button"
              onClick={onOpenControls}
              className="flex cursor-pointer items-center justify-center gap-1.5 border border-white/18 bg-white/5 px-5 py-2.5 text-sm font-medium text-slate-100 hover:bg-white/10"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
              按鍵設定
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              data-testid="settings-open"
              className="cursor-pointer border border-white/18 bg-white/5 px-5 py-2.5 text-sm font-medium text-slate-100 hover:bg-white/10"
            >
              <Settings className="mr-1 inline h-3.5 w-3.5 text-amber-400" />遊戲設定
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="cursor-pointer border border-white/18 bg-white/5 px-5 py-2.5 text-sm font-medium text-slate-100 hover:bg-white/10"
            >
              重新開始
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="cursor-pointer px-5 py-2 text-xs tracking-wider text-slate-400 hover:text-white"
            >
              返回標題
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'gameover' && hud.finalSnapshot) {
    const snap = hud.finalSnapshot;
    const isVictory = snap.outcome === 'victory';
    const isWrecked = snap.outcome === 'wrecked';

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/84 p-4">
        <div className="w-full max-w-md border-y border-white/20 bg-[#0b1016]/96 px-8 py-9 text-center shadow-2xl">
          {!isWrecked && (
            <div
              className={`font-mono-num text-[11px] font-bold tracking-[0.28em] uppercase ${
                isVictory ? 'text-amber-300' : 'text-teal-300'
              }`}
            >
              {isVictory ? '死亡競速冠軍' : '衝破終點線'}
            </div>
          )}
          <h2 className="mt-1 font-display text-4xl font-black italic tracking-[0.16em] text-[#f4f6f9]">
            {isVictory ? '第 1 名生還' : isWrecked ? '任務失敗' : `第 ${snap.rank} 名完賽`}
          </h2>

          <div className="mt-6 grid grid-cols-3 gap-3 border-y border-white/12 py-4">
            <div>
              <div className="text-[11px] text-slate-400">完賽時間</div>
              <div className="font-mono-num tabular-nums mt-0.5 text-lg font-bold text-slate-100">
                {formatTime(snap.time)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">擊毀敵車</div>
              <div className="font-mono-num tabular-nums mt-0.5 text-lg font-bold text-amber-300">
                {snap.kills}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">清除怪物</div>
              <div className="font-mono-num tabular-nums mt-0.5 text-lg font-bold text-red-400">
                {snap.monstersCleared}
              </div>
            </div>
          </div>

          {!isWrecked && (
            <div className="mt-3 flex items-center justify-between text-xs text-slate-400 font-mono-num tabular-nums">
              <span>進度 {snap.progressPct}% · 第 {snap.lap}/{snap.totalLaps} 圈</span>
              <span>最佳名次：{snap.bestRank !== null ? `#${snap.bestRank}` : '—'}</span>
            </div>
          )}

          <div className="mt-7 flex flex-col items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="group relative flex min-h-[54px] w-full max-w-[280px] cursor-pointer items-center justify-between overflow-hidden bg-gradient-to-r from-[#b91c1c] via-[#dc2626] to-[#991b1b] px-6 text-[#f8fafc] shadow-[0_14px_38px_rgba(220,38,38,0.34),inset_0_1px_0_rgba(255,220,220,0.45)] transition-all duration-150 hover:brightness-110 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
              style={{
                clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
              }}
            >
              <span className="menu-btn-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
              <span className="flex items-center gap-2.5">
                <span className="h-5 w-1 bg-amber-300" />
                <RotateCcw className="h-4 w-4 text-amber-200" />
                <span className="font-display text-lg font-extrabold italic tracking-[0.2em]">
                  再戰一場
                </span>
              </span>
              <ChevronRight className="h-5 w-5 text-amber-200 transition-transform duration-150 group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="min-h-[40px] cursor-pointer px-5 py-2 text-xs tracking-wider text-slate-400 hover:text-white"
            >
              返回標題
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
