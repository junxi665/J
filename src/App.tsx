/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { ControlSettingsModal } from './components/ControlSettingsModal';
import { GameSettingsModal, type GraphicsQuality } from './components/GameSettingsModal';
import {
  loadControlLayout,
  saveControlLayout,
  type ControlLayoutMap,
} from './components/controlLayout';
import { GameHud } from './components/GameHud';
import { Overlays } from './components/Overlays';
import { MiasmaGameEngine, type MirrorBounds } from './game/engine';
import { buildHudSnapshot, createInitialState } from './game/simulation';
import type { CameraViewMode, HudSnapshot, WeaponId } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const mirrorRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MiasmaGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() =>
    buildHudSnapshot(createInitialState('title'), false)
  );
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('chase');
  const [controlLayout, setControlLayout] = useState<ControlLayoutMap>(() => loadControlLayout());
  const [editingControls, setEditingControls] = useState(false);
  const [editingGameSettings,setEditingGameSettings]=useState(false);
  const [fps,setFps]=useState(0);
  const [maxSupportedFps,setMaxSupportedFps]=useState(60);
  const [showFps,setShowFps]=useState(()=>localStorage.getItem('miasma-show-fps')!=='false');
  const [graphicsQuality,setGraphicsQuality]=useState<GraphicsQuality>(()=>{const v=localStorage.getItem('miasma-graphics-quality');return v==='low'||v==='medium'||v==='high'||v==='ultra'?v:'medium';});
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pureView, setPureView] = useState(false);
  const [frameRate, setFrameRate] = useState<number>(() => {
    const saved = Number(localStorage.getItem('miasma-frame-rate'));
    return [30, 60, 90, 120].includes(saved) ? saved : 30;
  });

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      console.error('Fullscreen request was not permitted by this browser.', error);
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const autostart =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';

    const getMirrorBounds = (): MirrorBounds | null => {
      const el = mirrorRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return {
        left: Math.round(rect.left + 2),
        top: Math.round(rect.top + 2),
        width: Math.max(0, Math.round(rect.width - 4)),
        height: Math.max(0, Math.round(rect.height - 4)),
      };
    };

    const engine = new MiasmaGameEngine(
      container,
      (snapshot) => setHud(snapshot),
      () => {},
      getMirrorBounds,
      autostart,
      (mode) => setCameraMode(mode)
    );
    engine.setFrameRate(frameRate);
    engine.setGraphicsQuality(graphicsQuality);
    engineRef.current = engine;

    // Deterministic camera selection for the live screenshot workflow.
    // Normal visits remain in the default chase camera.
    const captureView = new URLSearchParams(window.location.search).get('captureView');
    if (captureView === 'cockpit') {
      engine.toggleCameraView();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(()=>{let raf=0,n=0,last=performance.now();const step=(t:number)=>{n++;if(t-last>=1000){const hz=Math.round(n*1000/(t-last));setFps(hz);setMaxSupportedFps(hz>=105?120:hz>=75?90:hz>=48?60:30);n=0;last=t;}raf=requestAnimationFrame(step);};raf=requestAnimationFrame(step);return()=>cancelAnimationFrame(raf);},[]);
  const openGameSettings=()=>setEditingGameSettings(true);
  const changeQuality=(v:GraphicsQuality)=>{setGraphicsQuality(v);localStorage.setItem('miasma-graphics-quality',v);engineRef.current?.setGraphicsQuality(v);};
  const changeShowFps=(v:boolean)=>{setShowFps(v);localStorage.setItem('miasma-show-fps',String(v));};
  const openControlEditor = () => {
    if (hud.phase === 'playing') {
      engineRef.current?.togglePause();
    }
    setEditingControls(true);
  };

  const handleFrameRateChange = (next: number) => {
    setFrameRate(next);
    localStorage.setItem('miasma-frame-rate', String(next));
    engineRef.current?.setFrameRate(next);
  };

  const handleSaveLayout = (next: ControlLayoutMap) => {
    setControlLayout(next);
    saveControlLayout(next);
    setEditingControls(false);
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#05070a]">
      {/* Isolated WebGL canvas mount hidden behind dedicated opaque motorsport title screen */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className={`fixed inset-0 h-full w-full ${
          hud.phase === 'title' ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      />

      <GameHud
        hud={hud}
        cameraMode={cameraMode}
        mirrorRef={mirrorRef}
        controlLayout={controlLayout}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onOpenSettings={openControlEditor}
        onToggleCamera={() => engineRef.current?.toggleCameraView()}
        onManualReset={() => engineRef.current?.triggerManualResetFromUi()}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onTogglePause={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.restartGame()}
        onSelectWeapon={(w: WeaponId) => engineRef.current?.selectWeaponFromUi(w)}
        onPulse={() => engineRef.current?.triggerPulseFromUi()}
        onSideswipe={(dir) => engineRef.current?.triggerSideswipeFromUi(dir)}
        onTouchControl={(key, active) => engineRef.current?.setTouchInput(key, active)}
        pureView={pureView}
        fps={fps}
        showFps={showFps}
      />

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <>
          {pureView && (
            <div
              ref={mirrorRef}
              aria-hidden="true"
              className="mirror-frame fixed left-1/2 top-[48px] z-20 h-[28px] w-[112px] -translate-x-1/2 rounded-b-lg rounded-t-sm border border-[#2b313a] bg-[#05080d] sm:top-2.5 sm:h-[42px] sm:w-[196px] sm:rounded-b-xl"
            />
          )}
          <button
            type="button"
            onClick={() => setPureView((value) => !value)}
            className="fixed bottom-3 right-3 z-50 rounded-md border border-white/20 bg-[#080c12]/85 px-3 py-2 font-mono text-[10px] font-bold tracking-widest text-slate-100 shadow-lg backdrop-blur"
            aria-label={pureView ? '顯示 HUD' : '純淨畫面'}
            title={pureView ? '顯示 HUD' : '隱藏 HUD'}
          >
            {pureView ? 'HUD ON' : 'PURE VIEW'}
          </button>
        </>
      )}

      <Overlays
        hud={hud}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onStart={() => engineRef.current?.startGame()}
        onOpenSettings={openGameSettings}
        onOpenControls={openControlEditor}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.restartGame()}
        onTitle={() => engineRef.current?.returnToTitle()}
      />

      {editingGameSettings && <GameSettingsModal frameRate={frameRate} maxSupportedFps={maxSupportedFps} graphicsQuality={graphicsQuality} showFps={showFps} onFrameRateChange={handleFrameRateChange} onGraphicsQualityChange={changeQuality} onShowFpsChange={changeShowFps} onOpenControls={()=>{setEditingGameSettings(false);openControlEditor();}} onClose={()=>setEditingGameSettings(false)} />}
      {editingControls && (
        <ControlSettingsModal
          initialLayout={controlLayout}
          onSave={handleSaveLayout}
          onClose={() => setEditingControls(false)}
        />
      )}
    </main>
  );
}
