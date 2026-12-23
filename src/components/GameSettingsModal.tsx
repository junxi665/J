import React from 'react';
import { Gauge, Settings, X } from 'lucide-react';

export type TargetFps = 30 | 60 | 90 | 120;

interface GameSettingsModalProps {
  targetFps: TargetFps;
  onSelectFps: (fps: TargetFps) => void;
  onClose: () => void;
}

const FPS_OPTIONS: Array<{ fps: TargetFps; label: string; description: string }> = [
  { fps: 30, label: '省電', description: '低耗電、低發熱' },
  { fps: 60, label: '標準', description: '平衡流暢度與效能' },
  { fps: 90, label: '流暢', description: '適合高刷新率螢幕' },
  { fps: 120, label: '極限', description: '最高渲染更新率' },
];

export function GameSettingsModal({ targetFps, onSelectFps, onClose }: GameSettingsModalProps) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/82 p-4">
      <section className="w-full max-w-md border-y border-white/20 bg-[#0b1016]/98 p-5 text-slate-100 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="game-settings-title">
        <header className="mb-5 flex items-center justify-between border-b border-white/12 pb-3">
          <div>
            <div className="font-mono-num text-[10px] tracking-[0.24em] text-amber-400">SYSTEM CONFIGURATION</div>
            <h2 id="game-settings-title" className="mt-1 flex items-center gap-2 font-display text-xl font-extrabold tracking-[0.14em]">
              <Settings className="h-5 w-5 text-amber-400" />遊戲設定
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="關閉設定" className="flex h-9 w-9 items-center justify-center border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-200">
          <Gauge className="h-4 w-4 text-amber-400" />畫面更新率
          <span className="ml-auto font-mono-num text-amber-300" data-testid="current-fps">{targetFps} FPS</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {FPS_OPTIONS.map((option) => {
            const active = targetFps === option.fps;
            return (
              <button
                key={option.fps}
                type="button"
                data-testid={`fps-option-${option.fps}`}
                aria-pressed={active}
                onClick={() => onSelectFps(option.fps)}
                className={`min-h-[88px] border px-2 py-3 text-center transition-colors ${active ? 'border-amber-400 bg-amber-400/12 text-amber-200' : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30 hover:bg-white/10'}`}
              >
                <span className="block font-mono-num text-2xl font-extrabold tabular-nums">{option.fps}</span>
                <span className="mt-0.5 block text-xs font-bold">{option.label}</span>
                <span className="mt-1 block text-[10px] leading-tight text-slate-500">{option.description}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
          實際 FPS 會受到手機螢幕刷新率、GPU 效能及瀏覽器限制；選擇 90 或 120 FPS 不代表裝置一定能達到該幀率。
        </p>
      </section>
    </div>
  );
}
