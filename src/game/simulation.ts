import { ROAD_HALF_WIDTH, TRACK_LENGTH, sampleTrack, shortestTrackDelta } from './track';
import type {
  AiRole,
  BestRecord,
  GameEvent,
  GameState,
  HudSnapshot,
  InputState,
  PickupKind,
  PickupState,
  StalkerState,
  VehicleState,
  WeaponId,
} from './types';

export const TOTAL_LAPS = 3;
export const CAR_HALF_WIDTH = 1.15;
export const CAR_HALF_LENGTH = 2.4;
export const MAX_STEER_OFFSET = ROAD_HALF_WIDTH - CAR_HALF_WIDTH - 0.15;

export const PLAYER_BASE_MAX_SPEED = 56; // ~201 km/h
export const PLAYER_NITRO_MAX_SPEED = 72; // ~259 km/h
export const PLAYER_ACCEL = 28;
export const PLAYER_BRAKE_DECEL = 42;
export const PLAYER_COAST_DECEL = 9;

export const SHOTGUN_COOLDOWN = 0.56;
export const MG_COOLDOWN = 0.095;
export const SIDESWIPE_DURATION = 0.28;
export const SIDESWIPE_COOLDOWN = 1.05;
export const WIPER_PULSE_COOLDOWN = 7.5;

export const BEST_RECORD_KEY = 'miasma_mile_best_v1';

const RIVAL_ROSTER: Array<{
  id: string;
  name: string;
  aiRole: AiRole;
  color: number;
  accentColor: number;
  startS: number;
  startD: number;
}> = [
  // Close but staggered opening pack so every rival is identifiable from the mobile chase camera.
  { id: 'r1', name: '腐骨衝鋒', aiRole: 'rammer', color: 0xc13b3b, accentColor: 0xff555b, startS: 8, startD: 0 },
  { id: 'r2', name: '斷頭靈車', aiRole: 'blocker', color: 0x287fc4, accentColor: 0x66d4ff, startS: 20, startD: 2.0 },
  { id: 'r3', name: '霧行獵犬', aiRole: 'speedster', color: 0x609d50, accentColor: 0xb0ff83, startS: 34, startD: -2.0 },
  { id: 'r4', name: '鏽刃狂徒', aiRole: 'rammer', color: 0xc98235, accentColor: 0xffca69, startS: 50, startD: 3.0 },
  { id: 'r5', name: '白骨魅影', aiRole: 'blocker', color: 0x855fba, accentColor: 0xd9b9ff, startS: 68, startD: -3.0 },
];

export function createEmptyInput(): InputState {
  return {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    nitro: false,
    fireHeld: false,
    firePressed: false,
    sideswipeLeftPressed: false,
    sideswipeRightPressed: false,
    wiperPulsePressed: false,
    weapon1Pressed: false,
    weapon2Pressed: false,
  };
}

export function clearOneShotInput(input: InputState): void {
  input.firePressed = false;
  input.sideswipeLeftPressed = false;
  input.sideswipeRightPressed = false;
  input.wiperPulsePressed = false;
  input.weapon1Pressed = false;
  input.weapon2Pressed = false;
}

function createInitialStalkers(): StalkerState[] {
  const stalkers: StalkerState[] = [];
  const count = 26;
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const dBase = i % 5 === 0 ? (i % 2 === 0 ? -2.4 : 2.5) : side * (3.6 + ((i * 1.3) % 2.4));
    stalkers.push({
      id: i,
      s: 45 + (i / count) * (TRACK_LENGTH - 55),
      d: Math.max(-ROAD_HALF_WIDTH + 1.0, Math.min(ROAD_HALF_WIDTH - 1.0, dBase)),
      alive: true,
      respawnTimer: 0,
      side,
      phaseOffset: (i * 1.7) % (Math.PI * 2),
    });
  }
  return stalkers;
}

function createInitialPickups(): PickupState[] {
  const pickups: PickupState[] = [];
  const kinds: PickupKind[] = ['ammo', 'nitro', 'repair'];
  const count = 12;
  for (let i = 0; i < count; i++) {
    const kind = kinds[i % kinds.length];
    const lane = [-3.6, 0, 3.6][i % 3];
    pickups.push({
      id: i,
      kind,
      s: 85 + (i / count) * (TRACK_LENGTH - 95),
      d: lane,
      active: true,
      respawnTimer: 0,
    });
  }
  return pickups;
}

export function createInitialState(phase: GameState['phase'] = 'title'): GameState {
  const player: VehicleState = {
    id: 'player',
    name: '生還者',
    isPlayer: true,
    aiRole: null,
    color: 0x3b424c,
    accentColor: 0xf59e0b,
    s: 0,
    d: 0,
    yawOffset: 0,
    speed: 0, // genuine standing start — player presses gas to launch
    lateralVel: 0,
    steerAngle: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTimer: 0,
    hitFlash: 0,
    sideswipeTimer: 0,
    sideswipeDir: 0,
    sideswipeCooldown: 0,
    telegraphTimer: 0,
    targetLane: 0,
    laneTimer: 0,
    resetTimer: 0,
    respawnShieldTimer: 0,
    stuckWallTimer: 0,
    collisionCooldown: 0,
  };

  const rivals: VehicleState[] = RIVAL_ROSTER.map((spec) => ({
    id: spec.id,
    name: spec.name,
    isPlayer: false,
    aiRole: spec.aiRole,
    color: spec.color,
    accentColor: spec.accentColor,
    s: spec.startS,
    d: spec.startD,
    yawOffset: 0,
    speed: 0,
    lateralVel: 0,
    steerAngle: 0,
    hp: spec.aiRole === 'rammer' ? 110 : spec.aiRole === 'blocker' ? 95 : 85,
    maxHp: spec.aiRole === 'rammer' ? 110 : spec.aiRole === 'blocker' ? 95 : 85,
    alive: true,
    respawnTimer: 0,
    hitFlash: 0,
    sideswipeTimer: 0,
    sideswipeDir: 0,
    sideswipeCooldown: 0,
    telegraphTimer: 0,
    targetLane: spec.startD,
    laneTimer: 7,
    resetTimer: 0,
    respawnShieldTimer: 0,
    stuckWallTimer: 0,
    collisionCooldown: 0,
  }));

  return {
    phase,
    outcome: null,
    elapsedTime: 0,
    raceTime: 0,
    raceStarted: false,
    hitstopTimer: 0,
    totalLaps: TOTAL_LAPS,
    lap: 1,
    rank: rivals.length + 1,
    nitro: 65,
    nitroActive: false,
    kills: 0,
    monstersCleared: 0,
    damageTaken: 0,
    distanceDriven: 0,
    player,
    rivals,
    stalkers: createInitialStalkers(),
    pickups: createInitialPickups(),
    weapons: {
      active: 'shotgun',
      shotgunAmmo: 16,
      shotgunMaxAmmo: 16,
      mgAmmo: 85,
      mgMaxAmmo: 85,
      cooldown: 0,
      recoil: 0,
    },
    terror: {
      clinger: {
        phase: 'none',
        hp: 50,
        maxHp: 50,
        progress: 0,
        lateralOffset: 0,
        attachedTime: 0,
        attackTimer: 0,
        hitFlash: 0,
        spawnCooldown: 8.5,
        shakePower: 0,
      },
      bloodSmear: 0.08,
      glassCracks: 0,
      headlightPower: 1,
      headlightFlickerTimer: 5.5,
      headlightBlackoutTimer: 0,
      headlightStableTimer: 2.0,
      pulseCooldown: 0,
      wiperSweepTimer: 0,
      mirrorHauntTimer: 0,
      mirrorHauntCooldown: 9.0,
      mirrorDanger: 0,
      heartbeat: 0,
      trauma: 0,
      muzzleFlash: 0,
      damageFlash: 0,
    },
    eventBanner: null,
    recentEvents: [],
    finalSnapshot: null,
  };
}

export function computeStandings(state: GameState): VehicleState[] {
  const all = [state.player, ...state.rivals];
  all.sort((a, b) => {
    if (b.s !== a.s) return b.s - a.s;
    return a.id.localeCompare(b.id);
  });
  return all;
}

export function computePlayerRank(state: GameState): number {
  const standings = computeStandings(state);
  const idx = standings.findIndex((v) => v.isPlayer);
  return idx >= 0 ? idx + 1 : standings.length;
}

function setBanner(state: GameState, text: string, tone: 'danger' | 'amber' | 'teal', duration = 1.8): void {
  state.eventBanner = { text, tone, timer: duration };
}

export function loadBestRecord(): BestRecord {
  try {
    if (typeof localStorage === 'undefined') {
      return { bestRank: null, bestTime: null, totalKills: 0 };
    }
    const raw = localStorage.getItem(BEST_RECORD_KEY);
    if (!raw) return { bestRank: null, bestTime: null, totalKills: 0 };
    const parsed = JSON.parse(raw) as Partial<BestRecord>;
    return {
      bestRank: typeof parsed.bestRank === 'number' ? parsed.bestRank : null,
      bestTime: typeof parsed.bestTime === 'number' ? parsed.bestTime : null,
      totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0,
    };
  } catch {
    return { bestRank: null, bestTime: null, totalKills: 0 };
  }
}

export function saveBestRecord(state: GameState): BestRecord {
  const prev = loadBestRecord();
  const next: BestRecord = {
    bestRank:
      state.outcome === 'wrecked'
        ? prev.bestRank
        : prev.bestRank === null
          ? state.rank
          : Math.min(prev.bestRank, state.rank),
    bestTime:
      state.outcome === 'victory'
        ? prev.bestTime === null
          ? state.raceTime
          : Math.min(prev.bestTime, state.raceTime)
        : prev.bestTime,
    totalKills: prev.totalKills + state.kills,
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BEST_RECORD_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
  return next;
}

function finalizeGameOver(state: GameState, outcome: 'victory' | 'finished' | 'wrecked', emit: (e: GameEvent) => void): void {
  if (state.phase === 'gameover') return;
  state.phase = 'gameover';
  state.outcome = outcome;
  const computedRank = outcome === 'wrecked' ? 0 : computePlayerRank(state);
  state.rank = computedRank;
  const record = saveBestRecord(state);
  const totalGoal = TRACK_LENGTH * state.totalLaps;
  state.finalSnapshot = {
    outcome,
    rank: computedRank,
    time: state.raceTime,
    kills: state.kills,
    monstersCleared: state.monstersCleared,
    lap: Math.min(state.lap, state.totalLaps),
    totalLaps: state.totalLaps,
    progressPct: Math.min(100, Math.max(0, Math.round((state.player.s / totalGoal) * 100))),
    bestRank: record.bestRank,
    bestTime: record.bestTime,
  };
  if (outcome === 'victory') emit({ type: 'race_victory' });
  else if (outcome === 'wrecked') emit({ type: 'player_wrecked' });
  else emit({ type: 'race_finished' });
}

export function selectWeapon(state: GameState, weapon: WeaponId): void {
  state.weapons.active = weapon;
}

export function applySideswipe(state: GameState, dir: -1 | 1, emit?: (e: GameEvent) => void): boolean {
  const p = state.player;
  if (p.sideswipeCooldown > 0 || p.sideswipeTimer > 0) return false;
  p.sideswipeDir = dir;
  p.sideswipeTimer = SIDESWIPE_DURATION;
  p.sideswipeCooldown = SIDESWIPE_COOLDOWN;
  p.lateralVel += dir * 21;
  state.terror.trauma = Math.min(1, state.terror.trauma + 0.28);
  emit?.({ type: 'sideswipe', intensity: 0.7 });

  // Violent sideswipe also helps shake off attached clinger!
  const clinger = state.terror.clinger;
  if (clinger.phase === 'attached') {
    clinger.shakePower += 58;
    clinger.lateralOffset = Math.max(-0.6, Math.min(0.6, clinger.lateralOffset - dir * 0.28));
    if (clinger.shakePower >= 100) {
      clinger.phase = 'none';
      clinger.spawnCooldown = 14;
      clinger.shakePower = 0;
      state.monstersCleared += 1;
      state.nitro = Math.min(100, state.nitro + 12);
      setBanner(state, '甩飛撲窗怪物！', 'teal', 1.6);
      emit?.({ type: 'clinger_flung', intensity: 1.0 });
    }
  }
  return true;
}

export function triggerWiperPulse(state: GameState, emit?: (e: GameEvent) => void): boolean {
  const t = state.terror;
  if (t.pulseCooldown > 0) return false;
  t.pulseCooldown = WIPER_PULSE_COOLDOWN;
  t.wiperSweepTimer = 1.1;
  t.headlightStableTimer = 6.0;
  t.headlightBlackoutTimer = 0;
  t.headlightPower = 1;
  t.bloodSmear = Math.max(0.03, t.bloodSmear - 0.78);
  t.trauma = Math.min(1, t.trauma + 0.16);
  emit?.({ type: 'wiper_pulse', intensity: 0.9 });

  if (t.clinger.phase === 'attached' || t.clinger.phase === 'approaching') {
    t.clinger.hp -= 28;
    t.clinger.hitFlash = 0.22;
    t.clinger.shakePower += 45;
    if (t.clinger.hp <= 0 || t.clinger.shakePower >= 100) {
      t.clinger.phase = 'none';
      t.clinger.spawnCooldown = 15;
      t.clinger.shakePower = 0;
      state.monstersCleared += 1;
      setBanner(state, '強光脈衝逼退異形！', 'teal', 1.7);
      emit?.({ type: 'clinger_killed', intensity: 1.0 });
    } else {
      setBanner(state, '強光灼傷怪物！', 'amber', 1.2);
    }
  } else {
    setBanner(state, '雨刷清除與強光穩壓', 'teal', 1.2);
  }
  return true;
}

function damageRival(
  state: GameState,
  rival: VehicleState,
  amount: number,
  knockDir: number,
  emit: (e: GameEvent) => void
): void {
  if (!rival.alive) return;
  rival.hp -= amount;
  rival.hitFlash = 0.18;
  rival.lateralVel += knockDir * 10;
  if (rival.hp <= 0) {
    rival.hp = 0;
    rival.alive = false;
    rival.respawnTimer = 3.2;
    rival.speed *= 0.25;
    state.kills += 1;
    state.nitro = Math.min(100, state.nitro + 25);
    state.weapons.shotgunAmmo = Math.min(state.weapons.shotgunMaxAmmo, state.weapons.shotgunAmmo + 4);
    state.weapons.mgAmmo = Math.min(state.weapons.mgMaxAmmo, state.weapons.mgAmmo + 20);
    state.hitstopTimer = Math.max(state.hitstopTimer, 0.055);
    state.terror.trauma = Math.min(1, state.terror.trauma + 0.55);
    setBanner(state, `擊毀敵車：${rival.name}`, 'amber', 2.0);
    emit({ type: 'kill_rival', intensity: 1.0 });
  } else {
    emit({ type: 'hit_rival', intensity: 0.55 });
  }
}

export function fireWeapon(state: GameState, emit?: (e: GameEvent) => void): boolean {
  const w = state.weapons;
  if (w.cooldown > 0) return false;
  const isShotgun = w.active === 'shotgun';
  if (isShotgun) {
    if (w.shotgunAmmo <= 0) {
      // Auto fallback to MG if it has ammo
      if (w.mgAmmo > 0) {
        w.active = 'mg';
      } else {
        return false;
      }
    }
  } else if (w.mgAmmo <= 0) {
    if (w.shotgunAmmo > 0) {
      w.active = 'shotgun';
    } else {
      return false;
    }
  }

  const fire = (e: GameEvent) => emit?.(e);
  const usingShotgun = w.active === 'shotgun';

  if (usingShotgun) {
    w.shotgunAmmo -= 1;
    w.cooldown = SHOTGUN_COOLDOWN;
    w.recoil = 1.0;
    state.terror.muzzleFlash = 1.0;
    state.terror.trauma = Math.min(1, state.terror.trauma + 0.34);
    fire({ type: 'fire_shotgun', intensity: 1.0 });
  } else {
    w.mgAmmo -= 1;
    w.cooldown = MG_COOLDOWN;
    w.recoil = 0.42;
    state.terror.muzzleFlash = 0.72;
    state.terror.trauma = Math.min(1, state.terror.trauma + 0.09);
    fire({ type: 'fire_mg', intensity: 0.45 });
  }

  // Priority 1: Blast attached or lunging windshield clinger!
  const clinger = state.terror.clinger;
  if (clinger.phase === 'attached' || clinger.phase === 'approaching') {
    const dmg = usingShotgun ? 55 : 14;
    clinger.hp -= dmg;
    clinger.hitFlash = 0.16;
    if (clinger.hp <= 0) {
      clinger.phase = 'none';
      clinger.spawnCooldown = 13.5;
      clinger.shakePower = 0;
      state.monstersCleared += 1;
      state.nitro = Math.min(100, state.nitro + 12);
      state.terror.bloodSmear = Math.min(1, state.terror.bloodSmear + (usingShotgun ? 0.22 : 0.12));
      state.hitstopTimer = Math.max(state.hitstopTimer, 0.045);
      setBanner(state, '轟碎撲窗怪物！', 'teal', 1.6);
      fire({ type: 'clinger_killed', intensity: 1.0 });
      return true;
    }
    if (usingShotgun) {
      state.terror.bloodSmear = Math.min(1, state.terror.bloodSmear + 0.1);
      return true;
    }
  }

  // Priority 2: Hit rivals ahead inside firing cone
  const range = usingShotgun ? 58 : 105;
  const maxLat = usingShotgun ? 4.4 : 2.9;
  const p = state.player;
  let bestRival: VehicleState | null = null;
  let bestDist = Infinity;

  for (const r of state.rivals) {
    if (!r.alive) continue;
    const ds = r.s - p.s;
    if (ds > 2.5 && ds < range) {
      const dd = Math.abs(r.d - p.d);
      const coneWidth = maxLat + ds * (usingShotgun ? 0.055 : 0.025);
      if (dd <= coneWidth && ds < bestDist) {
        bestDist = ds;
        bestRival = r;
      }
    }
  }

  if (bestRival) {
    const falloff = usingShotgun ? Math.max(0.48, 1 - bestDist / (range * 1.15)) : Math.max(0.65, 1 - bestDist / (range * 1.6));
    const baseDmg = usingShotgun ? 40 : 12;
    const knock = bestRival.d >= p.d ? 1 : -1;
    damageRival(state, bestRival, baseDmg * falloff, knock, fire);
  }

  // Priority 3: Shred roadside stalkers in firing line
  for (const st of state.stalkers) {
    if (!st.alive) continue;
    const ds = shortestTrackDelta(p.s, st.s);
    if (ds > 3 && ds < range * 0.85 && Math.abs(st.d - p.d) < maxLat) {
      st.alive = false;
      st.respawnTimer = 26;
      state.monstersCleared += 1;
      state.nitro = Math.min(100, state.nitro + 3);
      fire({ type: 'stalker_splat', intensity: 0.5 });
      if (!usingShotgun) break;
    }
  }

  return true;
}

function performRoadReset(state: GameState, emit: (e: GameEvent) => void): void {
  const p = state.player;
  p.d = 0;
  p.yawOffset = 0;
  p.lateralVel = 0;
  p.steerAngle = 0;
  p.speed = Math.max(16, Math.min(28, p.speed * 0.65 + 16));
  p.resetTimer = 0;
  p.stuckWallTimer = 0;
  p.respawnShieldTimer = 1.8;
  emit({ type: 'auto_reset', intensity: 0.7 });
}

export function requestManualReset(state: GameState, emit?: (e: GameEvent) => void): boolean {
  if (state.phase !== 'playing') return false;
  const fire = (e: GameEvent) => emit?.(e);
  performRoadReset(state, fire);
  setBanner(state, '已重置回賽道中央', 'teal', 1.2);
  return true;
}

function applyPlayerDamage(state: GameState, amount: number, emit: (e: GameEvent) => void): void {
  if (state.phase !== 'playing') return;
  if (state.player.respawnShieldTimer > 0) return;
  state.player.hp = Math.max(0, state.player.hp - amount);
  state.damageTaken += amount;
  state.terror.damageFlash = Math.min(1, state.terror.damageFlash + Math.min(0.9, amount / 24));
  state.terror.trauma = Math.min(1, state.terror.trauma + Math.min(0.6, amount / 32));
  if (state.player.hp <= 0) {
    finalizeGameOver(state, 'wrecked', emit);
  }
}

export function stepSimulation(
  state: GameState,
  input: InputState,
  rawDt: number,
  rand: () => number = Math.random
): GameEvent[] {
  const events: GameEvent[] = [];
  const emit = (e: GameEvent) => events.push(e);

  // Physics/effects remain capped for stability, but the race clock must not
  // silently lose real time when a frame takes longer than 50 ms.
  const wallDt = Math.min(Math.max(rawDt, 0), 0.25);
  const dt = Math.min(wallDt, 0.05);
  state.elapsedTime += dt;

  // Ambient decay on visual/trauma timers even during hitstop or title
  state.terror.trauma = Math.max(0, state.terror.trauma - dt * 1.9);
  state.terror.muzzleFlash = Math.max(0, state.terror.muzzleFlash - dt * 9.5);
  state.terror.damageFlash = Math.max(0, state.terror.damageFlash - dt * 2.2);
  state.weapons.recoil = Math.max(0, state.weapons.recoil - dt * 6.5);
  state.weapons.cooldown = Math.max(0, state.weapons.cooldown - dt);

  if (state.eventBanner) {
    state.eventBanner.timer -= dt;
    if (state.eventBanner.timer <= 0) state.eventBanner = null;
  }

  // On title screen, gently cruise visually without danger/scoring
  if (state.phase === 'title') {
    const cruiseSpeed = 16;
    state.player.s += cruiseSpeed * dt;
    state.player.speed = cruiseSpeed;
    state.player.d = Math.sin(state.elapsedTime * 0.45) * 1.4;
    state.player.steerAngle = Math.cos(state.elapsedTime * 0.45) * 0.14;
    for (let i = 0; i < state.rivals.length; i++) {
      const r = state.rivals[i];
      r.s += (15 + (i % 3) * 1.1) * dt;
      r.d = Math.sin(state.elapsedTime * 0.55 + i * 1.7) * 3.1;
    }
    state.terror.headlightFlickerTimer -= dt;
    if (state.terror.headlightFlickerTimer <= 0) {
      state.terror.headlightFlickerTimer = 2.6 + rand() * 3.2;
      state.terror.headlightPower = 0.68 + rand() * 0.32;
    } else {
      state.terror.headlightPower += (1 - state.terror.headlightPower) * Math.min(1, dt * 6);
    }
    state.recentEvents = events;
    return events;
  }

  if (state.phase !== 'playing') {
    state.recentEvents = events;
    return events;
  }

  // The race clock starts only when the player launches, not while waiting on the grid.
  const raceLaunched = state.raceStarted || input.throttle || input.nitro || state.player.speed > 1.0;
  if (raceLaunched) {
    state.raceStarted = true;
    state.raceTime += wallDt;
  }

  // Hitstop freezes simulation physics while trauma/flash keep decaying.
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    state.recentEvents = events;
    return events;
  }

  // Process weapon switches & one-shot triggers
  if (input.weapon1Pressed) selectWeapon(state, 'shotgun');
  if (input.weapon2Pressed) selectWeapon(state, 'mg');
  if (input.wiperPulsePressed) triggerWiperPulse(state, emit);
  if (input.sideswipeLeftPressed) applySideswipe(state, -1, emit);
  if (input.sideswipeRightPressed) applySideswipe(state, 1, emit);
  if (input.firePressed || (input.fireHeld && state.weapons.active === 'mg')) {
    fireWeapon(state, emit);
  }

  const p = state.player;
  p.sideswipeCooldown = Math.max(0, p.sideswipeCooldown - dt);
  p.collisionCooldown = Math.max(0, p.collisionCooldown - dt);
  p.sideswipeTimer = Math.max(0, p.sideswipeTimer - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.respawnShieldTimer = Math.max(0, p.respawnShieldTimer - dt);

  // Automatic crash recovery back onto road center (like Need for Speed / Forza)
  // Keep simulation ticking for rivals, stalkers & race timers so opponents pass by naturally!
  if (p.resetTimer > 0) {
    p.resetTimer = Math.max(0, p.resetTimer - dt);
    p.speed = Math.max(0, p.speed - 36 * dt);
    p.lateralVel *= Math.exp(-9 * dt);
    state.nitroActive = false;
    if (p.resetTimer <= 0) {
      performRoadReset(state, emit);
    }
  } else {
    // Nitro boost
    const wantsNitro = input.nitro && state.nitro > 4;
    state.nitroActive = wantsNitro;
    if (wantsNitro) {
      state.nitro = Math.max(0, state.nitro - 26 * dt);
      state.terror.headlightPower = Math.min(1, state.terror.headlightPower + dt * 4);
    } else {
      state.nitro = Math.min(100, state.nitro + 3.2 * dt);
    }

    // Player longitudinal physics — heavy GT torque curve, braking weight transfer & natural engine braking
    const targetMaxSpeed = wantsNitro ? PLAYER_NITRO_MAX_SPEED : PLAYER_BASE_MAX_SPEED;
    const speedFrac = Math.min(1, p.speed / PLAYER_BASE_MAX_SPEED);
    if (input.throttle || wantsNitro) {
      const torqueCurve = 1.12 - speedFrac * 0.28;
      p.speed += (wantsNitro ? PLAYER_ACCEL * 1.65 : PLAYER_ACCEL * torqueCurve) * dt;
    } else if (input.brake) {
      p.speed -= PLAYER_BRAKE_DECEL * (1.05 + speedFrac * 0.15) * dt;
    } else {
      // Realistic coasting engine brake + rolling resistance down to full stop
      p.speed = Math.max(0, p.speed - (PLAYER_COAST_DECEL + speedFrac * 3.5) * dt);
    }
    p.speed = Math.max(0, Math.min(targetMaxSpeed, p.speed));
    // Hard brake helps fling off clinger slightly
    if (input.brake && state.terror.clinger.phase === 'attached') {
      state.terror.clinger.shakePower += 22 * dt;
    }

    // Weighted GT tire grip & speed-sensitive steering physics:
    // - Steering builds smoothly with rack inertia and scales with speed + aerodynamic downforce
    // - Holding gas WITHOUT steering drives straight in world space (yawOffset diverges naturally on curves)
    const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const speedGrip = Math.min(1, p.speed / 10);
    p.steerAngle += (steerDir - p.steerAngle) * Math.min(1, dt * 8.5);

    const highSpeedDamp = 1.0 - Math.min(0.22, (p.speed / PLAYER_NITRO_MAX_SPEED) * 0.22);
    const yawTurnRate = (1.22 + Math.min(0.42, p.speed * 0.0075)) * speedGrip * highSpeedDamp;
    p.yawOffset += steerDir * yawTurnRate * dt;

    // Compute exact track heading change over this frame's forward movement
    const smPrev = sampleTrack(p.s);
    const prevCos = Math.max(0.45, Math.cos(p.yawOffset));
    const ds = p.speed * prevCos * dt;
    const smNext = sampleTrack(p.s + ds);
    const dotForward = smPrev.tx * smNext.tx + smPrev.tz * smNext.tz;
    const dotRight = smPrev.rx * smNext.tx + smPrev.rz * smNext.tz;
    const dTrackYaw = Math.atan2(dotRight, dotForward);

    // Because the player's heading is independent in world space, a curving track rotates beneath them!
    p.yawOffset -= dTrackYaw;
    // Clamp extreme angle so players can scrape/recover instead of driving backwards around the loop
    p.yawOffset = Math.max(-0.92, Math.min(0.92, p.yawOffset));

    // Pacejka-inspired tire cornering traction + wet tarmac slip curve:
    // Tires transfer heading lateral demand into road lateral velocity via bounded grip stiffness
    const desiredHeadingLatVel = p.speed * Math.sin(p.yawOffset);
    const slipMagnitude = Math.abs(desiredHeadingLatVel - p.lateralVel) / Math.max(12, p.speed);
    const downforceGrip = 1.0 + Math.min(0.26, (p.speed / PLAYER_BASE_MAX_SPEED) * 0.26);
    const wetTireGrip = downforceGrip / (1.0 + Math.max(0, slipMagnitude - 0.18) * 1.65);

    if (p.sideswipeTimer > 0) {
      p.lateralVel *= Math.exp(-3.0 * dt);
    } else {
      const tractionRate = Math.min(1, dt * 11.5 * wetTireGrip);
      p.lateralVel += (desiredHeadingLatVel - p.lateralVel) * tractionRate;
      // Extra lateral tire scrub when rolling straight without steering
      if (steerDir === 0 && Math.abs(p.yawOffset) < 0.08) {
        p.lateralVel *= Math.exp(-3.2 * dt);
      }
    }
    const totalLatVel = p.lateralVel;

    // Violent swerving builds shakePower against clinger!
    if (state.terror.clinger.phase === 'attached' && Math.abs(totalLatVel) > 6.0) {
      state.terror.clinger.shakePower += Math.abs(totalLatVel) * 3.1 * dt;
      if (state.terror.clinger.shakePower >= 100) {
        state.terror.clinger.phase = 'none';
        state.terror.clinger.spawnCooldown = 14;
        state.terror.clinger.shakePower = 0;
        state.monstersCleared += 1;
        setBanner(state, '甩尾甩飛怪物！', 'teal', 1.6);
        emit({ type: 'clinger_flung', intensity: 1.0 });
      }
    }

    p.s += ds;
    state.distanceDriven += ds;
    p.d += totalLatVel * dt;

    // Real racing guardrail collision: NO wall-riding or getting stuck nose-first!
    if (Math.abs(p.d) >= MAX_STEER_OFFSET) {
      const wallSign = Math.sign(p.d) || 1;
      const impact = Math.abs(totalLatVel);
      const hardAngle = Math.abs(p.yawOffset) >= 0.28;
      const highImpact = impact >= 7.2;

      if (p.respawnShieldTimer <= 0 && (hardAngle || highImpact)) {
        // Heavy crash -> bounce off wall, trigger sparks & damage, and auto-reset onto road center!
        p.d = wallSign * (MAX_STEER_OFFSET - 0.18);
        p.speed = Math.max(0, p.speed * 0.28);
        p.lateralVel = -wallSign * 4.2;
        p.resetTimer = 1.05;
        p.stuckWallTimer = 0;
        applyPlayerDamage(state, Math.min(12, 4 + impact * 0.3), emit);
        state.terror.trauma = Math.min(1, state.terror.trauma + 0.65);
        setBanner(state, '撞牆失控 · 重置回賽道', 'danger', 1.1);
        emit({ type: 'wall_crash', intensity: 1.0 });
      } else {
        // Minor grazing scrape -> strong speed scrub + push inward so wall-grinding is slower than driving cleanly
        p.d = wallSign * (MAX_STEER_OFFSET - 0.14);
        if (wallSign * p.yawOffset > 0) {
          p.yawOffset = -wallSign * 0.16;
        }
        p.lateralVel = -wallSign * Math.max(3.8, Math.abs(p.lateralVel) * 0.45);
        p.speed = Math.max(0, p.speed * 0.84 - 1.2);
        if (impact > 3.2) {
          applyPlayerDamage(state, Math.min(6, 1.5 + impact * 0.2), emit);
          emit({ type: 'collision_scrape', intensity: Math.min(1, impact / 14) });
        }
        // Stuck-on-wall safety net: if scraping slowly against barrier, auto-reset!
        if (p.speed < 8 && (input.throttle || Math.abs(p.yawOffset) > 0.12)) {
          p.stuckWallTimer += dt;
          if (p.stuckWallTimer > 0.72) {
            p.resetTimer = 0.85;
            p.stuckWallTimer = 0;
            setBanner(state, '脫離護欄 · 重置回賽道', 'amber', 1.0);
            emit({ type: 'wall_crash', intensity: 0.75 });
          }
        } else {
          p.stuckWallTimer = Math.max(0, p.stuckWallTimer - dt * 2);
        }
      }
    } else {
      p.stuckWallTimer = Math.max(0, p.stuckWallTimer - dt * 2);
    }
  }

  // Opponents remain staged on the grid until the player launches.
  // This keeps the full field visible during the pre-start countdown/ready period.
  // Update rivals AI (3 distinct behaviors!)
  let closestBehind = Infinity;
  for (const r of state.rivals) {
    r.hitFlash = Math.max(0, r.hitFlash - dt);
    r.sideswipeCooldown = Math.max(0, r.sideswipeCooldown - dt);
    r.sideswipeTimer = Math.max(0, r.sideswipeTimer - dt);

    if (!r.alive) {
      r.respawnTimer -= dt;
      r.s += Math.max(0, r.speed) * dt;
      r.speed *= Math.exp(-2.8 * dt);
      if (r.respawnTimer <= 0) {
        r.alive = true;
        r.hp = r.maxHp;
        // Respawn behind or slightly ahead depending on position so action stays tense
        r.s = p.s - 38 - rand() * 35;
        r.d = (rand() * 2 - 1) * (MAX_STEER_OFFSET - 1.2);
        r.speed = p.speed * 0.95;
        r.lateralVel = 0;
      }
      continue;
    }

    if (!state.raceStarted) {
      r.speed = 0;
      r.lateralVel = 0;
      r.targetLane = r.d;
      continue;
    }

    const gapToPlayer = p.s - r.s; // positive = player is ahead of rival
    // Mild rubber-banding keeps death race competitive and scary without feeling unfair
    const roleBase = r.aiRole === 'speedster' ? 49.5 : r.aiRole === 'rammer' ? 45.5 : 44.0;
    const lapRamp = (state.lap - 1) * 1.9;
    let targetSpeed = roleBase + lapRamp;
    if (gapToPlayer > 75) targetSpeed += 12; // catching up through fog!
    else if (gapToPlayer < -95) targetSpeed -= 8.5; // let player catch up
    if (gapToPlayer > 6 && gapToPlayer < 48) {
      closestBehind = Math.min(closestBehind, gapToPlayer);
    }

    r.speed += (targetSpeed - r.speed) * Math.min(1, dt * 1.8);
    r.laneTimer -= dt;

    if (r.aiRole === 'rammer') {
      // Stalks player's lane when close, telegraphs then lunges laterally!
      if (Math.abs(gapToPlayer) < 16 && p.speed > 15) {
        r.targetLane = p.d;
        if (Math.abs(gapToPlayer) < 7.5 && r.sideswipeCooldown <= 0 && r.telegraphTimer <= 0) {
          r.telegraphTimer = 0.48;
          emit({ type: 'enemy_telegraph', intensity: 0.7 });
        }
      } else if (r.laneTimer <= 0) {
        r.targetLane = (rand() * 2 - 1) * (MAX_STEER_OFFSET - 1.4);
        r.laneTimer = 2.2 + rand() * 1.8;
      }
      if (r.telegraphTimer > 0) {
        r.telegraphTimer -= dt;
        if (r.telegraphTimer <= 0) {
          const dir = r.d <= p.d ? 1 : -1;
          r.lateralVel += dir * 16;
          r.sideswipeTimer = 0.25;
          r.sideswipeCooldown = 3.2;
        }
      }
    } else if (r.aiRole === 'blocker') {
      // Moves ahead and weaves directly in front of player to block passes
      if (gapToPlayer < -4 && gapToPlayer > -38 && p.speed > 15) {
        r.targetLane = p.d + Math.sin(state.elapsedTime * 2.1 + r.s * 0.01) * 1.1;
      } else if (r.laneTimer <= 0) {
        r.targetLane = (rand() * 2 - 1) * (MAX_STEER_OFFSET - 1.0);
        r.laneTimer = 1.9 + rand() * 1.5;
      }
    } else {
      // Speedster picks smooth clean racing lanes
      if (r.laneTimer <= 0) {
        r.targetLane = Math.abs(gapToPlayer) < 14 ? (p.d > 0 ? -3.2 : 3.2) : (rand() * 2 - 1) * 3.8;
        r.laneTimer = 2.4 + rand() * 1.8;
      }
    }

    const latErr = r.targetLane - r.d;
    if (r.sideswipeTimer <= 0) {
      r.lateralVel += Math.max(-14, Math.min(14, latErr * 4.2)) * dt * 2.2;
      r.lateralVel *= Math.exp(-5.0 * dt);
    } else {
      r.lateralVel *= Math.exp(-2.8 * dt);
    }

    r.s += r.speed * dt;
    r.d += r.lateralVel * dt;
    r.steerAngle = Math.max(-1, Math.min(1, r.lateralVel * 0.1));
    r.yawOffset = Math.max(-0.28, Math.min(0.28, r.lateralVel / Math.max(12, r.speed)));

    // Rival guardrail hit (extra damage if slammed by player!)
    if (Math.abs(r.d) > MAX_STEER_OFFSET) {
      const sign = Math.sign(r.d);
      r.d = sign * MAX_STEER_OFFSET;
      const imp = Math.abs(r.lateralVel);
      r.lateralVel = -sign * Math.max(2.5, imp * 0.4);
      if (imp > 8) {
        damageRival(state, r, 16 + imp * 0.8, -sign, emit);
      }
    }

    // Player <-> Rival collision!
    const distS = r.s - p.s;
    const distD = r.d - p.d;
    if (Math.abs(distS) < CAR_HALF_LENGTH * 2.02 && Math.abs(distD) < CAR_HALF_WIDTH * 2.05) {
      const pushDir = distD >= 0 ? 1 : -1;
      const overlapD = CAR_HALF_WIDTH * 2.05 - Math.abs(distD);
      if (overlapD > 0 && Math.abs(distS) < CAR_HALF_LENGTH * 1.6) {
        p.d -= pushDir * overlapD * 0.45;
        r.d += pushDir * overlapD * 0.55;
      }

      if (p.sideswipeTimer > 0) {
        // Player violently slammed the rival!
        damageRival(state, r, 34, pushDir, emit);
        r.lateralVel += pushDir * 19;
        p.lateralVel -= pushDir * 5;
        state.hitstopTimer = Math.max(state.hitstopTimer, 0.048);
        state.terror.trauma = Math.min(1, state.terror.trauma + 0.36);
        state.nitro = Math.min(100, state.nitro + 8);
        emit({ type: 'collision_heavy', intensity: 1.0 });
      } else if (distS > 1.2 && p.speed > r.speed) {
        // Rear-end ramming from player!
        const rel = p.speed - r.speed;
        r.s += 1.4;
        p.speed = Math.max(12, p.speed - rel * 0.32);
        damageRival(state, r, 14 + rel * 0.7, pushDir, emit);
        if (p.collisionCooldown <= 0) {
          applyPlayerDamage(state, Math.min(8, 2 + rel * 0.14), emit);
          p.collisionCooldown = 0.7;
        }
        emit({ type: 'collision_heavy', intensity: 0.7 });
      } else {
        // Mutual horror scrape / rival ram!
        r.lateralVel += pushDir * 7.5;
        p.lateralVel -= pushDir * 7.2;
        const dmg = r.sideswipeTimer > 0 ? 15 : 6;
        if (p.collisionCooldown <= 0) {
          applyPlayerDamage(state, dmg, emit);
          p.collisionCooldown = 0.7;
        }
        damageRival(state, r, 8, pushDir, emit);
        emit({ type: 'collision_scrape', intensity: 0.8 });
      }
    }
  }

  // Roadside horde stalkers (splat for blood & nitro!)
  for (const st of state.stalkers) {
    if (!st.alive) {
      st.respawnTimer -= dt;
      if (st.respawnTimer <= 0) st.alive = true;
      continue;
    }
    const dsSt = shortestTrackDelta(p.s, st.s);
    if (Math.abs(dsSt) < 2.2 && Math.abs(st.d - p.d) < CAR_HALF_WIDTH + 0.8) {
      st.alive = false;
      st.respawnTimer = 24;
      state.monstersCleared += 1;
      state.nitro = Math.min(100, state.nitro + 5);
      p.speed = Math.max(12, p.speed * 0.96);
      state.terror.bloodSmear = Math.min(1, state.terror.bloodSmear + 0.16);
      state.terror.trauma = Math.min(1, state.terror.trauma + 0.22);
      emit({ type: 'stalker_splat', intensity: 0.85 });
    }
  }

  // Pickups (repair, ammo, nitro)
  for (const pk of state.pickups) {
    if (!pk.active) {
      pk.respawnTimer -= dt;
      if (pk.respawnTimer <= 0) pk.active = true;
      continue;
    }
    const dsPk = shortestTrackDelta(p.s, pk.s);
    if (Math.abs(dsPk) < 3.0 && Math.abs(pk.d - p.d) < CAR_HALF_WIDTH + 1.3) {
      pk.active = false;
      pk.respawnTimer = 20;
      if (pk.kind === 'repair') {
        p.hp = Math.min(p.maxHp, p.hp + 28);
        state.terror.glassCracks = Math.max(0, state.terror.glassCracks - 0.35);
        setBanner(state, '車體修復 +28', 'teal', 1.3);
      } else if (pk.kind === 'ammo') {
        state.weapons.shotgunAmmo = Math.min(state.weapons.shotgunMaxAmmo, state.weapons.shotgunAmmo + 6);
        state.weapons.mgAmmo = Math.min(state.weapons.mgMaxAmmo, state.weapons.mgAmmo + 35);
        setBanner(state, '彈藥補充完畢', 'amber', 1.3);
      } else {
        state.nitro = Math.min(100, state.nitro + 42);
        setBanner(state, '氮氣燃料充滿', 'teal', 1.3);
      }
      emit({ type: 'pickup', intensity: 0.6 });
    }
  }

  // === HORROR SYSTEMS ===
  const t = state.terror;
  t.wiperSweepTimer = Math.max(0, t.wiperSweepTimer - dt);
  t.pulseCooldown = Math.max(0, t.pulseCooldown - dt);
  t.mirrorDanger = closestBehind < 48 ? Math.max(0, Math.min(1, 1 - closestBehind / 48)) : 0;

  // Haunted Rearview Mirror phantom flash!
  if (t.mirrorHauntTimer > 0) {
    t.mirrorHauntTimer = Math.max(0, t.mirrorHauntTimer - dt);
  } else {
    t.mirrorHauntCooldown -= dt;
    if (t.mirrorHauntCooldown <= 0) {
      t.mirrorHauntTimer = 0.52 + rand() * 0.45;
      t.mirrorHauntCooldown = 8.5 + rand() * 9.5;
      emit({ type: 'mirror_haunt', intensity: 0.7 });
    }
  }

  // Flickering headlights & electrical surge dips
  t.headlightStableTimer = Math.max(0, t.headlightStableTimer - dt);
  if (t.headlightStableTimer > 0) {
    t.headlightPower += (1 - t.headlightPower) * Math.min(1, dt * 8);
    t.headlightBlackoutTimer = 0;
  } else if (t.headlightBlackoutTimer > 0) {
    t.headlightBlackoutTimer -= dt;
    // Flickering dim amber glow — still readable, never unplayable pitch black
    t.headlightPower = 0.14 + Math.abs(Math.sin(state.elapsedTime * 38)) * 0.24;
  } else {
    t.headlightFlickerTimer -= dt;
    if (t.headlightFlickerTimer <= 0) {
      const lowHpBias = (1 - p.hp / p.maxHp) * 0.35;
      t.headlightBlackoutTimer = 0.65 + rand() * 0.85 + lowHpBias;
      t.headlightFlickerTimer = 6.5 + rand() * 6.0;
      emit({ type: 'headlight_zap', intensity: 0.75 });
    } else {
      t.headlightPower += (1 - t.headlightPower) * Math.min(1, dt * 6);
    }
  }

  // Windshield Clinger ambush state machine
  const c = t.clinger;
  c.hitFlash = Math.max(0, c.hitFlash - dt);
  if (c.phase === 'none') {
    c.spawnCooldown -= dt;
    if (c.spawnCooldown <= 0 && state.raceTime > 6.5) {
      c.phase = 'approaching';
      c.progress = 0;
      c.hp = c.maxHp;
      c.lateralOffset = (rand() * 2 - 1) * 0.34;
      c.shakePower = 0;
      c.attachedTime = 0;
      c.attackTimer = 0.85;
      setBanner(state, '警告：畸形怪物撲向車窗！', 'danger', 1.9);
      emit({ type: 'clinger_lunge', intensity: 0.9 });
    }
  } else if (c.phase === 'approaching') {
    c.progress += dt * 1.4;
    if (c.progress >= 1) {
      c.phase = 'attached';
      c.progress = 1;
      t.glassCracks = Math.min(1, t.glassCracks + 0.18);
      t.bloodSmear = Math.min(1, t.bloodSmear + 0.16);
      t.trauma = Math.min(1, t.trauma + 0.45);
      emit({ type: 'clinger_scratch', intensity: 1.0 });
    }
  } else if (c.phase === 'attached') {
    c.attachedTime += dt;
    c.attackTimer -= dt;
    c.shakePower = Math.max(0, c.shakePower - dt * 12);
    if (c.attackTimer <= 0) {
      c.attackTimer = 1.35;
      applyPlayerDamage(state, 6.5, emit);
      t.glassCracks = Math.min(1, t.glassCracks + 0.08);
      t.bloodSmear = Math.min(1, t.bloodSmear + 0.07);
      emit({ type: 'clinger_scratch', intensity: 0.8 });
    }
  }

  // Halt simulation cleanly if player was wrecked mid-tick so finalSnapshot stays immutable & exact
  if (state.phase !== 'playing') {
    state.recentEvents = events;
    return events;
  }

  // Heartbeat intensifies when low HP, clinger latched, or haunted mirror active
  const hpStress = Math.max(0, 1 - p.hp / p.maxHp);
  const targetHeartbeat = Math.min(
    1,
    hpStress * 0.8 + (c.phase === 'attached' ? 0.55 : 0) + t.mirrorDanger * 0.35 + (t.mirrorHauntTimer > 0 ? 0.4 : 0)
  );
  t.heartbeat += (targetHeartbeat - t.heartbeat) * Math.min(1, dt * 3.5);

  // Subtle slow windshield blood smear creep down when wiper not sweeping
  if (t.wiperSweepTimer > 0.3) {
    t.bloodSmear = Math.max(0.02, t.bloodSmear - dt * 0.55);
  }

  // Lap & Rank tracking
  state.rank = computePlayerRank(state);
  const newLap = Math.floor(p.s / TRACK_LENGTH) + 1;
  if (newLap > state.lap && newLap <= state.totalLaps) {
    state.lap = newLap;
    setBanner(state, `第 ${state.lap} / ${state.totalLaps} 圈`, 'amber', 2.0);
    emit({ type: 'lap_complete', intensity: 0.8 });
  }
  if (p.s >= TRACK_LENGTH * state.totalLaps) {
    finalizeGameOver(state, state.rank === 1 ? 'victory' : 'finished', emit);
  }

  state.recentEvents = events;
  return events;
}

export function buildHudSnapshot(state: GameState, muted: boolean): HudSnapshot {
  const p = state.player;
  const w = state.weapons;
  const t = state.terror;
  const weaponMaxCd = w.active === 'shotgun' ? SHOTGUN_COOLDOWN : MG_COOLDOWN;

  let closestAhead: number | null = null;
  let closestBehind: number | null = null;

  const rivalsStatus = state.rivals.map((r) => {
    const rel = r.s - p.s;
    if (r.alive) {
      if (rel > 0 && (closestAhead === null || rel < closestAhead)) closestAhead = rel;
      if (rel < 0 && (closestBehind === null || Math.abs(rel) < closestBehind)) closestBehind = Math.abs(rel);
    }
    return {
      id: r.id,
      name: r.name,
      relativeS: rel,
      d: r.d,
      alive: r.alive,
      hpPct: r.hp / r.maxHp,
      telegraph: r.telegraphTimer > 0,
    };
  });

  return {
    phase: state.phase,
    outcome: state.outcome,
    playerS: p.s,
    speedKmh: Math.round(p.speed * 3.6),
    rank: state.rank,
    totalRacers: state.rivals.length + 1,
    lap: Math.min(state.lap, state.totalLaps),
    totalLaps: state.totalLaps,
    raceTime: state.raceTime,
    hp: Math.round(p.hp),
    maxHp: p.maxHp,
    nitro: Math.round(state.nitro),
    nitroActive: state.nitroActive,
    weapon: w.active,
    shotgunAmmo: w.shotgunAmmo,
    shotgunMaxAmmo: w.shotgunMaxAmmo,
    mgAmmo: w.mgAmmo,
    mgMaxAmmo: w.mgMaxAmmo,
    weaponCooldownPct: Math.min(1, w.cooldown / weaponMaxCd),
    sideswipeCooldownPct: Math.min(1, p.sideswipeCooldown / SIDESWIPE_COOLDOWN),
    pulseCooldownPct: Math.min(1, t.pulseCooldown / WIPER_PULSE_COOLDOWN),
    headlightPower: t.headlightPower,
    bloodSmear: t.bloodSmear,
    glassCracks: t.glassCracks,
    clingerPhase: cPhase(t.clinger.phase),
    clingerHpPct: Math.max(0, t.clinger.hp / t.clinger.maxHp),
    clingerOffset: t.clinger.lateralOffset,
    mirrorHaunt: t.mirrorHauntTimer > 0,
    mirrorDanger: t.mirrorDanger,
    damageFlash: t.damageFlash,
    heartbeat: t.heartbeat,
    kills: state.kills,
    monstersCleared: state.monstersCleared,
    closestRivalAheadDist: closestAhead,
    closestRivalBehindDist: closestBehind,
    rivalsStatus,
    eventBanner: state.eventBanner ? { text: state.eventBanner.text, tone: state.eventBanner.tone } : null,
    finalSnapshot: state.finalSnapshot,
    resetting: p.resetTimer > 0,
    respawnShield: p.respawnShieldTimer,
    muted,
  };
}

function cPhase(p: GameState['terror']['clinger']['phase']): GameState['terror']['clinger']['phase'] {
  return p;
}
