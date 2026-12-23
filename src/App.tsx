/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { ControlSettingsModal } from './components/ControlSettingsModal';
import { GameSettingsModal, type TargetFps } from './components/GameSettingsModal';
import {
  loadControlLayout,
  saveControlLayout,
  type ControlLayoutMap,
} from './components/controlLayout';
import { GameHud } from './components/GameHud';
import { Overlays } from './components/Overlays';
import { MiasmaGameEngine } from './game/engine';
import { buildHudSnapshot, createInitialState } from './game/simulation';
import type { CameraViewMode, HudSnapshot, WeaponId } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MiasmaGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() =>
    buildHudSnapshot(createInitialState('title'), false)
  );
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('chase');
  const [controlLayout, setControlLayout] = useState<ControlLayoutMap>(() => loadControlLayout());
  const [editingControls, setEditingControls] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [supportedFps, setSupportedFps] = useState<TargetFps[]>([30, 60]);
  const [measuredRefreshRate, setMeasuredRefreshRate] = useState(60);
  const [targetFps, setTargetFps] = useState<TargetFps>(() => {
    if (typeof window === 'undefined') return 60;
    const stored = Number(window.localStorage.getItem('j-target-fps'));
    if ([30, 60].includes(stored)) return stored as TargetFps;
    return window.matchMedia?.('(pointer: coarse)').matches ? 30 : 60;
  });
  const resumeAfterSettingsRef = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    // Measure the browser's real animation callback cadence before advertising
    // high-FPS caps. This is intentionally conservative: a 60 Hz browser loop
    // must never show 90/120 as if those modes were available.
    let frameId = 0;
    let previous = 0;
    const intervals: number[] = [];
    const measure = (timestamp: number) => {
      if (previous > 0) intervals.push(timestamp - previous);
      previous = timestamp;
      if (intervals.length < 72) {
        frameId = window.requestAnimationFrame(measure);
        return;
      }
      const sorted = intervals.slice(8).sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)] || 16.67;
      const rate = Math.min(240, Math.max(1, 1000 / median));
      const supported: TargetFps[] = [30, 60];
      if (rate >= 86) supported.push(90);
      if (rate >= 112) supported.push(120);
      setMeasuredRefreshRate(rate);
      setSupportedFps(supported);
      setTargetFps((current) => {
        const next = supported.includes(current) ? current : supported[supported.length - 1];
        window.localStorage.setItem('j-target-fps', String(next));
        return next;
      });
    };
    frameId = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    engineRef.current?.setTargetFPS(targetFps);
  }, [targetFps]);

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

  const createEngine = (autostart = false) => {
    if (engineRef.current || !mountRef.current) return engineRef.current;
    const engine = new MiasmaGameEngine(
      mountRef.current,
      (snapshot) => setHud(snapshot),
      () => {},
      autostart,
      (mode) => setCameraMode(mode)
    );
    engine.setTargetFPS(targetFps);
    engineRef.current = engine;
    const captureView = new URLSearchParams(window.location.search).get('captureView');
    if (captureView === 'cockpit') engine.toggleCameraView();
    return engine;
  };

  const handleStart = () => {
    const engine = createEngine(false);
    engine?.startGame();
  };

  useEffect(() => {
    // Keep the title page lightweight; only automated captures pre-create the 3D engine.
    const autostart = typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';
    if (autostart) createEngine(true);
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const openSettings = () => {
    resumeAfterSettingsRef.current = hud.phase === 'playing';
    if (resumeAfterSettingsRef.current) engineRef.current?.togglePause();
    setShowSettings(true);
  };

  const closeSettings = () => {
    setShowSettings(false);
    if (resumeAfterSettingsRef.current) engineRef.current?.togglePause();
    resumeAfterSettingsRef.current = false;
  };

  const handleTargetFpsChange = (fps: TargetFps) => {
    if (!supportedFps.includes(fps)) return;
    setTargetFps(fps);
    engineRef.current?.setTargetFPS(fps);
    window.localStorage.setItem('j-target-fps', String(fps));
  };

  const openControlEditor = () => {
    if (hud.phase === 'playing') {
      engineRef.current?.togglePause();
    }
    setEditingControls(true);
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
        className="fixed inset-0 h-full w-full"
      />

      <GameHud
        hud={hud}
        cameraMode={cameraMode}
        controlLayout={controlLayout}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onOpenControls={openControlEditor}
        onOpenSettings={openSettings}
        onToggleCamera={() => engineRef.current?.toggleCameraView()}
        onManualReset={() => engineRef.current?.triggerManualResetFromUi()}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onTogglePause={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.restartGame()}
        onSelectWeapon={(w: WeaponId) => engineRef.current?.selectWeaponFromUi(w)}
        onPulse={() => engineRef.current?.triggerPulseFromUi()}
        onSideswipe={(dir) => engineRef.current?.triggerSideswipeFromUi(dir)}
        onTouchControl={(key, active) => engineRef.current?.setTouchInput(key, active)}
      />

      <Overlays
        hud={hud}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onStart={handleStart}
        onOpenControls={openControlEditor}
        onOpenSettings={openSettings}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.restartGame()}
        onTitle={() => engineRef.current?.returnToTitle()}
      />

      {showSettings && (
        <GameSettingsModal
          targetFps={targetFps}
          supportedFps={supportedFps}
          measuredRefreshRate={measuredRefreshRate}
          onSelectFps={handleTargetFpsChange}
          onClose={closeSettings}
        />
      )}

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
