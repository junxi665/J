/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { ControlSettingsModal } from './components/ControlSettingsModal';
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
      />

      <Overlays
        hud={hud}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onStart={() => engineRef.current?.startGame()}
        onOpenSettings={openControlEditor}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.restartGame()}
        onTitle={() => engineRef.current?.returnToTitle()}
      />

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
