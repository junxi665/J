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
  const [targetFps, setTargetFps] = useState<TargetFps>(() => {
    if (typeof window === 'undefined') return 60;
    const stored = Number(window.localStorage.getItem('j-target-fps'));
    if ([30, 60, 90, 120].includes(stored)) return stored as TargetFps;
    return window.matchMedia?.('(pointer: coarse)').matches ? 30 : 60;
  });
  const resumeAfterSettingsRef = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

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
