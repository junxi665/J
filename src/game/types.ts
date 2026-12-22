export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameOutcome = 'victory' | 'finished' | 'wrecked' | null;

export type WeaponId = 'shotgun' | 'mg';

export type AiRole = 'rammer' | 'blocker' | 'speedster';

export type ClingerPhase = 'none' | 'approaching' | 'attached';

export type PickupKind = 'repair' | 'ammo' | 'nitro';

export type CameraViewMode = 'chase' | 'cockpit';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TrackSample {
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  rz: number;
  curvature: number;
  isTunnel: boolean;
}

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  nitro: boolean;
  fireHeld: boolean;
  firePressed: boolean;
  sideswipeLeftPressed: boolean;
  sideswipeRightPressed: boolean;
  wiperPulsePressed: boolean;
  weapon1Pressed: boolean;
  weapon2Pressed: boolean;
}

export interface VehicleState {
  id: string;
  name: string;
  isPlayer: boolean;
  aiRole: AiRole | null;
  color: number;
  accentColor: number;
  s: number; // total distance traveled along track
  d: number; // lateral offset from center (-ROAD_HALF_WIDTH .. +ROAD_HALF_WIDTH)
  yawOffset: number; // heading angle relative to track tangent (+ right, - left)
  speed: number; // m/s
  lateralVel: number;
  steerAngle: number; // -1..1 visual
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  hitFlash: number;
  sideswipeTimer: number;
  sideswipeDir: number; // -1 left, +1 right
  sideswipeCooldown: number;
  telegraphTimer: number; // enemy warning before ramming
  targetLane: number;
  laneTimer: number;
  resetTimer: number; // >0 during automatic crash recovery back to road center
  respawnShieldTimer: number; // brief invulnerability blink after road reset
  collisionCooldown: number; // prevents repeated damage while cars remain in contact
  stuckWallTimer: number; // triggers auto-reset if pinned slowly against a wall
}

export interface StalkerState {
  id: number;
  s: number;
  d: number;
  alive: boolean;
  respawnTimer: number;
  side: number;
  phaseOffset: number;
}

export interface PickupState {
  id: number;
  kind: PickupKind;
  s: number;
  d: number;
  active: boolean;
  respawnTimer: number;
}

export interface ClingerState {
  phase: ClingerPhase;
  hp: number;
  maxHp: number;
  progress: number; // 0..1 approach or sway progress
  lateralOffset: number; // -0.6..0.6 on glass
  attachedTime: number;
  attackTimer: number;
  hitFlash: number;
  spawnCooldown: number;
  shakePower: number; // swerving shake buildup to fling it off
}

export interface TerrorState {
  clinger: ClingerState;
  bloodSmear: number; // 0..1 windshield grime
  glassCracks: number; // 0..1 cumulative crack severity
  headlightPower: number; // 0..1 brightness (flickers down)
  headlightFlickerTimer: number;
  headlightBlackoutTimer: number;
  headlightStableTimer: number; // boosted by wiper/strobe pulse
  pulseCooldown: number;
  wiperSweepTimer: number;
  mirrorHauntTimer: number; // ghostly silhouette appears in mirror
  mirrorHauntCooldown: number;
  mirrorDanger: number; // 0..1 rival close behind
  heartbeat: number; // 0..1 audio/vignette pulse intensity
  trauma: number; // 0..1 screen shake
  muzzleFlash: number; // 0..1
  damageFlash: number; // 0..1 crimson hit vignette
}

export interface WeaponState {
  active: WeaponId;
  shotgunAmmo: number;
  shotgunMaxAmmo: number;
  mgAmmo: number;
  mgMaxAmmo: number;
  cooldown: number;
  recoil: number;
}

export interface GameEvent {
  type:
    | 'fire_shotgun'
    | 'fire_mg'
    | 'hit_rival'
    | 'kill_rival'
    | 'sideswipe'
    | 'collision_heavy'
    | 'collision_scrape'
    | 'stalker_splat'
    | 'clinger_lunge'
    | 'clinger_scratch'
    | 'clinger_killed'
    | 'clinger_flung'
    | 'headlight_zap'
    | 'wiper_pulse'
    | 'mirror_haunt'
    | 'pickup'
    | 'enemy_telegraph'
    | 'lap_complete'
    | 'wall_crash'
    | 'auto_reset'
    | 'player_wrecked'
    | 'race_victory'
    | 'race_finished';
  intensity?: number;
  x?: number;
  y?: number;
  z?: number;
}

export interface BestRecord {
  bestRank: number | null;
  bestTime: number | null;
  totalKills: number;
}

export interface GameState {
  phase: GamePhase;
  outcome: GameOutcome;
  elapsedTime: number;
  raceTime: number;
  raceStarted: boolean;
  hitstopTimer: number;
  totalLaps: number;
  lap: number;
  rank: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  kills: number;
  monstersCleared: number;
  damageTaken: number;
  distanceDriven: number;
  player: VehicleState;
  rivals: VehicleState[];
  stalkers: StalkerState[];
  pickups: PickupState[];
  weapons: WeaponState;
  terror: TerrorState;
  eventBanner: { text: string; tone: 'danger' | 'amber' | 'teal'; timer: number } | null;
  recentEvents: GameEvent[];
  finalSnapshot: {
    outcome: GameOutcome;
    rank: number;
    time: number;
    kills: number;
    monstersCleared: number;
    lap: number;
    totalLaps: number;
    progressPct: number;
    bestRank: number | null;
    bestTime: number | null;
  } | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: GameOutcome;
  playerS: number;
  speedKmh: number;
  rank: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  raceTime: number;
  hp: number;
  maxHp: number;
  nitro: number;
  nitroActive: boolean;
  weapon: WeaponId;
  shotgunAmmo: number;
  shotgunMaxAmmo: number;
  mgAmmo: number;
  mgMaxAmmo: number;
  weaponCooldownPct: number;
  sideswipeCooldownPct: number;
  pulseCooldownPct: number;
  headlightPower: number;
  bloodSmear: number;
  glassCracks: number;
  clingerPhase: ClingerPhase;
  clingerHpPct: number;
  clingerOffset: number;
  mirrorHaunt: boolean;
  mirrorDanger: number;
  damageFlash: number;
  heartbeat: number;
  kills: number;
  monstersCleared: number;
  closestRivalAheadDist: number | null;
  closestRivalBehindDist: number | null;
  rivalsStatus: Array<{
    id: string;
    name: string;
    relativeS: number;
    d: number;
    alive: boolean;
    hpPct: number;
    telegraph: boolean;
  }>;
  eventBanner: { text: string; tone: 'danger' | 'amber' | 'teal' } | null;
  finalSnapshot: GameState['finalSnapshot'];
  resetting: boolean;
  respawnShield: number;
  muted: boolean;
}
