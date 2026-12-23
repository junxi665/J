import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HorrorAudioEngine } from './audio';
import {
  buildClingerMonster,
  buildCockpit,
  buildPickupMesh,
  buildPlayerGtCar,
  buildRivalCar,
  buildRoadStalker,
  buildWorldTrack,
  type CockpitRig,
  type LampPosition,
  type PlayerCarRig,
  type RivalRig,
} from './models';
import {
  applySideswipe,
  buildHudSnapshot,
  clearOneShotInput,
  createEmptyInput,
  createInitialState,
  fireWeapon,
  requestManualReset,
  selectWeapon,
  stepSimulation,
  triggerWiperPulse,
} from './simulation';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';
import { sampleTrack, trackToWorld } from './track';
import type { CameraViewMode, GameEvent, GamePhase, GameState, HudSnapshot, InputState, WeaponId } from './types';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const PARTICLE_COUNT = 120;
const TRACER_COUNT = 18;
const CASING_COUNT = 24;
const EXPLOSION_COUNT = 6;
const _tmpVec = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpDummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

interface TracerSlot {
  active: boolean;
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
}

interface CasingSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  rz: number;
  life: number;
}

interface ExplosionSlot {
  active: boolean;
  group: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  life: number;
  maxLife: number;
}

export class MiasmaGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onPhaseChange: (phase: GamePhase) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private mainCamera!: THREE.PerspectiveCamera;
  private pmremGenerator!: THREE.PMREMGenerator;
  private textures!: ProceduralTexturePack;
  private audio = new HorrorAudioEngine();
  private isSoftwareGl = false;
  private isMobileDevice = false;

  private playerRig = new THREE.Group();
  private cockpit!: CockpitRig;
  private playerCar!: PlayerCarRig;
  private r35Model = new THREE.Group();
  private r35CockpitInterior = new THREE.Group();
  private r35CockpitLoaded = false;
  private r35CockpitLoading = false;
  private r35CockpitSteeringWheel?: THREE.Object3D;
  private r35Wheels: THREE.Object3D[] = [];
  private r35FrontWheelPivots: THREE.Group[] = [];
  private r35ExhaustFlames: THREE.Group[] = [];
  private r35Loaded = false;
  private cameraMode: CameraViewMode = 'chase';
  private headlightLeft!: THREE.SpotLight;
  private headlightRight!: THREE.SpotLight;
  private headlightTarget = new THREE.Object3D();
  private muzzleLight!: THREE.PointLight;
  private ambientBounce!: THREE.PointLight;
  private hemiLight!: THREE.HemisphereLight;
  private lampPositions: LampPosition[] = [];
  private lampLightPool: THREE.PointLight[] = [];
  private rivalTailLight!: THREE.PointLight;
  private ghostInMirror!: THREE.Group;
  private lightningCooldown = 12;
  private lightningTimer = 0;
  private baseFogColor = new THREE.Color(0x0c1626);
  private flashFogColor = new THREE.Color(0x2a405e);
  private scratchColor = new THREE.Color();

  private clinger!: ReturnType<typeof buildClingerMonster>;
  private rivalRigs = new Map<string, RivalRig>();
  private rivalPreviousSpeeds = new Map<string, number>();
  private hasLoggedRivalGrid = false;
  private stalkerMeshes: THREE.Group[] = [];
  private pickupMeshes: THREE.Group[] = [];

  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private tracers: TracerSlot[] = [];
  private tracerCursor = 0;
  private casingMesh!: THREE.InstancedMesh;
  private casings: CasingSlot[] = [];
  private casingCursor = 0;
  private explosions: ExplosionSlot[] = [];
  private explosionCursor = 0;

  private skyDome!: THREE.Mesh;
  private cloudVeil!: THREE.Mesh;
  private tireMarkMesh!: THREE.InstancedMesh;
  private tireMarkCursor = 0;
  private tireMarkAcc = 0;

  private rainMesh!: THREE.InstancedMesh;
  private rainDrops: Array<{ x: number; y: number; z: number; groundY: number; onRoad: boolean; speed: number }> = [];
  private rainSplashMesh!: THREE.InstancedMesh;
  private rainSplashes: Array<{ active: boolean; x: number; y: number; z: number; life: number; maxLife: number; scale: number }> = [];
  private splashCursor = 0;

  private state: GameState = createInitialState('title');
  private input: InputState = createEmptyInput();
  private frameId = 0;
  private lastTime = 0;
  private frameIntervalMs = 1000 / 60;
  private simulationAccumulator = 0;
  private hudEmitAcc = 0;
  private disposed = false;
  private wheelSpin = 0;
  private smoothedSteer = 0;
  private smoothedPitch = 0;
  private smoothedRoll = 0;
  private smoothedCamX = 0;
  private onCameraModeChange?: (mode: CameraViewMode) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onPhaseChange: (phase: GamePhase) => void,
    autostart = false,
    onCameraModeChange?: (mode: CameraViewMode) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onPhaseChange = onPhaseChange;
    this.onCameraModeChange = onCameraModeChange;
    const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    this.isMobileDevice = coarsePointer || (navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 900);
    // Keep vehicle physics at 60 Hz, but render at 30 Hz on phones to reduce
    // GPU load and thermal pressure while retaining deterministic handling.
    this.frameIntervalMs = this.isMobileDevice ? 1000 / 30 : 1000 / 45;

    this.initRenderer();
    this.initScene();
    this.initEvents();

    if (autostart) {
      this.startGame();
    } else {
      this.syncBodyState('title');
      this.emitHud();
    }

    this.lastTime = performance.now();
    this.tick();
  }


  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRenderer(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileDevice,
      powerPreference: this.isMobileDevice ? 'low-power' : 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.52;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : this.isMobileDevice ? Math.min(window.devicePixelRatio || 1, 0.9) : Math.min(window.devicePixelRatio || 1, 1.25));
    // Mobile devices use a lower thermal-load profile: no real-time shadow maps.
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = true;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    const fogColor = 0x182638;
    this.scene.background = new THREE.Color(fogColor);
    this.scene.fog = new THREE.FogExp2(fogColor, 0.0022);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    // Rich metropolitan night-expressway specular reflection dome so carbon, clearcoat & glass truly gleam!
    const nightEnv = new THREE.Scene();
    nightEnv.background = new THREE.Color(0x101d2e);
    const skyBand = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 20, 8.5, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x10141b, side: THREE.BackSide })
    );
    skyBand.position.y = 4.5;
    nightEnv.add(skyBand);
    // Overhead highway light gantry reflection ribbons (give crisp highlights down GT fenders without washing out asphalt!)
    for (let li = -1; li <= 1; li++) {
      const overheadBar = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 22),
        new THREE.MeshBasicMaterial({ color: li === 0 ? 0x5c6d82 : 0x9b7a4e, side: THREE.DoubleSide })
      );
      overheadBar.rotation.x = Math.PI / 2;
      overheadBar.position.set(li * 6.5, 11.5, 0);
      nightEnv.add(overheadBar);
    }
    // Warm amber & subtle cool skyline horizon reflection strips
    const leftCity = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 3.8),
      new THREE.MeshBasicMaterial({ color: 0xb87618, side: THREE.DoubleSide })
    );
    leftCity.position.set(-14, 3.2, 0);
    leftCity.lookAt(0, 1.5, 0);
    const rightCity = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 3.8),
      new THREE.MeshBasicMaterial({ color: 0x385270, side: THREE.DoubleSide })
    );
    rightCity.position.set(14, 3.2, 0);
    rightCity.lookAt(0, 1.5, 0);
    const tailGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 2.2),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    tailGlow.position.set(0, 1.4, -15);
    nightEnv.add(leftCity, rightCity, tailGlow);
    this.scene.environment = this.pmremGenerator.fromScene(nightEnv, 0.04).texture;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.mainCamera = new THREE.PerspectiveCamera(68, w / Math.max(1, h), 0.12, 1600);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Moody stormy overcast night sky dome + drifting lower cloud veil (dynamic animated simulation!)
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(1180, 24, 16),
      new THREE.MeshBasicMaterial({
        map: this.textures.skyMap,
        side: THREE.BackSide,
        fog: false,
      })
    );
    this.scene.add(this.skyDome);

    this.cloudVeil = new THREE.Mesh(
      new THREE.SphereGeometry(1110, 24, 14),
      new THREE.MeshBasicMaterial({
        map: this.textures.cloudLayerMap,
        transparent: true,
        opacity: 0.65,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    this.scene.add(this.cloudVeil);

    // Balanced urban skylight fill vs dark wet bituminous tarmac
    this.hemiLight = new THREE.HemisphereLight(0x9db7d4, 0x39404a, 1.12);
    this.scene.add(this.hemiLight);

    const moonLight = new THREE.DirectionalLight(0xaad0f5, 0.55);
    moonLight.position.set(120, 180, -80);
    if (!this.isSoftwareGl && !this.isMobileDevice) {
      moonLight.castShadow = true;
      moonLight.shadow.mapSize.set(1024, 1024);
      moonLight.shadow.bias = -0.0005;
    }
    this.scene.add(moonLight);

    // Subtle blood-moon glow disc through the storm clouds
    const moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glowSprite,
        color: 0xe2c7be,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    moonSprite.position.set(-420, 260, -520);
    moonSprite.scale.set(180, 180, 1);
    this.scene.add(moonSprite);

    // Vast dark midnight bay water/ground plane far below elevated viaduct (never clips track!)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(3200, 3200),
      new THREE.MeshStandardMaterial({
        map: this.textures.groundMap,
        color: 0x0a1320,
        roughness: 0.92,
        metalness: 0.08,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -28;
    this.scene.add(ground);

    // Procedural highway world with reflector studs, organic pine forest & glowing sodium halos
    const world = buildWorldTrack(this.textures);
    this.lampPositions = world.lampPositions;
    this.scene.add(
      world.roadMesh,
      world.guardrailLeft,
      world.guardrailRight,
      world.railPosts,
      world.reflectors,
      world.treesGroup,
      world.lampPoles,
      world.lampArms,
      world.lampHalos,
      world.environmentProps,
      world.mountains,
      world.tunnels,
      world.startArch
    );

    // Pool of 4 recycled dynamic streetlamp PointLights tracking closest highway lamps
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffb454, 0, 34, 1.55);
      pl.position.set(0, -100, 0);
      this.lampLightPool.push(pl);
      this.scene.add(pl);
    }

    // Dynamic crimson taillight PointLight illuminating asphalt behind closest rival ahead
    this.rivalTailLight = new THREE.PointLight(0xff2a2a, 0, 20, 1.7);
    this.rivalTailLight.position.set(0, -100, 0);
    this.scene.add(this.rivalTailLight);

    // Player vehicle rig: flagship widebody GT chase car + optional first-person cockpit + headlights + cameras
    this.cockpit = buildCockpit(this.textures);
    this.cockpit.group.visible = false;
    this.playerCar = buildPlayerGtCar(this.textures);
    this.playerCar.group.position.set(0, -1.27, 0);
    // The uploaded R35 GLB is the only visible player vehicle; hide the legacy placeholder body.
    this.playerCar.group.visible = false;
    this.r35Model.position.set(0, -1.27, 0);
    this.r35Model.visible = false;
    this.r35CockpitInterior.position.set(0, -1.27, 0);
    this.r35CockpitInterior.visible = false;
    this.playerRig.add(this.cockpit.group);
    this.playerRig.add(this.playerCar.group);
    this.playerRig.add(this.r35Model);
    this.playerRig.add(this.r35CockpitInterior);
    this.loadR35Vehicle();
    this.playerRig.add(this.mainCamera);
    this.mainCamera.position.set(0, 1.05, 6.2);


    // World-space vertical storm raindrops falling straight down (-Y) and splashing on road impact!
    const rainCount = this.isMobileDevice ? 90 : 180;
    const rainGeo = new THREE.BoxGeometry(0.012, 1.35, 0.012);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xc2dbf2,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < rainCount; i++) {
      const dropS = this.state.player.s + Math.random() * 58;
      const latD = (Math.random() - 0.5) * 18;
      const smDrop = sampleTrack(dropS);
      this.rainDrops.push({
        x: smDrop.x + smDrop.rx * latD,
        y: smDrop.y + 1.5 + Math.random() * 14,
        z: smDrop.z + smDrop.rz * latD,
        groundY: smDrop.y + 0.068,
        onRoad: Math.abs(latD) <= 7.8,
        speed: 24 + Math.random() * 10,
      });
    }
    this.scene.add(this.rainMesh);

    // Wet asphalt raindrop collision splash ripples spawned precisely where raindrops strike asphalt
    const splashCount = this.isMobileDevice ? 32 : 64;
    const splashGeo = new THREE.PlaneGeometry(0.62, 0.62);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      map: this.textures.rainSplashMap,
      color: 0x9bb6cc,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.rainSplashMesh = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
    this.rainSplashMesh.frustumCulled = false;
    this.rainSplashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < splashCount; i++) {
      this.rainSplashes.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        life: 0,
        maxLife: 0.28,
        scale: 1,
      });
      _tmpDummy.position.set(0, -100, 0);
      _tmpDummy.scale.setScalar(0.001);
      _tmpDummy.updateMatrix();
      this.rainSplashMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this.scene.add(this.rainSplashMesh);

    // Dynamic wet tire tread track decals stamped behind player's rear wheels
    const tireMarkCount = 180;
    const tmGeo = new THREE.PlaneGeometry(0.38, 1.75);
    tmGeo.rotateX(-Math.PI / 2);
    const tmMat = new THREE.MeshBasicMaterial({
      map: this.textures.tireMarkMap,
      color: 0x090b0f,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.tireMarkMesh = new THREE.InstancedMesh(tmGeo, tmMat, tireMarkCount);
    this.tireMarkMesh.frustumCulled = false;
    this.tireMarkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < tireMarkCount; i++) {
      _tmpDummy.position.set(0, -100, 0);
      _tmpDummy.scale.setScalar(0.001);
      _tmpDummy.updateMatrix();
      this.tireMarkMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this.scene.add(this.tireMarkMesh);

    // Subtle cool-amber interior instrument bounce light so sculpted steering wheel gleams
    this.ambientBounce = new THREE.PointLight(0xd4b488, 0.72, 3.8);
    this.ambientBounce.position.set(-0.08, 0.04, -0.45);
    this.playerRig.add(this.ambientBounce);

    // Dual amber flickering headlights cutting forward through mist
    this.headlightTarget.position.set(0, -0.5, -28);
    this.playerRig.add(this.headlightTarget);

    this.headlightLeft = new THREE.SpotLight(0xffd796, 68, 84, 0.54, 0.65, 1.45);
    this.headlightLeft.position.set(-0.85, -0.4, -2.5);
    this.headlightLeft.target = this.headlightTarget;
    this.playerRig.add(this.headlightLeft);

    this.headlightRight = new THREE.SpotLight(0xffd796, 68, 84, 0.54, 0.65, 1.45);
    this.headlightRight.position.set(0.85, -0.4, -2.5);
    this.headlightRight.target = this.headlightTarget;
    this.playerRig.add(this.headlightRight);

    // Brighter dynamic muzzle flash light illuminating wet GT roof, rear wing & road!
    this.muzzleLight = new THREE.PointLight(0xffb347, 0, 38, 1.4);
    this.muzzleLight.position.set(0, 0.45, -1.9);
    this.playerRig.add(this.muzzleLight);

    // Clinger monster anchored on exterior hood/windshield!
    this.clinger = buildClingerMonster(this.textures);
    this.clinger.group.visible = false;
    this.playerRig.add(this.clinger.group);

    // Haunted Phantom Silhouette — ONLY visible inside the Rearview Mirror scissor pass!
    this.ghostInMirror = new THREE.Group();
    const gBoneMat = new THREE.MeshBasicMaterial({ color: 0xddd3be, transparent: true, opacity: 0.88 });
    const gSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 1.05, 8), gBoneMat);
    gSpine.position.set(0, -0.05, 0);
    this.ghostInMirror.add(gSpine);
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.28 - Math.abs(i - 2) * 0.025, 0.026, 6, 14), gBoneMat);
      rib.scale.set(1.15, 0.38, 0.55);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(0, 0.32 - i * 0.11, 0);
      this.ghostInMirror.add(rib);
    }
    const gHeadFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.7),
      new THREE.MeshBasicMaterial({
        map: this.textures.monsterHeadMap,
        color: 0xd4cbc2,
        transparent: true,
        alphaTest: 0.12,
        side: THREE.DoubleSide,
      })
    );
    gHeadFace.position.set(0, 0.78, -0.04);
    this.ghostInMirror.add(gHeadFace);
    this.ghostInMirror.position.set(0.18, 0.18, 4.2);
    this.ghostInMirror.visible = false;
    this.playerRig.add(this.ghostInMirror);

    this.scene.add(this.playerRig);

    // Rival horror cars
    for (const r of this.state.rivals) {
      const rig = buildRivalCar(r.aiRole || 'rammer', r.color, r.accentColor, this.textures);
      this.rivalRigs.set(r.id, rig);
      this.scene.add(rig.group);
    }

    // Roadside stalkers
    for (const st of this.state.stalkers) {
      const mesh = buildRoadStalker(this.textures);
      const pos = trackToWorld(st.s, st.d, 0);
      mesh.position.set(pos.x, pos.y, pos.z);
      mesh.lookAt(pos.sample.x, pos.y, pos.sample.z);
      this.stalkerMeshes.push(mesh);
      this.scene.add(mesh);
    }

    // Roadside pickups
    for (const pk of this.state.pickups) {
      const mesh = buildPickupMesh(pk.kind, this.textures);
      const pos = trackToWorld(pk.s, pk.d, 0.05);
      mesh.position.set(pos.x, pos.y, pos.z);
      this.pickupMeshes.push(mesh);
      this.scene.add(mesh);
    }

    // Pooled instanced particle ring buffer (crisp sparks, blood mist, wreck debris)
    const pGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _tmpDummy.position.set(0, -100, 0);
      _tmpDummy.scale.setScalar(0.001);
      _tmpDummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this.scene.add(this.particleMesh);

    // Pool of blazing 3D gun tracer bolts shooting from turret downrange!
    const tracerGeo = new THREE.BoxGeometry(0.085, 0.085, 1);
    for (let i = 0; i < TRACER_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd275,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(tracerGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracers.push({
        active: false,
        mesh,
        life: 0,
        maxLife: 0.12,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
      });
    }

    // Pool of spinning ejected golden brass shell casings popping off the turret breech!
    const cGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.14, 6);
    const cMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.22, metalness: 0.92 });
    this.casingMesh = new THREE.InstancedMesh(cGeo, cMat, CASING_COUNT);
    this.casingMesh.frustumCulled = false;
    this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < CASING_COUNT; i++) {
      this.casings.push({ active: false, x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, life: 0 });
      _tmpDummy.position.set(0, -100, 0);
      _tmpDummy.scale.setScalar(0.001);
      _tmpDummy.updateMatrix();
      this.casingMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this.scene.add(this.casingMesh);

    // Pool of fiery expanding explosion fireballs + shockwave rings for rival kills!
    const expCoreGeo = new THREE.SphereGeometry(1.1, 12, 10);
    const expRingGeo = new THREE.RingGeometry(0.7, 1.15, 22);
    expRingGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < EXPLOSION_COUNT; i++) {
      const grp = new THREE.Group();
      grp.visible = false;
      const core = new THREE.Mesh(
        expCoreGeo,
        new THREE.MeshBasicMaterial({
          color: 0xff8c24,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const ring = new THREE.Mesh(
        expRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffd180,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      grp.add(core, ring);
      this.scene.add(grp);
      this.explosions.push({ active: false, group: grp, core, ring, life: 0, maxLife: 0.65 });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.mainCamera);
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = (Math.random() - 0.5) * speed * 1.4;
      slot.vy = 1.5 + Math.random() * speed * 0.9;
      slot.vz = (Math.random() - 0.5) * speed * 1.4;
      slot.life = 0.25 + Math.random() * 0.45;
      slot.maxLife = slot.life;
      slot.scale = 0.45 + Math.random() * 0.9;
      slot.color.setHex(colorHex);
    }
  }

  private spawnTracer(isShotgun: boolean): void {
    const p = this.state.player;
    const sm = sampleTrack(p.s);
    const yawWorld = Math.atan2(sm.tx, sm.tz) - p.yawOffset;
    const fwdX = Math.sin(yawWorld);
    const fwdZ = Math.cos(yawWorld);
    const rightX = Math.cos(yawWorld);
    const rightZ = -Math.sin(yawWorld);

    const baseX = sm.x + sm.rx * p.d;
    const baseY = sm.y + (this.cameraMode === 'chase' ? 1.44 : 1.05);
    const baseZ = sm.z + sm.rz * p.d;

    const pellets = isShotgun ? 3 : 1;
    const dist = isShotgun ? 36 : 58;
    for (let i = 0; i < pellets; i++) {
      const slot = this.tracers[this.tracerCursor];
      this.tracerCursor = (this.tracerCursor + 1) % TRACER_COUNT;
      const spread = isShotgun ? (i - 1) * 1.45 + (Math.random() - 0.5) * 0.5 : (Math.random() - 0.5) * 0.35;
      slot.active = true;
      slot.life = isShotgun ? 0.14 : 0.1;
      slot.maxLife = slot.life;
      slot.start.set(baseX + fwdX * 1.4, baseY, baseZ + fwdZ * 1.4);
      slot.end.set(
        baseX + fwdX * dist + rightX * spread,
        baseY - 0.45 + (Math.random() - 0.5) * 0.4,
        baseZ + fwdZ * dist + rightZ * spread
      );
      slot.mesh.visible = true;
      const mat = slot.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(isShotgun ? 0xffb347 : 0xfff0a6);
      mat.opacity = 0.95;
    }

    // Eject spinning brass casing sideways from turret breech!
    const cSlot = this.casings[this.casingCursor];
    this.casingCursor = (this.casingCursor + 1) % CASING_COUNT;
    cSlot.active = true;
    cSlot.x = baseX + rightX * 0.4;
    cSlot.y = baseY + 0.15;
    cSlot.z = baseZ + rightZ * 0.4;
    cSlot.vx = rightX * (4.2 + Math.random() * 2.2) - fwdX * 2.2;
    cSlot.vy = 3.2 + Math.random() * 1.8;
    cSlot.vz = rightZ * (4.2 + Math.random() * 2.2) - fwdZ * 2.2;
    cSlot.rx = Math.random() * Math.PI;
    cSlot.rz = Math.random() * Math.PI;
    cSlot.life = 0.75;
  }

  private spawnExplosion(x: number, y: number, z: number): void {
    const slot = this.explosions[this.explosionCursor];
    this.explosionCursor = (this.explosionCursor + 1) % EXPLOSION_COUNT;
    slot.active = true;
    slot.life = 0.65;
    slot.maxLife = 0.65;
    slot.group.position.set(x, y + 0.4, z);
    slot.group.visible = true;
    slot.core.scale.setScalar(0.5);
    slot.ring.scale.setScalar(0.4);
    this.spawnBurst(x, y + 0.8, z, 0xff7b1f, 26, 18);
    this.spawnBurst(x, y + 0.4, z, 0xffe066, 14, 13);
  }

  private handleEvents(events: GameEvent[]): void {
    const pPos = trackToWorld(this.state.player.s, this.state.player.d, 1.1);
    for (const ev of events) {
      this.audio.playEvent(ev);
      if (ev.type === 'collision_heavy' || ev.type === 'collision_scrape' || ev.type === 'wall_crash') {
        this.spawnBurst(
          pPos.x + (Math.random() - 0.5) * 1.8,
          pPos.y,
          pPos.z + (Math.random() - 0.5) * 1.8,
          0xffb703,
          ev.type === 'wall_crash' ? 24 : ev.type === 'collision_heavy' ? 16 : 8,
          ev.type === 'wall_crash' ? 16 : 12
        );
      } else if (ev.type === 'kill_rival') {
        this.spawnExplosion(
          pPos.x + pPos.sample.tx * 12,
          pPos.y - 0.3,
          pPos.z + pPos.sample.tz * 12
        );
      } else if (ev.type === 'clinger_killed' || ev.type === 'clinger_flung' || ev.type === 'stalker_splat') {
        this.spawnBurst(pPos.x + pPos.sample.tx * 7.5, pPos.y + 0.1, pPos.z + pPos.sample.tz * 7.5, 0xb91c1c, 12, 9);
      } else if (ev.type === 'fire_shotgun' || ev.type === 'fire_mg') {
        const isShotgun = ev.type === 'fire_shotgun';
        this.spawnTracer(isShotgun);
        this.spawnBurst(
          pPos.x + pPos.sample.tx * 2.2,
          pPos.y + 0.35,
          pPos.z + pPos.sample.tz * 2.2,
          0xffd166,
          isShotgun ? 10 : 4,
          isShotgun ? 9 : 6
        );
      }
    }
  }

  private syncBodyState(phase: GamePhase): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = phase;
    }
    this.onPhaseChange(phase);
  }

  startGame(): void {
    this.audio.unlock();
    this.state = createInitialState('playing');
    this.input = createEmptyInput();
    if (this.cockpit?.rpmLeds) {
      for (const led of this.cockpit.rpmLeds) {
        (led.material as THREE.MeshBasicMaterial).color.setHex(0x181c22);
      }
    }
    this.syncBodyState('playing');
    this.emitHud();
  }

  restartGame(): void {
    this.startGame();
  }

  returnToTitle(): void {
    this.state = createInitialState('title');
    this.input = createEmptyInput();
    this.syncBodyState('title');
    this.emitHud();
  }

  togglePause(): void {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
      this.input = createEmptyInput();
      this.syncBodyState('paused');
      this.emitHud();
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
      this.input = createEmptyInput();
      this.syncBodyState('playing');
      this.emitHud();
    }
  }

  toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.emitHud();
    return muted;
  }

  setTargetFPS(fps: number): void {
    const allowed = [30, 60, 90, 120];
    const target = allowed.includes(fps) ? fps : 60;
    this.frameIntervalMs = Math.max(1000 / target, 1000 / 240);
    this.lastTime = performance.now();
  }

  toggleCameraView(): CameraViewMode {
    this.cameraMode = this.cameraMode === 'chase' ? 'cockpit' : 'chase';
    // Use the same complete 2013 R35 GLB in both views. In cockpit mode the
    // camera sits inside the imported cabin; no procedural cockpit is overlaid.
    // Use the uploaded R35 cabin asset in first-person mode; never overlay the generic placeholder cockpit.
    this.cockpit.group.visible = false;
    this.playerCar.group.visible = false;
    if (this.cameraMode === 'cockpit' && !this.r35CockpitLoaded) this.loadR35CockpitInterior();
    this.r35CockpitInterior.visible = this.cameraMode === 'cockpit' && this.r35CockpitLoaded;
    this.r35Model.visible = (this.cameraMode === 'chase' || !this.r35CockpitLoaded) && this.r35Loaded;
    this.onCameraModeChange?.(this.cameraMode);
    return this.cameraMode;
  }

  triggerManualResetFromUi(): void {
    if (this.state.phase !== 'playing') return;
    this.audio.unlock();
    const evs: GameEvent[] = [];
    requestManualReset(this.state, (e) => evs.push(e));
    this.handleEvents(evs);
    this.emitHud();
  }

  selectWeaponFromUi(w: WeaponId): void {
    if (this.state.phase !== 'playing') return;
    this.audio.unlock();
    selectWeapon(this.state, w);
    this.emitHud();
  }

  triggerPulseFromUi(): void {
    if (this.state.phase !== 'playing') return;
    this.audio.unlock();
    const evs: GameEvent[] = [];
    triggerWiperPulse(this.state, (e) => evs.push(e));
    this.handleEvents(evs);
    this.emitHud();
  }

  triggerSideswipeFromUi(dir: -1 | 1): void {
    if (this.state.phase !== 'playing') return;
    this.audio.unlock();
    const evs: GameEvent[] = [];
    applySideswipe(this.state, dir, (e) => evs.push(e));
    this.handleEvents(evs);
    this.emitHud();
  }

  triggerFireFromUi(): void {
    if (this.state.phase !== 'playing') return;
    this.audio.unlock();
    const evs: GameEvent[] = [];
    fireWeapon(this.state, (e) => evs.push(e));
    this.handleEvents(evs);
    this.emitHud();
  }

  setTouchInput(
    key: 'throttle' | 'brake' | 'left' | 'right' | 'nitro' | 'fire',
    active: boolean
  ): void {
    if (this.state.phase !== 'playing' && active) return;
    if (active) this.audio.unlock();
    if (key === 'fire') {
      if (active && !this.input.fireHeld) this.input.firePressed = true;
      this.input.fireHeld = active;
      return;
    }
    this.input[key] = active;
  }

  private emitHud(): void {
    this.onHudUpdate(buildHudSnapshot(this.state, this.audio.isMuted()));
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (this.state.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }

    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.state.phase === 'playing' || this.state.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyR' && !e.repeat && this.state.phase !== 'title') {
      this.restartGame();
      return;
    }

    if (this.state.phase !== 'playing') return;
    this.audio.unlock();

    if (code === 'KeyW' || code === 'ArrowUp') this.input.throttle = true;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.brake = true;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.nitro = true;
    if (code === 'Space') {
      if (!this.input.fireHeld) this.input.firePressed = true;
      this.input.fireHeld = true;
    }
    if (code === 'KeyQ' && !e.repeat) this.input.sideswipeLeftPressed = true;
    if (code === 'KeyE' && !e.repeat) this.input.sideswipeRightPressed = true;
    if (code === 'KeyF' && !e.repeat) this.input.wiperPulsePressed = true;
    if (code === 'KeyV' && !e.repeat) this.toggleCameraView();
    if (code === 'KeyT' && !e.repeat) this.triggerManualResetFromUi();
    if (code === 'Digit1' && !e.repeat) this.input.weapon1Pressed = true;
    if (code === 'Digit2' && !e.repeat) this.input.weapon2Pressed = true;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') this.input.throttle = false;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.brake = false;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = false;
    if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.nitro = false;
    if (code === 'Space') this.input.fireHeld = false;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (
      this.state.phase !== 'playing' ||
      e.pointerType !== 'mouse' ||
      e.button !== 0 ||
      e.target !== this.renderer.domElement
    ) {
      return;
    }
    this.audio.unlock();
    this.input.firePressed = true;
    this.input.fireHeld = true;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    this.input.fireHeld = false;
  };

  private handleBlur = (): void => {
    this.input = createEmptyInput();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.mainCamera.aspect = w / Math.max(1, h);
    this.mainCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private initEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleBlur);
    window.addEventListener('resize', this.handleResize);
  }


  private loadR35CockpitInterior(): void {
    if (this.r35CockpitLoaded || this.r35CockpitLoading) return;
    this.r35CockpitLoading = true;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      `${import.meta.env.BASE_URL}R35_Cockpit.glb?v=ec30fc67bdc1fb965794e0bf995cc65dd361365758d5614bddfe8230fdf18475`,
      (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(root);
        const size = bounds.getSize(new THREE.Vector3());
        if (!Number.isFinite(size.x) || size.x < 0.5 || size.z < 1) {
          this.r35CockpitLoading = false;
          console.error('[R35 cockpit] Dedicated cockpit asset has invalid bounds.', size);
          return;
        }

        // This dedicated asset is already authored at vehicle scale. Align its
        // cabin floor to the same vehicle origin used by the exterior R35 GLB.
        // The dedicated cockpit asset is authored facing -Z, matching the game camera.
        // Unlike the full exterior GLB, it must not be rotated by 180 degrees.
        root.rotation.y = 0;
        root.scale.setScalar(1);
        root.updateMatrixWorld(true);
        const alignedBounds = new THREE.Box3().setFromObject(root);
        const center = alignedBounds.getCenter(new THREE.Vector3());
        root.position.x -= center.x;
        // The parent interior group is already positioned at the vehicle floor (-1.27).
        // Only lift the asset's own floor to local y=0; do not apply the parent offset twice.
        root.position.y -= alignedBounds.min.y;
        root.position.z -= center.z;

        // The supplied cockpit GLB's steering-wheel assembly is authored flat in XZ.
        // Rotate the complete wheel/paddle/button assembly upright around its measured hub.
        const isSteeringPart = (node: THREE.Object3D) =>
          /^(R35_Steering_|R35_Paddle_Shifter|R35_GT_R_Wheel_Logo)/.test(node.name);
        const steeringParts: THREE.Object3D[] = [];
        root.traverse((node) => {
          if (!isSteeringPart(node)) return;
          let parent = node.parent;
          while (parent && parent !== root) {
            if (isSteeringPart(parent)) return;
            parent = parent.parent;
          }
          steeringParts.push(node);
        });
        if (steeringParts.length > 0) {
          const steeringAssembly = new THREE.Group();
          steeringAssembly.position.set(-0.36, 1.045, -0.48);
          root.add(steeringAssembly);
          root.updateMatrixWorld(true);
          steeringParts.forEach((part) => steeringAssembly.attach(part));
          steeringAssembly.rotation.x = Math.PI / 2;
        }

        // The mirror is centered on the windshield but sits too close to the
        // driver's eye in portrait framing. Scale it down and lift it slightly.
        const mirrorParts: THREE.Object3D[] = [];
        root.traverse((node) => {
          if (/^R35_Rearview_Mirror_/.test(node.name)) mirrorParts.push(node);
        });
        if (mirrorParts.length > 0) {
          const mirrorAssembly = new THREE.Group();
          mirrorAssembly.position.set(0, 1.46, -0.43);
          root.add(mirrorAssembly);
          root.updateMatrixWorld(true);
          mirrorParts.forEach((part) => mirrorAssembly.attach(part));
          mirrorAssembly.scale.setScalar(0.82);
          mirrorAssembly.position.y += 0.12;
        }

        let meshCount = 0;
        root.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          meshCount += 1;
          node.castShadow = false;
          node.receiveShadow = false;
          if (node.material) {
            const materials = Array.isArray(node.material) ? node.material : [node.material];
            for (const material of materials) {
              if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
                material.envMapIntensity = 0.55;
                if (/windshield|glass/i.test(material.name || node.name)) {
                  material.transparent = true;
                  material.opacity = /windshield/i.test(material.name || node.name) ? 0.12 : 0.22;
                  material.depthWrite = false;
                  material.side = THREE.DoubleSide;
                  material.needsUpdate = true;
                }
              }
            }
          }
        });
        if (meshCount < 100) {
          this.r35CockpitLoading = false;
          console.error('[R35 cockpit] Dedicated cabin mesh set is incomplete.', { meshCount });
          return;
        }

        root.visible = true;
        this.r35CockpitInterior.add(root);
        this.r35CockpitLoaded = true;
        this.r35CockpitLoading = false;
        this.r35CockpitInterior.visible = this.cameraMode === 'cockpit';
        console.info('[R35] cockpit interior loaded (dedicated original R35 cockpit asset)', {
          asset: 'R35_Cockpit.glb',
          meshes: meshCount,
          bounds: { width: size.x, height: size.y, length: size.z },
          scale: 1,
        });
      },
      undefined,
      (error) => {
        this.r35CockpitLoaded = false;
        this.r35CockpitLoading = false;
        this.r35CockpitInterior.visible = false;
        console.error('[R35 cockpit] Failed to load dedicated original cockpit asset.', error);
      },
    );
  }

  private loadR35Vehicle(): void {
    const loader = new GLTFLoader();
    // Use the user's original R35.glb asset for both exterior and cockpit views.
    // Register the decoder before load() or GLTFLoader rejects the vehicle asset.
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      `${import.meta.env.BASE_URL}R35.glb?v=1ca64a4bb41ede176ae1ad4d6239ddc0326f784db794448d5f703e950e736280`,
      (gltf) => {
        const model = gltf.scene;
        model.name = 'R35_Player_Vehicle';

        // The source GLB includes a large display floor; it is not part of the car.
        const sourceFloor = model.getObjectByName('Plane');
        sourceFloor?.parent?.remove(sourceFloor);

        // The imported Sketchfab GLB is Z-forward after its root-axis conversion.
        // Match the game's -Z forward convention.
        model.rotation.y = Math.PI;

        const mirrorCandidates: string[] = [];
        model.traverse((node) => {
          const materialNames = node instanceof THREE.Mesh
            ? (Array.isArray(node.material) ? node.material : [node.material]).map((material) => material?.name || '')
            : [];
          if (/mirror|rearview|rear_view/i.test(node.name) || materialNames.some((name) => /mirror|rearview|rear_view/i.test(name))) {
            mirrorCandidates.push(`${node.name || '(unnamed)'} [${materialNames.join(', ')}]`);
          }
          if (!(node instanceof THREE.Mesh)) return;
          node.castShadow = true;
          node.receiveShadow = true;
          node.frustumCulled = false;
          if (node.material) {
            const materials = Array.isArray(node.material) ? node.material : [node.material];
            for (const material of materials) {
              if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
                material.envMapIntensity = Math.max(material.envMapIntensity || 1, 1.15);
                if (/glass|windshield|^window$/i.test(material.name)) {
                  material.transparent = true;
                  material.opacity = /windshield|^window$/i.test(material.name) ? 0.14 : 0.2;
                  material.depthWrite = false;
                  material.roughness = Math.min(material.roughness, 0.16);
                  material.needsUpdate = true;
                }
              }
            }
          }
        });

        // Resolve wheel pivots from the complete imported scene hierarchy.
        // Traverse explicitly because some GLTFLoader builds do not return the
        // named, non-mesh pivot nodes through getObjectByName().
        const wheelNodes = [
          { name: 'WheelFtL', label: 'Wheel.Ft.L', front: true, fallback: 'Nissan_GTR_R35_Nismo-012001' },
          { name: 'WheelFtR', label: 'Wheel.Ft.R', front: true, fallback: 'Nissan_GTR_R35_Nismo-012' },
          { name: 'WheelBkL', label: 'Wheel.Bk.L', front: false, fallback: 'Nissan_GTR_R35_Nismo-007001' },
          { name: 'WheelBkR', label: 'Wheel.Bk.R', front: false, fallback: 'Nissan_GTR_R35_Nismo-007' },
        ];
        const namedNodes = new Map<string, THREE.Object3D>();
        model.traverse((node) => {
          if (node.name) namedNodes.set(node.name, node);
        });
        for (const wheel of wheelNodes) {
          const wheelName = wheel.label;
          const wheelPivot = namedNodes.get(wheel.name) ?? namedNodes.get(wheel.fallback)?.parent;
          if (!wheelPivot || !wheelPivot.parent) {
            console.warn('[R35] Missing wheel assembly:', wheelName);
            continue;
          }
          const originalParent = wheelPivot.parent;
          const steerPivot = new THREE.Group();
          steerPivot.name = wheelName + '.SteerPivot';
          steerPivot.position.copy(wheelPivot.position);
          steerPivot.quaternion.copy(wheelPivot.quaternion);
          steerPivot.scale.copy(wheelPivot.scale);
          originalParent.add(steerPivot);
          originalParent.remove(wheelPivot);
          wheelPivot.position.set(0, 0, 0);
          wheelPivot.quaternion.identity();
          wheelPivot.scale.set(1, 1, 1);
          steerPivot.add(wheelPivot);

          const spinGroup = new THREE.Group();
          spinGroup.name = wheelName + '.Spin';
          const wheelChildren = [...wheelPivot.children];
          for (const child of wheelChildren) {
            wheelPivot.remove(child);
            spinGroup.add(child);
          }
          wheelPivot.add(spinGroup);
          this.r35Wheels.push(spinGroup);
          if (wheel.front) this.r35FrontWheelPivots.push(steerPivot);
        }

        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const horizontalLength = Math.max(size.x, size.z);
        if (!Number.isFinite(horizontalLength) || horizontalLength < 0.001) {
          console.error('[R35] Loaded model has invalid bounds; keeping fallback vehicle.');
          return;
        }
        const scale = 4.9 / horizontalLength;
        model.scale.setScalar(scale);
        const scaledBounds = new THREE.Box3().setFromObject(model);
        const center = scaledBounds.getCenter(new THREE.Vector3());
        model.position.x -= center.x;
        model.position.y -= scaledBounds.min.y;
        model.position.z -= center.z;
        this.r35Model.add(model);

        // Exhaust flames must be attached to the visible imported R35, not the
        // hidden placeholder car rig. Use the measured rear bumper bounds.
        model.updateMatrixWorld(true);
        this.r35Model.updateMatrixWorld(true);
        // setFromObject returns world-space bounds; exhausts are children of
        // r35Model, so convert the bounds back into that parent's local space.
        const parentInverse = new THREE.Matrix4().copy(this.r35Model.matrixWorld).invert();
        const finalBounds = new THREE.Box3().setFromObject(model).applyMatrix4(parentInverse);
        const rearZ = finalBounds.max.z + 0.035;
        const exhaustY = finalBounds.min.y + (finalBounds.max.y - finalBounds.min.y) * 0.30;
        const rearWidth = finalBounds.max.x - finalBounds.min.x;
        const rearLampY = finalBounds.min.y + (finalBounds.max.y - finalBounds.min.y) * 0.34;
        model.traverse((node) => {
          if (!(node instanceof THREE.Mesh) || !node.material) return;
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          for (const material of materials) {
            if (/tail|brake|rear.?light|lamp/i.test(material.name || '')) {
              if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
                material.emissive = new THREE.Color(0x8f0710);
                material.emissiveIntensity = 2.2;
                material.needsUpdate = true;
              } else if (material instanceof THREE.MeshBasicMaterial) {
                material.color.setHex(0xff1826);
              }
            }
          }
        });
        for (const side of [-1, 1]) {
          const rearGlow = new THREE.PointLight(0xff1826, 2.6, 4.2, 2);
          rearGlow.position.set(side * rearWidth * 0.28, rearLampY, rearZ + 0.16);
          this.r35Model.add(rearGlow);
        }

        // 2013 R35 signature: four separate circular rear lamps, two per side.
        // Keep the rings physically attached to the measured rear fascia bounds.
        const lampOuterMat = new THREE.MeshStandardMaterial({
          color: 0x171015, metalness: 0.82, roughness: 0.28,
          emissive: 0x26050a, emissiveIntensity: 0.55,
        });
        const lampLedMat = new THREE.MeshBasicMaterial({
          color: 0xff3448, toneMapped: false,
        });
        const lampOuterGeo = new THREE.TorusGeometry(0.128, 0.032, 10, 32);
        const lampLedGeo = new THREE.TorusGeometry(0.098, 0.018, 8, 32);
        const lampY = finalBounds.min.y + (finalBounds.max.y - finalBounds.min.y) * 0.39;
        const lampSpacing = rearWidth * 0.115;
        const lampSide = rearWidth * 0.285;
        for (const side of [-1, 1]) {
          for (const offset of [-lampSpacing, lampSpacing]) {
            const lamp = new THREE.Group();
            lamp.name = 'R35_Round_Tail_Lamp';
            lamp.position.set(side * lampSide + offset, lampY, rearZ + 0.045);
            const housing = new THREE.Mesh(lampOuterGeo, lampOuterMat);
            const ledRing = new THREE.Mesh(lampLedGeo, lampLedMat);
            lamp.add(housing, ledRing);
            this.r35Model.add(lamp);
          }
        }
        const exhaustX = (finalBounds.max.x - finalBounds.min.x) * 0.18;
        // Twin exhaust outlets sit low on the rear valance. Keep each flame
        // just outside the bumper so the camera sees two distinct jets.
        const exhaustOutletY = finalBounds.min.y + (finalBounds.max.y - finalBounds.min.y) * 0.22;
        const coneGeo = new THREE.ConeGeometry(0.024, 0.065, 14);
        coneGeo.rotateX(Math.PI / 2);
        const coreGeo = new THREE.ConeGeometry(0.012, 0.045, 12);
        coreGeo.rotateX(Math.PI / 2);
        for (const x of [-exhaustX, exhaustX]) {
          const flame = new THREE.Group();
          flame.name = 'R35_Exhaust_Flame';
          flame.position.set(x, exhaustOutletY, rearZ + 0.10);
          flame.visible = false;
          const outer = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({
            color: 0xff4b0b, transparent: true, opacity: 0.98,
            blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false,
          }));
          const inner = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({
            color: 0xffdf8a, transparent: true, opacity: 1,
            blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
          }));
          outer.position.z = 0.012;
          inner.position.z = 0.01;
          flame.add(outer, inner);
          this.r35Model.add(flame);
          this.r35ExhaustFlames.push(flame);
        }

        const attachedSystems = [
          this.playerCar.turretMount,
          this.playerCar.shotgunBarrels,
          this.playerCar.mgBarrel,
          this.playerCar.muzzleFlashGroup,
          this.playerCar.headlightPool,
          ...this.playerCar.sprayPlumes,
          ...this.playerCar.brakeHalos,
          this.playerCar.redTrail,
        ];
        for (const object of attachedSystems) {
          object.parent?.remove(object);
          this.r35Model.add(object);
        }

        this.playerCar.group.visible = false;
        this.r35Loaded = true;
        // Keep the exterior R35 body hidden in first-person so it cannot occlude the driver's view.
        this.cockpit.group.visible = false;
        this.r35Model.visible = true;
        console.info('[R35] mirror candidates', mirrorCandidates);
        console.info('[R35] GLB vehicle loaded', { asset: '2013 Nissan GT-R Black Edition',
          dimensions: { x: size.x, y: size.y, z: size.z },
          scale,
          animatedWheelAssemblies: this.r35Wheels.length,
          steerableFrontWheels: this.r35FrontWheelPivots.length,
        });
      },
      undefined,
      (error) => {
        this.r35Loaded = false;
        this.r35Model.visible = false;
        this.playerCar.group.visible = false;
        console.error('[R35] Failed to load /R35.glb; the legacy placeholder vehicle is intentionally hidden.', error);
      },
    );
  }

  private updateVisuals(dt: number): void {
    const p = this.state.player;
    const t = this.state.terror;
    const sm = sampleTrack(p.s);

    // Orient player rig flush on road, then rotate by independent world-space yawOffset!
    const carX = sm.x + sm.rx * p.d;
    const carY = sm.y + 1.32;
    const carZ = sm.z + sm.rz * p.d;
    this.playerRig.position.set(carX, carY, carZ);
    _tmpTarget.set(carX + sm.tx * 20, sm.y + sm.ty * 20 + 1.24, carZ + sm.tz * 20);
    this.playerRig.lookAt(_tmpTarget);
    // Flip 180 deg because lookAt points +Z toward target while cockpit hood is -Z, then apply manual heading yaw
    this.playerRig.rotateY(Math.PI - p.yawOffset);

    // Dynamic chassis roll (reacts to steering & lateral load) + squat/dive pitch + aero downforce drop
    this.smoothedSteer = THREE.MathUtils.damp(this.smoothedSteer, p.steerAngle, 10, dt);
    const roadBump = Math.sin(p.s * 0.48) * 0.015 * (p.speed / 45);
    const accelSquat = this.input.throttle ? 0.022 : this.input.brake ? -0.03 : 0;
    const targetPitch = (this.state.nitroActive ? 0.034 : accelSquat) + this.state.weapons.recoil * 0.022 + roadBump;
    this.smoothedPitch = THREE.MathUtils.damp(this.smoothedPitch, targetPitch, 14, dt);

    const targetRoll = THREE.MathUtils.clamp(
      p.lateralVel * 0.0042 + this.smoothedSteer * (p.speed / 56) * 0.032,
      -0.065,
      0.065
    );
    this.smoothedRoll = THREE.MathUtils.damp(this.smoothedRoll, targetRoll, 9.5, dt);

    const downforceDrop = -(p.speed / 72) * 0.048;
    const bumpBounce = Math.sin(p.s * 0.42) * 0.014 * (p.speed / 50);
    this.playerCar.group.position.y = -1.27 + downforceDrop + bumpBounce;
    this.playerCar.group.rotation.z = -this.smoothedRoll;
    this.playerCar.group.rotation.x = this.smoothedPitch;
    this.r35Model.position.y = this.playerCar.group.position.y;
    this.r35Model.rotation.copy(this.playerCar.group.rotation);

    const shakeAmt = t.trauma * t.trauma;
    const sx = (Math.random() - 0.5) * 0.09 * shakeAmt;
    const sy = (Math.random() - 0.5) * 0.08 * shakeAmt;
    const sz = (Math.random() - 0.5) * 0.04 * shakeAmt;

    const isChase = this.cameraMode === 'chase';
    // The imported complete R35 model supplies both exterior and cabin geometry.
    // Keep it present in cockpit view so the real dashboard, seats and wheel surround the camera.
    // The generic placeholder cockpit must never render over the imported R35 interior.
    // Show the compact fallback dashboard only while the imported cabin is unavailable.
    this.cockpit.group.visible = !isChase && !this.r35CockpitLoaded;
    this.playerCar.group.visible = false;
    // The exterior shell must never be drawn from the driver's eye point.
    this.r35Model.visible = isChase && this.r35Loaded &&
      (p.respawnShieldTimer <= 0 || Math.floor(this.state.elapsedTime * 16) % 2 === 0);
    this.r35CockpitInterior.visible = !isChase && this.r35CockpitLoaded;

    const aspect = this.mainCamera.aspect || 1.6;
    const isPortrait = aspect < 1.0;

    if (isChase) {
      // Flagship low cinematic GT chase camera matching Screenshot #2 (LOCAL to playerRig)!
      this.smoothedCamX = THREE.MathUtils.damp(this.smoothedCamX, -this.smoothedSteer * 0.65, 6, dt);
      const camZ = isPortrait ? 7.8 : 6.15;
      const camY = isPortrait ? 1.56 : 1.12;
      const pitchDown = isPortrait ? -0.13 : -0.1;
      const yawTurn = -this.smoothedSteer * 0.045;
      const roll = THREE.MathUtils.clamp(-this.smoothedSteer * 0.048 - this.smoothedRoll * 0.35, -0.06, 0.06) + sz;
      this.mainCamera.position.set(this.smoothedCamX + sx, camY + sy + (this.state.nitroActive ? -0.07 : 0), camZ);
      this.mainCamera.rotation.set(pitchDown, yawTurn, roll);
    } else {
      const latRoll = THREE.MathUtils.clamp(-p.lateralVel * 0.008 - this.smoothedSteer * 0.042, -0.09, 0.09);
      // Driver-eye camera sits inside the imported 2013 R35 cabin.
      // The model's normalized ground plane is at -1.27 relative to the rig;
      // this eye height places the view around the driver's seated eye line.
      // Eye line is aligned to the imported model's actual driver seat and wheel.
      // Portrait framing needs a slightly higher, more forward driver eye point:
      // the narrower horizontal field of view otherwise lets the bonnet dominate.
      // Dedicated cockpit coordinates place the driver eye above the seat,
      // behind the steering wheel, and offset to the left-hand driving position.
      this.mainCamera.position.set(
        -0.36 + sx * 0.06,
        0.04 + sy * 0.05,
        isPortrait ? 0.55 : 0.22
      );
      this.mainCamera.rotation.set(
        this.smoothedPitch,
        -this.smoothedSteer * 0.012,
        latRoll + sz
      );
    }

    // Keep the chase camera's cinematic framing while giving cockpit mode a little
    // more horizontal context for the hood, mirrors and road edges.
    const baseFov = isPortrait ? (this.cameraMode === 'cockpit' ? 96 : 72) : this.cameraMode === 'cockpit' ? 78 : 62;
    const targetFov = Math.min(85, baseFov + (p.speed / 72) * (this.cameraMode === 'cockpit' ? 2.5 : 11) + (this.state.nitroActive ? 2 : 8));
    if (Math.abs(this.mainCamera.fov - targetFov) > 0.08) {
      this.mainCamera.fov = THREE.MathUtils.damp(this.mainCamera.fov, targetFov, 7, dt);
      this.mainCamera.updateProjectionMatrix();
    }

    // Animate only the uploaded R35 wheel assemblies; never use the old vehicle as fallback.
    if (this.r35Loaded) {
      for (const wh of this.r35Wheels) wh.rotation.z -= (p.speed / 0.36) * dt;
      for (const fp of this.r35FrontWheelPivots) fp.rotation.y = -this.smoothedSteer * 0.34;
    }
    const isBraking = this.input.brake;
    this.playerCar.brakeGlowMat.color.setHex(isBraking ? 0xff7777 : 0xff3038);
    for (const bh of this.playerCar.brakeHalos) {
      (bh.material as THREE.SpriteMaterial).opacity = isBraking ? 0.98 : 0.78;
      bh.scale.set(isBraking ? 2.45 : 1.9, isBraking ? 1.05 : 0.88, 1);
    }
    const gearShiftPop =
      this.input.throttle &&
      p.speed > 24 &&
      Math.sin(this.state.elapsedTime * 54) > 0.965;
    const exhaustPulse = this.input.throttle && p.speed > 24 && Math.sin(this.state.elapsedTime * 54) > 0.975;
    const showFlames = this.state.nitroActive || gearShiftPop || exhaustPulse;
    for (const fl of this.r35ExhaustFlames) {
      fl.visible = showFlames;
      if (!showFlames) continue;
      const outer = fl.children[0] as THREE.Mesh;
      const inner = fl.children[1] as THREE.Mesh;
      const outerMat = outer.material as THREE.MeshBasicMaterial;
      const innerMat = inner.material as THREE.MeshBasicMaterial;
      outerMat.opacity = this.state.nitroActive ? 0.72 : 0.48;
      innerMat.opacity = this.state.nitroActive ? 0.82 : 0.58;
      outerMat.color.setHex(0xff4b0b);
      innerMat.color.setHex(0xffdf8a);
      const pulse = 0.86 + Math.random() * 0.34;
      fl.scale.set(0.72 * pulse, 0.72 * pulse, 0.70 + Math.random() * 0.18);
    }
    const sprayAmt = Math.min(0.42, (p.speed / 58) * 0.36);
    for (let i = 0; i < this.playerCar.sprayPlumes.length; i++) {
      const sp = this.playerCar.sprayPlumes[i];
      (sp.material as THREE.SpriteMaterial).opacity = sprayAmt * (0.75 + Math.sin(this.state.elapsedTime * 22 + i) * 0.25);
      sp.scale.set(2.0 + (p.speed / 45) * 1.6, 1.1 + (p.speed / 55) * 0.9, 1);
    }

    // Live GT cockpit controls: wheel + attached gloves rotate together at a 55-degree lock.
    this.cockpit.steeringWheel.rotation.z = -this.smoothedSteer * THREE.MathUtils.degToRad(55);
    if (this.r35CockpitSteeringWheel) {
      this.r35CockpitSteeringWheel.rotation.z = -this.smoothedSteer * THREE.MathUtils.degToRad(55);
    }
    const speedKmh = Math.max(0, p.speed * 3.6);
    const gear = THREE.MathUtils.clamp(Math.floor(speedKmh / 42) + 1, 1, 6);
    const gearProgress = THREE.MathUtils.clamp((speedKmh - (gear - 1) * 42) / 42, 0, 1);
    const rpm = Math.round(900 + gearProgress * 6200 + (this.input.throttle ? 260 : 0));
    const boostBar = this.state.nitroActive ? 1.45 : this.input.throttle ? 0.85 : 0.25;
    this.cockpit.updateDashboard(speedKmh, rpm, gear, boostBar);
    const rpmRatio = THREE.MathUtils.clamp((rpm - 900) / 6500, 0, 1);
    const litCount = Math.ceil(rpmRatio * this.cockpit.rpmLeds.length);
    const redlineBlink = rpm > 6500 && Math.sin(this.state.elapsedTime * 36) > 0;
    for (let i = 0; i < this.cockpit.rpmLeds.length; i++) {
      const mat = this.cockpit.rpmLeds[i].material as THREE.MeshBasicMaterial;
      const on = i < litCount || redlineBlink;
      if (!on) mat.color.setHex(0x181c22);
      else if (i < 6) mat.color.setHex(0x22c55e);
      else if (i < 10) mat.color.setHex(0xf59e0b);
      else mat.color.setHex(0xef4444);
    }

    // Weapon mount visual switch + recoil + radial star muzzle flash (BOTH cockpit & roof turret!)
    const isShotgun = this.state.weapons.active === 'shotgun';
    this.cockpit.shotgunBarrels.visible = isShotgun;
    this.cockpit.mgBarrel.visible = !isShotgun;
    this.cockpit.weaponMount.position.z = -1.78 + this.state.weapons.recoil * 0.18;
    this.cockpit.weaponMount.rotation.y = -this.smoothedSteer * 0.12;
    this.cockpit.muzzleFlashGroup.scale.setScalar(0.7 + t.muzzleFlash * 0.45);
    this.cockpit.muzzleFlashGroup.rotation.z = this.state.elapsedTime * 27;
    this.cockpit.muzzleFlashGroup.children.forEach((child) => {
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.opacity = t.muzzleFlash * 0.92;
    });

    this.playerCar.shotgunBarrels.visible = isShotgun;
    this.playerCar.mgBarrel.visible = !isShotgun;
    this.playerCar.turretMount.position.z = -1.25 + this.state.weapons.recoil * 0.18;
    this.playerCar.turretMount.rotation.y = -this.smoothedSteer * 0.15;
    this.playerCar.muzzleFlashGroup.scale.setScalar(0.85 + t.muzzleFlash * 0.9);
    this.playerCar.muzzleFlashGroup.rotation.z = this.state.elapsedTime * 31;
    this.playerCar.muzzleFlashGroup.children.forEach((child) => {
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.opacity = t.muzzleFlash * 0.98;
    });

    this.muzzleLight.intensity = t.muzzleFlash * 28;

    // Dynamic storm sky drift (outer storm canopy + faster inner translucent cloud veil)
    this.skyDome.rotation.y += dt * 0.006;
    this.cloudVeil.rotation.y -= dt * 0.018;

    // World-space vertical raindrops (-Y) colliding with wet asphalt to spawn splash ripples
    for (let i = 0; i < this.rainDrops.length; i++) {
      const drop = this.rainDrops[i];
      drop.y -= drop.speed * dt;
      if (drop.y <= drop.groundY) {
        if (drop.onRoad) {
          const sp = this.rainSplashes[this.splashCursor];
          this.splashCursor = (this.splashCursor + 1) % this.rainSplashes.length;
          sp.active = true;
          sp.x = drop.x;
          sp.y = drop.groundY + 0.006;
          sp.z = drop.z;
          sp.life = 0;
          sp.maxLife = 0.34 + Math.random() * 0.18;
          sp.scale = 0.16 + Math.random() * 0.12;
        }
        const aheadS = p.s - 3 + Math.random() * 62;
        const latD = (Math.random() - 0.5) * 18;
        const smNew = sampleTrack(aheadS);
        drop.x = smNew.x + smNew.rx * latD;
        drop.y = smNew.y + 8 + Math.random() * 12;
        drop.z = smNew.z + smNew.rz * latD;
        drop.groundY = smNew.y + 0.068;
        drop.onRoad = Math.abs(latD) <= 7.8;
      }
      _tmpDummy.position.set(drop.x, drop.y, drop.z);
      _tmpDummy.rotation.set(0, 0, 0);
      _tmpDummy.scale.set(1, 1, 1);
      _tmpDummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;

    // Animate active road-impact splash ripples expanding outward and fading out cleanly
    for (let i = 0; i < this.rainSplashes.length; i++) {
      const sp = this.rainSplashes[i];
      if (!sp.active) {
        _tmpDummy.position.set(0, -100, 0);
        _tmpDummy.scale.setScalar(0.001);
        _tmpDummy.updateMatrix();
        this.rainSplashMesh.setMatrixAt(i, _tmpDummy.matrix);
        continue;
      }
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sp.active = false;
        _tmpDummy.position.set(0, -100, 0);
        _tmpDummy.scale.setScalar(0.001);
        _tmpDummy.updateMatrix();
        this.rainSplashMesh.setMatrixAt(i, _tmpDummy.matrix);
        continue;
      }
      const prog = sp.life / sp.maxLife;
      const rippleScale = sp.scale * (0.55 + prog * 0.55);
      _tmpDummy.position.set(sp.x, sp.y, sp.z);
      _tmpDummy.rotation.set(0, 0, 0);
      _tmpDummy.scale.set(rippleScale, 1, rippleScale);
      _tmpDummy.updateMatrix();
      this.rainSplashMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this.rainSplashMesh.instanceMatrix.needsUpdate = true;

    // Stamp dynamic wet tire tread tracks behind left & right rear tires (denser during braking/drift)
    if (p.speed > 4) {
      const slipBoost = this.input.brake || Math.abs(p.lateralVel) > 2.2 || p.sideswipeTimer > 0 ? 1.85 : 1.0;
      this.tireMarkAcc += p.speed * dt * slipBoost;
      if (this.tireMarkAcc >= 1.35) {
        this.tireMarkAcc = 0;
        const yawWorld = Math.atan2(sm.tx, sm.tz) - p.yawOffset;
        const fwdX = Math.sin(yawWorld);
        const fwdZ = Math.cos(yawWorld);
        const rightX = Math.cos(yawWorld);
        const rightZ = -Math.sin(yawWorld);
        for (const side of [-1.05, 1.05]) {
          const tx = carX - fwdX * 1.45 + rightX * side;
          const tz = carZ - fwdZ * 1.45 + rightZ * side;
          _tmpDummy.position.set(tx, sm.y + 0.064, tz);
          _tmpDummy.rotation.set(0, yawWorld, 0);
          _tmpDummy.scale.set(1, 1, 1);
          _tmpDummy.updateMatrix();
          this.tireMarkMesh.setMatrixAt(this.tireMarkCursor, _tmpDummy.matrix);
          this.tireMarkCursor = (this.tireMarkCursor + 1) % this.tireMarkMesh.count;
        }
        this.tireMarkMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Windshield wipers sweep & gentle dynamic raindrop run down glass!
    if (t.wiperSweepTimer > 0) {
      const ang = -1.48 + Math.sin(t.wiperSweepTimer * 9.5) * 1.25 + 1.15;
      this.cockpit.wiperLeft.rotation.z = ang;
      this.cockpit.wiperRight.rotation.z = ang;
    } else {
      this.textures.windshieldRainMap.offset.y = (this.textures.windshieldRainMap.offset.y - dt * 0.14) % 1;
      this.cockpit.wiperLeft.rotation.z = THREE.MathUtils.damp(this.cockpit.wiperLeft.rotation.z, -1.48, 6, dt);
      this.cockpit.wiperRight.rotation.z = THREE.MathUtils.damp(this.cockpit.wiperRight.rotation.z, -1.48, 6, dt);
    }

    // Strobe pulse flash sheet
    const strobeMat = this.cockpit.strobeOverlay.material as THREE.MeshBasicMaterial;
    strobeMat.opacity = t.headlightStableTimer > 5.4 ? (t.headlightStableTimer - 5.4) * 0.55 : 0;

    // Flickering headlights brightness + projected wet road pool + mist cones
    const tunnelDim = sm.isTunnel ? 0.85 : 1.0;
    const hPow = t.headlightPower * tunnelDim;
    this.headlightLeft.intensity = 72 * hPow;
    this.headlightRight.intensity = 72 * hPow;
    (this.cockpit.headlightPool.material as THREE.MeshBasicMaterial).opacity = 0.26 * hPow;
    (this.playerCar.headlightPool.material as THREE.MeshBasicMaterial).opacity = 0.36 * hPow;
    this.cockpit.headlightCones.children.forEach((child) => {
      ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.2 * hPow;
    });
    this.ambientBounce.intensity = 0.42 + (1 - t.headlightPower) * 0.32;

    // Clinger monster clinging onto windshield (cockpit) OR rear roof/wing (chase)!
    const c = t.clinger;
    if (c.phase === 'none') {
      this.clinger.group.visible = false;
    } else {
      this.clinger.group.visible = true;
      const wobble = Math.sin(this.state.elapsedTime * 16) * 0.04;
      if (isChase) {
        const lungeZ = c.phase === 'approaching' ? 2.8 - c.progress * 1.65 : 1.15;
        this.clinger.group.position.set(c.lateralOffset * 0.7, -0.02 + wobble, lungeZ);
        this.clinger.group.rotation.y = Math.PI;
        this.clinger.group.rotation.x = -0.35;
      } else {
        const lungeZ = c.phase === 'approaching' ? -3.4 + c.progress * 2.38 : -1.04;
        const lungeY = c.phase === 'approaching' ? -0.45 + c.progress * 0.56 : 0.1 + wobble;
        this.clinger.group.position.set(c.lateralOffset, lungeY, lungeZ);
        this.clinger.group.rotation.y = 0;
        this.clinger.group.rotation.x = 0;
      }
      this.clinger.group.rotation.z = Math.sin(this.state.elapsedTime * 11) * 0.08;
      this.clinger.leftArm.rotation.x = Math.sin(this.state.elapsedTime * 18) * 0.18;
      this.clinger.rightArm.rotation.x = -Math.sin(this.state.elapsedTime * 18) * 0.18;
      const flashColor = c.hitFlash > 0 ? 0xffffff : 0x6b6154;
      for (const m of this.clinger.hitMeshes) {
        (m.material as THREE.MeshPhysicalMaterial).color.setHex(flashColor);
      }
    }

    // Subtle distant storm lightning double-flicker in sky, drifting cloud veil & wet road reflections
    if (this.lightningTimer > 0) {
      this.lightningTimer = Math.max(0, this.lightningTimer - dt);
      const pulse = this.lightningTimer > 0.24 ? 1.0 : this.lightningTimer > 0.14 ? 0.18 : 0.72;
      this.hemiLight.intensity = 0.72 + pulse * 0.9;
      (this.cloudVeil.material as THREE.MeshBasicMaterial).opacity = 0.65 + pulse * 0.28;
      this.scratchColor.copy(this.baseFogColor).lerp(this.flashFogColor, pulse * 0.65);
      this.scene.background = this.scratchColor;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(this.scratchColor);
      }
    } else {
      this.hemiLight.intensity = 0.72;
      (this.cloudVeil.material as THREE.MeshBasicMaterial).opacity = 0.65;
      this.scene.background = this.baseFogColor;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(this.baseFogColor);
      }
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = 13 + Math.random() * 9;
        this.lightningTimer = 0.34;
      }
    }

    // Recycle 4 dynamic streetlamp PointLights onto the nearest highway lamps around the player!
    if (this.lampPositions.length > 0 && this.lampLightPool.length > 0) {
      const topIndices: number[] = [];
      const topDistSq: number[] = [];
      for (let i = 0; i < this.lampPositions.length; i++) {
        const lp = this.lampPositions[i];
        const dx = lp.x - carX;
        const dz = lp.z - carZ;
        const dSq = dx * dx + dz * dz;
        if (topIndices.length < this.lampLightPool.length) {
          topIndices.push(i);
          topDistSq.push(dSq);
        } else {
          let maxIdx = 0;
          for (let k = 1; k < topDistSq.length; k++) {
            if (topDistSq[k] > topDistSq[maxIdx]) maxIdx = k;
          }
          if (dSq < topDistSq[maxIdx]) {
            topIndices[maxIdx] = i;
            topDistSq[maxIdx] = dSq;
          }
        }
      }
      for (let k = 0; k < this.lampLightPool.length; k++) {
        const pl = this.lampLightPool[k];
        if (k < topIndices.length && topDistSq[k] < 65 * 65) {
          const lp = this.lampPositions[topIndices[k]];
          pl.position.set(lp.x, lp.y, lp.z);
          pl.color.setHex(lp.isRed ? 0xff3b3b : 0xffbe66);
          pl.intensity = lp.isRed ? 48 : 42;
        } else {
          pl.intensity = 0;
        }
      }
    }

    // Update rival death-cars & move crimson taillight PointLight onto closest rival ahead
    this.wheelSpin += p.speed * dt * 1.8;
    let closestAheadDist = Infinity;
    let closestTailX = 0;
    let closestTailY = -100;
    let closestTailZ = 0;

    for (const r of this.state.rivals) {
      const rig = this.rivalRigs.get(r.id);
      if (!rig) continue;
      // Chase view needs the bright rival body to remain legible at mobile scale;
      // cockpit view restores normal depth testing so nearby cars never paint over the windshield.
      for (const body of rig.hitMeshes) {
        const material = body.material as THREE.Material;
        const depthTest = this.cameraMode !== 'chase';
        if (material.depthTest !== depthTest) {
          material.depthTest = depthTest;
          material.needsUpdate = true;
        }
      }
      rig.group.visible = r.alive;
      if (!r.alive) continue;
      const rw = trackToWorld(r.s, r.d, 0.02);
      rig.group.position.set(rw.x, rw.y + 0.22, rw.z);
      _tmpVec.set(rw.x + rw.sample.tx * 10, rw.y + rw.sample.ty * 10, rw.z + rw.sample.tz * 10);
      rig.group.lookAt(_tmpVec);
      rig.group.rotateY(Math.PI - (r.yawOffset || 0));
      rig.group.rotation.z = THREE.MathUtils.clamp(-r.lateralVel * 0.005, -0.055, 0.055);

      for (const wh of rig.wheels) wh.rotation.x -= (r.speed / 0.41) * dt;
      const previousSpeed = this.rivalPreviousSpeeds.get(r.id) ?? r.speed;
      const rivalBraking = previousSpeed - r.speed > 0.45;
      this.rivalPreviousSpeeds.set(r.id, r.speed);
      rig.tailLightMaterial.color.setHex(rivalBraking ? 0xffffe8 : 0xff343a);
      for (let flameIndex = 0; flameIndex < rig.exhaustFlames.length; flameIndex++) {
        const flame = rig.exhaustFlames[flameIndex];
        const flamePop = r.speed > 24 && Math.sin(this.state.elapsedTime * 23 + flameIndex * 1.7 + r.s * 0.08) > 0.84;
        flame.visible = flamePop;
        const flameMesh = flame.children[0] as THREE.Mesh;
        const flameMat = flameMesh.material as THREE.MeshBasicMaterial;
        flameMat.opacity = flamePop ? 0.82 : 0;
        flameMat.color.setHex(0xff9b33);
        if (flamePop) flame.scale.set(0.88, 0.88, 0.72 + Math.random() * 0.5);
      }
      // Subtle metallic gunfire glint on hit instead of painting entire car flat orange!
      for (const hm of rig.hitMeshes) {
        (hm.material as THREE.MeshStandardMaterial).emissive.setHex(r.hitFlash > 0 ? 0xff7b47 : 0x000000);
        (hm.material as THREE.MeshStandardMaterial).emissiveIntensity = r.hitFlash > 0 ? 0.22 : 0;
      }
      // Red warning lightbar flashes strongly when rammer telegraphs attack!
      const beaconMat = rig.telegraphLights[0].material as THREE.MeshBasicMaterial;
      beaconMat.opacity = r.telegraphTimer > 0 ? 0.45 + Math.abs(Math.sin(this.state.elapsedTime * 28)) * 0.55 : 0;

      const relS = r.s - p.s;
      if (relS > 1 && relS < 55 && relS < closestAheadDist) {
        closestAheadDist = relS;
        closestTailX = rw.x - rw.sample.tx * 2.7;
        closestTailY = rw.y + 0.9;
        closestTailZ = rw.z - rw.sample.tz * 2.7;
      }
    }

    if (!this.hasLoggedRivalGrid) {
      this.hasLoggedRivalGrid = true;
      const gridDebug = this.state.rivals.map((r) => {
        const rig = this.rivalRigs.get(r.id);
        return {
          id: r.id, s: Number(r.s.toFixed(2)), d: Number(r.d.toFixed(2)), alive: r.alive,
          visible: rig?.group.visible,
          position: rig ? [Number(rig.group.position.x.toFixed(2)), Number(rig.group.position.y.toFixed(2)), Number(rig.group.position.z.toFixed(2))] : null,
        };
      });
      const cameraPosition = new THREE.Vector3();
      const cameraDirection = new THREE.Vector3();
      const playerPosition = new THREE.Vector3();
      this.mainCamera.getWorldPosition(cameraPosition);
      this.mainCamera.getWorldDirection(cameraDirection);
      this.playerRig.getWorldPosition(playerPosition);
      console.info('[R35] rival grid debug ' + JSON.stringify({
        player: playerPosition.toArray().map((v) => Number(v.toFixed(2))),
        camera: cameraPosition.toArray().map((v) => Number(v.toFixed(2))),
        direction: cameraDirection.toArray().map((v) => Number(v.toFixed(3))),
        rivals: gridDebug.map((r) => ({...r, children: this.rivalRigs.get(r.id)?.group.children.length, scale: this.rivalRigs.get(r.id)?.group.scale.toArray()})),
      }));
    }

    if (closestAheadDist < Infinity) {
      this.rivalTailLight.position.set(closestTailX, closestTailY, closestTailZ);
      this.rivalTailLight.intensity = 18;
    } else {
      this.rivalTailLight.intensity = 0;
    }

    // Roadside stalkers visibility & eerie sway
    for (let i = 0; i < this.state.stalkers.length; i++) {
      const st = this.state.stalkers[i];
      const mesh = this.stalkerMeshes[i];
      mesh.visible = st.alive;
      if (st.alive) {
        mesh.rotation.z = Math.sin(this.state.elapsedTime * 2.4 + st.phaseOffset) * 0.09;
      }
    }

    // Pickups bobbing & rotating
    for (let i = 0; i < this.state.pickups.length; i++) {
      const pk = this.state.pickups[i];
      const mesh = this.pickupMeshes[i];
      mesh.visible = pk.active;
      if (pk.active) {
        mesh.rotation.y += dt * 1.9;
        _tmpRight.set(mesh.position.x, sampleTrack(pk.s).y + 0.1 + Math.sin(this.state.elapsedTime * 3 + i) * 0.18, mesh.position.z);
        mesh.position.copy(_tmpRight);
      }
    }

    // Pooled particles update
    let anyActive = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const slot = this.particles[i];
      if (!slot.active) continue;
      anyActive = true;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.active = false;
        _tmpDummy.position.set(0, -100, 0);
        _tmpDummy.scale.setScalar(0.001);
      } else {
        slot.vy -= 22 * dt;
        slot.x += slot.vx * dt;
        slot.y += slot.vy * dt;
        slot.z += slot.vz * dt;
        const frac = slot.life / slot.maxLife;
        _tmpDummy.position.set(slot.x, slot.y, slot.z);
        _tmpDummy.scale.setScalar(slot.scale * frac);
        _tmpDummy.rotation.set(slot.life * 6, slot.life * 4, 0);
        _tmpColor.copy(slot.color);
        this.particleMesh.setColorAt(i, _tmpColor);
      }
      _tmpDummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (anyActive && this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Update blazing 3D weapon tracer bolts
    for (const tr of this.tracers) {
      if (!tr.active) continue;
      tr.life -= dt;
      if (tr.life <= 0) {
        tr.active = false;
        tr.mesh.visible = false;
        continue;
      }
      const frac = tr.life / tr.maxLife;
      const mid = _tmpVec.copy(tr.start).lerp(tr.end, 0.5);
      const len = tr.start.distanceTo(tr.end);
      tr.mesh.position.copy(mid);
      tr.mesh.lookAt(tr.end);
      tr.mesh.scale.set(0.75 + frac * 0.5, 0.75 + frac * 0.5, len);
      (tr.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.95;
    }

    // Update spinning ejected golden brass shell casings
    for (let i = 0; i < CASING_COUNT; i++) {
      const cs = this.casings[i];
      if (!cs.active) continue;
      cs.life -= dt;
      if (cs.life <= 0) {
        cs.active = false;
        _tmpDummy.position.set(0, -100, 0);
        _tmpDummy.scale.setScalar(0.001);
      } else {
        cs.vy -= 18 * dt;
        cs.x += cs.vx * dt;
        cs.y += cs.vy * dt;
        cs.z += cs.vz * dt;
        cs.rx += 18 * dt;
        cs.rz += 14 * dt;
        _tmpDummy.position.set(cs.x, cs.y, cs.z);
        _tmpDummy.rotation.set(cs.rx, 0, cs.rz);
        _tmpDummy.scale.setScalar(1);
      }
      _tmpDummy.updateMatrix();
      this.casingMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this.casingMesh.instanceMatrix.needsUpdate = true;

    // Update rival kill fiery explosion fireballs + expanding shockwave rings
    for (const ex of this.explosions) {
      if (!ex.active) continue;
      ex.life -= dt;
      if (ex.life <= 0) {
        ex.active = false;
        ex.group.visible = false;
        continue;
      }
      const pFrac = 1 - ex.life / ex.maxLife;
      ex.core.scale.setScalar(0.7 + pFrac * 4.4);
      (ex.core.material as THREE.MeshBasicMaterial).opacity = (1 - pFrac) * 0.92;
      ex.ring.scale.setScalar(0.5 + pFrac * 7.2);
      (ex.ring.material as THREE.MeshBasicMaterial).opacity = (1 - pFrac) * 0.72;
    }
  }

  private renderFrame(): void {
    const w = this.renderer.domElement.clientWidth || window.innerWidth;
    const h = this.renderer.domElement.clientHeight || window.innerHeight;
    this.ghostInMirror.visible = false;
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.render(this.scene, this.mainCamera);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    // Internal render pacing is adaptive by device class; no user-facing FPS control.
    if (now - this.lastTime < this.frameIntervalMs) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }
    // Fixed-step vehicle physics remains 60 Hz even when mobile rendering is 30 Hz.
    const rawDt = Math.min(0.12, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const fixedStep = 1 / 60;
    this.simulationAccumulator = Math.min(this.simulationAccumulator + rawDt, fixedStep * 4);

    const prevPhase = this.state.phase;
    const events: GameEvent[] = [];
    let simulationSteps = 0;
    while (this.simulationAccumulator >= fixedStep && simulationSteps < 4) {
      events.push(...stepSimulation(this.state, this.input, fixedStep));
      clearOneShotInput(this.input);
      this.simulationAccumulator -= fixedStep;
      simulationSteps += 1;
    }
    if (events.length > 0) this.handleEvents(events);

    if (this.state.phase !== prevPhase) {
      this.syncBodyState(this.state.phase);
      this.emitHud();
    }

    this.audio.updateContinuous(
      rawDt,
      this.state.phase === 'playing',
      Math.min(1, this.state.player.speed / 72),
      this.state.nitroActive,
      this.state.terror.heartbeat
    );

    this.updateVisuals(Math.min(rawDt, 1 / 30));
    this.renderFrame();

    this.hudEmitAcc += rawDt;
    if (this.hudEmitAcc >= 0.095) {
      this.hudEmitAcc = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleBlur);
    window.removeEventListener('resize', this.handleResize);
    this.audio.dispose();
    this.textures.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
  }
}
