import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_STEER_OFFSET,
  TOTAL_LAPS,
  applySideswipe,
  computePlayerRank,
  createEmptyInput,
  createInitialState,
  fireWeapon,
  selectWeapon,
  stepSimulation,
  triggerWiperPulse,
} from './simulation';
import { generateModularSkylineData } from './cityBuilder';
import { ROAD_HALF_WIDTH, TRACK_LENGTH, sampleTrack, shortestTrackDelta, wrapS } from './track';

test('track wraps smoothly and computes unit tangent/right vectors', () => {
  assert.ok(TRACK_LENGTH > 2400, 'track should be an extended Tokyo expressway loop (>2.4km)');
  assert.equal(wrapS(TRACK_LENGTH + 12.5), 12.5);
  assert.ok(Math.abs(shortestTrackDelta(TRACK_LENGTH - 10, 15) - 25) < 0.01);

  const sample = sampleTrack(120);
  const tLen = Math.hypot(sample.tx, sample.ty, sample.tz);
  const rLen = Math.hypot(sample.rx, sample.rz);
  assert.ok(Math.abs(tLen - 1) < 1e-4);
  assert.ok(Math.abs(rLen - 1) < 1e-4);
});

test('game survives opening seconds at standing start without input', () => {
  const state = createInitialState('playing');
  assert.equal(state.player.speed, 0);
  const input = createEmptyInput();
  for (let i = 0; i < 60; i++) {
    stepSimulation(state, input, 0.05, () => 0.99);
  }
  assert.equal(state.phase, 'playing');
  assert.ok(state.player.hp > 0);
  assert.equal(state.player.speed, 0);
});

test('holding throttle on a curve drives straight instead of auto-following the road tangent', () => {
  const state = createInitialState('playing');
  let bestS = 0;
  let maxCurv = 0;
  for (let s = 0; s < TRACK_LENGTH; s += 15) {
    const c = Math.abs(sampleTrack(s).curvature);
    if (c > maxCurv) {
      maxCurv = c;
      bestS = s;
    }
  }
  state.player.s = bestS;
  state.player.d = 0;
  state.player.yawOffset = 0;
  state.player.speed = 50;
  const curvSign = Math.sign(sampleTrack(bestS).curvature);
  const input = createEmptyInput();
  input.throttle = true;
  for (let i = 0; i < 8; i++) {
    stepSimulation(state, input, 0.05, () => 0.99);
  }
  // Because car drives straight in world space, yawOffset diverges opposite the curve and car drifts outward
  assert.equal(Math.sign(state.player.yawOffset), -curvSign, 'expected yawOffset opposite road curvature');
  assert.ok(Math.abs(state.player.yawOffset) > 0.10, 'expected measurable yawOffset drift without steering');
  assert.equal(Math.sign(state.player.d), -curvSign, 'expected outward lateral drift toward outer barrier');
  assert.ok(Math.abs(state.player.d) > 1.0, 'expected outward drift distance > 1m before wall contact');

  // Manual steering right rotates yawOffset positively
  const steerState = createInitialState('playing');
  steerState.player.s = 20;
  steerState.player.d = 0;
  steerState.player.speed = 35;
  steerState.player.yawOffset = 0;
  const steerInput = createEmptyInput();
  steerInput.throttle = true;
  steerInput.right = true;
  for (let i = 0; i < 6; i++) {
    stepSimulation(steerState, steerInput, 0.05, () => 0.99);
  }
  assert.ok(steerState.player.yawOffset > 0.12, 'expected steering right to turn car heading right');
});

test('throttle accelerates player and steering stays clamped within guardrails', () => {
  const straightState = createInitialState('playing');
  straightState.player.s = 970; // flattest straightaway on track
  straightState.player.d = 0;
  straightState.player.yawOffset = 0;
  const straightInput = createEmptyInput();
  straightInput.throttle = true;
  for (let i = 0; i < 36; i++) {
    stepSimulation(straightState, straightInput, 0.05, () => 0.9);
  }
  assert.ok(straightState.player.speed > 40, `expected speed > 40, got ${straightState.player.speed}`);

  const wallState = createInitialState('playing');
  const wallInput = createEmptyInput();
  wallInput.throttle = true;
  wallInput.right = true;
  for (let i = 0; i < 80; i++) {
    stepSimulation(wallState, wallInput, 0.05, () => 0.9);
  }
  assert.ok(Math.abs(wallState.player.d) <= MAX_STEER_OFFSET + 0.001);
});

test('hard wall crash triggers automatic reset back onto road center while rivals keep moving', () => {
  const state = createInitialState('playing');
  state.player.s = 525; // strong curve
  state.player.d = MAX_STEER_OFFSET - 0.1;
  state.player.yawOffset = 0.42; // angled firmly into the right barrier
  state.player.speed = 46;
  const rival = state.rivals[0];
  rival.s = 510;
  rival.speed = 46;
  const rivalStartS = rival.s;

  const events: string[] = [];
  const input = createEmptyInput();
  input.throttle = true;
  events.push(...stepSimulation(state, input, 0.05, () => 0.99).map((e) => e.type));

  assert.ok(events.includes('wall_crash'), 'expected wall_crash event on hard guardrail impact');
  assert.ok(state.player.resetTimer > 0, 'expected auto-reset timer to start after crash');

  // Step forward until the exact tick auto-reset completes
  for (let i = 0; i < 30; i++) {
    const stepEvents = stepSimulation(state, input, 0.05, () => 0.99).map((e) => e.type);
    events.push(...stepEvents);
    if (stepEvents.includes('auto_reset')) break;
  }
  assert.ok(events.includes('auto_reset'), 'expected auto_reset event when recovery completes');
  assert.equal(state.player.resetTimer, 0);
  assert.equal(state.player.d, 0, 'player should reset to road center');
  assert.equal(state.player.yawOffset, 0, 'player heading should align cleanly with road after reset');
  assert.ok(state.player.respawnShieldTimer > 0, 'player should have brief invulnerability shield after reset');
  assert.ok(rival.s > rivalStartS + 30, 'rivals should keep driving forward during player crash recovery');
});

test('shotgun blasts rival ahead and eliminates it on lethal damage', () => {
  const state = createInitialState('playing');
  const rival = state.rivals[0];
  rival.s = state.player.s + 14;
  rival.d = state.player.d;
  rival.hp = 30;

  const events: string[] = [];
  const fired = fireWeapon(state, (e) => events.push(e.type));
  assert.equal(fired, true);
  assert.equal(rival.alive, false);
  assert.equal(state.kills, 1);
  assert.ok(events.includes('kill_rival'));
});

test('machine gun switches weapon and fires rapidly consuming mgAmmo', () => {
  const state = createInitialState('playing');
  selectWeapon(state, 'mg');
  const before = state.weapons.mgAmmo;
  const fired = fireWeapon(state);
  assert.equal(fired, true);
  assert.equal(state.weapons.mgAmmo, before - 1);
});

test('windshield clinger can be killed by shotgun or flung by sideswipe', () => {
  const state = createInitialState('playing');
  state.terror.clinger.phase = 'attached';
  state.terror.clinger.hp = 45;
  state.terror.clinger.shakePower = 0;

  // Shotgun kills clinger immediately (55 dmg > 45 hp)
  const fired = fireWeapon(state);
  assert.equal(fired, true);
  assert.equal(state.terror.clinger.phase, 'none');
  assert.equal(state.monstersCleared, 1);

  // Double sideswipe shakes off another clinger
  state.terror.clinger.phase = 'attached';
  state.terror.clinger.hp = 100;
  state.terror.clinger.shakePower = 60;
  state.player.sideswipeCooldown = 0;
  state.player.sideswipeTimer = 0;
  applySideswipe(state, 1);
  assert.equal(state.terror.clinger.phase, 'none');
  assert.equal(state.monstersCleared, 2);
});

test('wiper strobe pulse restores flickering headlights and wipes blood smear', () => {
  const state = createInitialState('playing');
  state.terror.headlightPower = 0.2;
  state.terror.headlightBlackoutTimer = 1.2;
  state.terror.bloodSmear = 0.9;
  state.terror.pulseCooldown = 0;

  const triggered = triggerWiperPulse(state);
  assert.equal(triggered, true);
  assert.equal(state.terror.headlightPower, 1);
  assert.equal(state.terror.headlightBlackoutTimer, 0);
  assert.ok(state.terror.bloodSmear < 0.2);
});

test('rank computation and victory/wrecked transitions work accurately', () => {
  const state = createInitialState('playing');
  state.player.s = TRACK_LENGTH * TOTAL_LAPS - 2;
  state.player.speed = 48;
  for (const r of state.rivals) {
    r.s = state.player.s - 50;
  }
  assert.equal(computePlayerRank(state), 1);

  const input = createEmptyInput();
  input.throttle = true;
  for (let i = 0; i < 4; i++) {
    stepSimulation(state, input, 0.05, () => 0.9);
  }
  assert.equal(state.phase, 'gameover');
  assert.equal(state.outcome, 'victory');
  assert.equal(state.finalSnapshot?.rank, 1);

  const wreckState = createInitialState('playing');
  wreckState.kills = 2;
  wreckState.monstersCleared = 3;
  wreckState.player.hp = 3;
  wreckState.terror.clinger.phase = 'attached';
  wreckState.terror.clinger.attackTimer = 0.01;
  stepSimulation(wreckState, createEmptyInput(), 0.05, () => 0.9);
  assert.equal(wreckState.phase, 'gameover');
  assert.equal(wreckState.outcome, 'wrecked');
  assert.equal(wreckState.finalSnapshot?.rank, 0);
  assert.equal(wreckState.finalSnapshot?.kills, 2);
  assert.equal(wreckState.finalSnapshot?.monstersCleared, 3);
  const frozenTime = wreckState.finalSnapshot?.time;
  stepSimulation(wreckState, createEmptyInput(), 0.05, () => 0.9);
  assert.equal(wreckState.finalSnapshot?.time, frozenTime);
});

test('paused state freezes player position and race clock', () => {
  const state = createInitialState('paused');
  const startS = state.player.s;
  const startTime = state.raceTime;
  stepSimulation(state, { ...createEmptyInput(), throttle: true }, 0.05);
  assert.equal(state.player.s, startS);
  assert.equal(state.raceTime, startTime);
});

test('modular Tokyo skyline generates varied non-clipping building archetypes and heights', () => {
  const pts: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < 160; i++) {
    const sm = sampleTrack((i / 160) * TRACK_LENGTH);
    pts.push({ x: sm.x, z: sm.z });
  }
  const minTrackDist = (bx: number, bz: number) => {
    let minD = Infinity;
    for (const pt of pts) {
      const d = Math.hypot(bx - pt.x, bz - pt.z);
      if (d < minD) minD = d;
    }
    return minD;
  };

  const specs = generateModularSkylineData(minTrackDist);
  assert.ok(specs.length >= 120, `expected >= 120 modular towers, got ${specs.length}`);

  const archetypes = new Set(specs.map((s) => s.archetype));
  const facades = new Set(specs.map((s) => s.facadeIdx));
  assert.ok(archetypes.size >= 5, `expected >= 5 distinct archetypes, got ${archetypes.size}`);
  assert.equal(facades.size, 3, 'expected all 3 facade texture pools to be populated');

  let minH = Infinity;
  let maxH = -Infinity;
  for (const b of specs) {
    if (b.h < minH) minH = b.h;
    if (b.h > maxH) maxH = b.h;
    const dist = minTrackDist(b.x, b.z);
    assert.ok(dist >= ROAD_HALF_WIDTH + 17, `tower clipped expressway clearance: ${dist}`);
  }
  assert.ok(maxH - minH > 60, `expected dramatic height diversity (>60m spread), got ${maxH - minH}`);

  // The generated footprint circles are deliberately non-overlapping, including
  // buildings accepted in different distance zones.
  for (let i = 0; i < specs.length; i++) {
    const a = specs[i];
    const radiusA = Math.hypot(a.w, a.d) * 0.5;
    for (let j = 0; j < i; j++) {
      const b = specs[j];
      const minSep = radiusA + Math.hypot(b.w, b.d) * 0.5 + 1.5;
      const distance = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(distance >= minSep - 1e-4, `tower footprints overlap: ${i} and ${j}, distance=${distance}, min=${minSep}`);
    }
  }
});
