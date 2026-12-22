import * as THREE from 'three';
import { buildModularTokyoSkyline } from './cityBuilder';
import { ROAD_HALF_WIDTH, TRACK_LENGTH, TRACK_SEGMENTS, sampleTrack } from './track';
import type { ProceduralTexturePack } from './textures';
import type { AiRole, PickupKind } from './types';

export interface CockpitRig {
  group: THREE.Group;
  steeringWheel: THREE.Group;
  wiperLeft: THREE.Group;
  wiperRight: THREE.Group;
  speedNeedle: THREE.Object3D;
  weaponMount: THREE.Group;
  shotgunBarrels: THREE.Group;
  mgBarrel: THREE.Group;
  muzzleFlashGroup: THREE.Group;
  headlightPool: THREE.Mesh;
  headlightCones: THREE.Group;
  strobeOverlay: THREE.Mesh;
  windshieldGlass: THREE.Mesh;
  rpmLeds: THREE.Mesh[];
  updateDashboard: (speedKmh: number, rpm: number, gear: number, boost: number) => void;
  sideMirrorMaterial: THREE.MeshPhysicalMaterial;
}

export function buildCockpit(textures: ProceduralTexturePack): CockpitRig {
  const group = new THREE.Group();

  const dashMat = new THREE.MeshStandardMaterial({
    map: textures.dashMap,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.16,
  });
  const cabinTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.68,
    metalness: 0.28,
  });
  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2c3440,
    roughness: 0.3,
    metalness: 0.9,
  });
  const brushedAlumMat = new THREE.MeshStandardMaterial({
    color: 0x7e8a98,
    roughness: 0.24,
    metalness: 0.94,
  });
  const weatheredSteelMat = new THREE.MeshStandardMaterial({
    map: textures.rustMap,
    color: 0x454f5d,
    roughness: 0.42,
    metalness: 0.72,
  });
  const hoodMat = new THREE.MeshPhysicalMaterial({
    map: textures.carbonWeaveMap,
    roughnessMap: textures.carPaintRough,
    color: 0x353f4d,
    roughness: 0.24,
    metalness: 0.86,
    clearcoat: 1.0,
    clearcoatRoughness: 0.09,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.76,
    metalness: 0.12,
  });

  // 1. Sculpted wet-clearcoat muscle hood with panel creases, vents & raised power dome
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-1.1, -0.05);
  hoodShape.lineTo(-1.04, 0.045);
  hoodShape.quadraticCurveTo(-0.56, 0.088, 0, 0.1);
  hoodShape.quadraticCurveTo(0.56, 0.088, 1.04, 0.045);
  hoodShape.lineTo(1.1, -0.05);
  hoodShape.closePath();
  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
    depth: 2.52,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  const hood = new THREE.Mesh(hoodGeo, hoodMat);
  hood.position.set(0, -0.52, -3.5);
  hood.rotation.x = 0.028;
  group.add(hood);

  // Power dome cowl + dual dark recessed hood heat-extractor louver vents
  const scoopShape = new THREE.Shape();
  scoopShape.moveTo(-0.29, 0);
  scoopShape.lineTo(-0.22, 0.082);
  scoopShape.lineTo(0.22, 0.082);
  scoopShape.lineTo(0.29, 0);
  scoopShape.closePath();
  const scoopGeo = new THREE.ExtrudeGeometry(scoopShape, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  const scoop = new THREE.Mesh(scoopGeo, gunMetalMat);
  scoop.position.set(0, -0.44, -2.84);
  scoop.rotation.x = 0.028;
  group.add(scoop);

  // Clean flush dual hood heat-extractor vents (zero intersecting z-fighting slats!)
  for (const side of [-1, 1]) {
    const ventGroup = new THREE.Group();
    ventGroup.position.set(side * 0.56, -0.432, -2.28);
    ventGroup.rotation.x = 0.028;
    const louverFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.42), cabinTrimMat);
    ventGroup.add(louverFrame);
    for (let s = -2; s <= 2; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.01, 0.026), gunMetalMat);
      slat.position.set(0, 0.008, s * 0.072);
      ventGroup.add(slat);
    }
    group.add(ventGroup);
  }

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.012, 2.44),
    new THREE.MeshPhysicalMaterial({ color: 0x991b1b, roughness: 0.28, metalness: 0.4, clearcoat: 0.9 })
  );
  stripe.position.set(-0.4, -0.434, -2.24);
  stripe.rotation.x = 0.028;
  group.add(stripe);

  // Twin machined metallic motorsport hood lock pins with ring lanyards (symmetrically clear of weapon mount)
  for (const side of [-1, 1]) {
    const pinBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.01, 14), brushedAlumMat);
    pinBase.position.set(side * 0.78, -0.422, -3.04);
    pinBase.rotation.x = 0.028;
    const pinPost = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.026, 10), gunMetalMat);
    pinPost.position.set(side * 0.78, -0.409, -3.04);
    const pinRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 12), brushedAlumMat);
    pinRing.position.set(side * 0.78, -0.402, -3.04);
    pinRing.rotation.x = Math.PI / 2 + 0.12;
    group.add(pinBase, pinPost, pinRing);
  }

  // Soft amber ground pool projected ahead across wet dark asphalt
  const headlightPool = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 36),
    new THREE.MeshBasicMaterial({
      map: textures.headlightPoolMap,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  headlightPool.rotation.x = -Math.PI / 2;
  headlightPool.position.set(0, -1.24, -19.5);
  group.add(headlightPool);

  // Soft volumetric headlight mist beam cones cutting through fog!
  const headlightCones = new THREE.Group();
  const coneMat = new THREE.MeshBasicMaterial({
    map: textures.headlightConeMap,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const beamH = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 18), coneMat);
    beamH.rotation.x = -Math.PI / 2 + 0.08;
    beamH.position.set(side * 1.15, -0.58, -12.0);
    const beamV = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 17), coneMat);
    beamV.rotation.x = -Math.PI / 2 + 0.08;
    beamV.rotation.y = side * -0.18;
    beamV.rotation.z = Math.PI / 2;
    beamV.position.set(side * 0.98, -0.46, -11.5);
    headlightCones.add(beamH, beamV);
  }
  group.add(headlightCones);

  // 2. Sculpted stitched-leather dashboard cowl with twin circular metallic air vents
  const dashShape = new THREE.Shape();
  dashShape.moveTo(-1.38, -0.15);
  dashShape.lineTo(-1.26, 0.025);
  dashShape.quadraticCurveTo(-0.54, 0.06, -0.26, 0.072);
  dashShape.quadraticCurveTo(0, 0.078, 0.26, 0.058);
  dashShape.quadraticCurveTo(0.76, 0.032, 1.28, 0.018);
  dashShape.lineTo(1.38, -0.15);
  dashShape.closePath();
  const dashGeo = new THREE.ExtrudeGeometry(dashShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  const dash = new THREE.Mesh(dashGeo, dashMat);
  dash.position.set(0, -0.46, -1.06);
  group.add(dash);

  // Driver-oriented digital instrument display with a deep anti-glare binnacle.
  const clusterHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.31, 0.085),
    new THREE.MeshStandardMaterial({ color: 0x070a0f, roughness: 0.48, metalness: 0.34 })
  );
  clusterHousing.position.set(0, -0.12, -0.91);
  group.add(clusterHousing);
  const displayCanvas = document.createElement('canvas');
  displayCanvas.width = 768;
  displayCanvas.height = 384;
  const displayCtx = displayCanvas.getContext('2d');
  if (!displayCtx) throw new Error('Unable to create the GT dashboard 2D canvas context.');
  const displayTexture = new THREE.CanvasTexture(displayCanvas);
  displayTexture.colorSpace = THREE.SRGBColorSpace;
  const updateDashboard = (speedKmh: number, rpm: number, gear: number, boost: number) => {
    const ctx = displayCtx;
    const w = displayCanvas.width;
    const h = displayCanvas.height;
    const rpmRatio = THREE.MathUtils.clamp((rpm - 900) / 6500, 0, 1);
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#071521');
    gradient.addColorStop(1, '#02070c');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(91,157,190,.55)';
    ctx.lineWidth = 5;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#9beeff';
    ctx.font = '700 28px Arial, sans-serif';
    ctx.fillText('GT / MIASMA MOTORSPORT', 28, 42);
    ctx.fillStyle = 'rgba(142,190,211,.55)';
    ctx.font = '600 18px Arial, sans-serif';
    ctx.fillText('ENGINE TELEMETRY', 28, 70);
    ctx.fillStyle = '#f4fbff';
    ctx.font = '800 142px Arial, sans-serif';
    ctx.fillText(String(Math.max(0, Math.round(speedKmh))).padStart(2, '0'), 24, 226);
    ctx.fillStyle = '#8cecff';
    ctx.font = '700 26px Arial, sans-serif';
    ctx.fillText('KM/H', 34, 264);
    ctx.fillStyle = '#f8fbff';
    ctx.font = '800 118px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(gear), 714, 225);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8cecff';
    ctx.font = '700 22px Arial, sans-serif';
    ctx.fillText('GEAR', 610, 264);
    ctx.fillStyle = '#f6b94b';
    ctx.font = '700 23px Arial, sans-serif';
    ctx.fillText('RPM ' + Math.round(rpm).toLocaleString('en-US'), 330, 70);
    ctx.fillStyle = '#c7d7e3';
    ctx.font = '600 20px Arial, sans-serif';
    ctx.fillText('BOOST  ' + boost.toFixed(1) + ' BAR', 330, 264);
    const barX = 330;
    const barY = 94;
    const segW = 34;
    const segGap = 5;
    for (let i = 0; i < 14; i++) {
      const lit = i < Math.ceil(rpmRatio * 14);
      const color = i < 6 ? '#27d17f' : i < 10 ? '#f2c14e' : '#ff4c45';
      ctx.fillStyle = lit ? color : 'rgba(116,143,160,.18)';
      ctx.shadowColor = lit ? color : 'transparent';
      ctx.shadowBlur = lit ? 12 : 0;
      ctx.fillRect(barX + i * (segW + segGap), barY, segW, 15);
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(185,213,228,.55)';
    ctx.font = '600 17px Arial, sans-serif';
    ctx.fillText('OIL  92°C', 330, 306);
    ctx.fillText('WATER  84°C', 500, 306);
    displayTexture.needsUpdate = true;
  };
  updateDashboard(0, 900, 1, 0.0);
  displayTexture.colorSpace = THREE.SRGBColorSpace;
  const displayScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.60, 0.27),
    new THREE.MeshBasicMaterial({ map: displayTexture, toneMapped: false })
  );
  displayScreen.position.set(0, -0.12, -0.862);
  group.add(displayScreen);

  // Lower windshield black vent cowl grille strip
  const cowlMesh = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.03, 0.14), cabinTrimMat);
  cowlMesh.position.set(0, -0.378, -1.02);
  group.add(cowlMesh);

  // Brushed gunmetal cockpit edge trim line + twin circular chrome AC vents
  const dashTrim = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.008, 0.018), brushedAlumMat);
  dashTrim.position.set(0.45, -0.405, -0.495);
  group.add(dashTrim);

  for (const vx of [-0.62, 0.34, 0.72]) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 8, 18), brushedAlumMat);
    bezel.position.set(vx, -0.402, -0.492);
    group.add(bezel);
  }

  // Passenger-side angled carbon-fibre switch console, recessed into the Alcantara tunnel.
  const switchConsole = new THREE.Group();
  switchConsole.position.set(0.73, -0.49, -0.79);
  switchConsole.rotation.x = -0.22;
  switchConsole.rotation.z = -0.10;
  const switchPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.235, 0.035),
    new THREE.MeshStandardMaterial({
      map: textures.carbonWeaveMap,
      color: 0x353b44,
      roughness: 0.34,
      metalness: 0.66,
    })
  );
  switchConsole.add(switchPanel);
  for (let i = 0; i < 5; i++) {
    const x = -0.22 + i * 0.11;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.022), cabinTrimMat);
    base.position.set(x, 0.035, 0.025);
    const toggle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.042, 0.014), brushedAlumMat);
    toggle.position.set(x, 0.061, 0.043);
    toggle.rotation.z = i % 2 === 0 ? -0.22 : 0.22;
    switchConsole.add(base, toggle);
    const indicator = new THREE.Mesh(
      new THREE.CircleGeometry(0.012, 12),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x22d3ee : 0x22c55e })
    );
    indicator.position.set(x, -0.055, 0.021);
    switchConsole.add(indicator);
  }
  for (const [x, color] of [[-0.17, 0x16c7df], [0, 0x20c879], [0.17, 0xf59e0b]] as Array<[number, number]>) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.025, 20), gunMetalMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(x, -0.075, 0.042);
    const dialFace = new THREE.Mesh(new THREE.CircleGeometry(0.025, 20), new THREE.MeshBasicMaterial({ color }));
    dialFace.position.set(x, -0.075, 0.058);
    switchConsole.add(dial, dialFace);
  }
  const safetyGuard = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.09, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x391316, roughness: 0.62, metalness: 0.28 })
  );
  safetyGuard.position.set(0.235, -0.035, 0.035);
  const safetyCover = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.065, 0.016),
    new THREE.MeshPhysicalMaterial({ color: 0x9d2228, roughness: 0.28, metalness: 0.42, clearcoat: 0.8 })
  );
  safetyCover.position.set(0.235, 0.012, 0.052);
  switchConsole.add(safetyGuard, safetyCover);
  group.add(switchConsole);

  // Low, padded Alcantara door cards and a carbon-fibre upper insert on both sides.
  for (const side of [-1, 1]) {
    const doorCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.22, 0.86),
      new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.94, metalness: 0.04 })
    );
    doorCard.position.set(side * 1.08, -0.39, -0.08);
    doorCard.rotation.z = side * -0.08;
    const doorCarbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.075, 0.7),
      new THREE.MeshStandardMaterial({ map: textures.carbonWeaveMap, color: 0x343b45, roughness: 0.42, metalness: 0.55 })
    );
    doorCarbon.position.set(side * 0.91, -0.32, -0.08);
    group.add(doorCard, doorCarbon);
  }

  // Fine stitched seam running across the upper leather dashboard.
  const dashStitch = new THREE.Mesh(
    new THREE.BoxGeometry(2.25, 0.004, 0.006),
    new THREE.MeshBasicMaterial({ color: 0x6c7077 })
  );
  dashStitch.position.set(0, -0.405, -0.535);
  group.add(dashStitch);

  // Subtle hardware warning indicator micro-LEDs
  const ledColors = [0xef4444, 0xf59e0b, 0x10b981];
  ledColors.forEach((hex, idx) => {
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.006, 0.008),
      new THREE.MeshBasicMaterial({ color: hex })
    );
    led.position.set(0.08 + idx * 0.032, -0.402, -0.488);
    group.add(led);
  });

  // The animated legacy needle remains available to the engine API but is
  // hidden because the driver now uses the wide digital racing display above.
  const speedNeedle = new THREE.Group();
  speedNeedle.visible = false;
  group.add(speedNeedle);

  // 3. Exposed tubular GT roll cage: round steel A-pillars and roof crossbar.
  const tubeBetween = (start: THREE.Vector3, end: THREE.Vector3, radius: number, material: THREE.Material) => {
    const axis = new THREE.Vector3().subVectors(end, start);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, axis.length(), 16), material);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
    group.add(mesh);
    return mesh;
  };
  const leftAStart = new THREE.Vector3(-1.20, 0.96, -0.72);
  const leftAEnd = new THREE.Vector3(-1.28, -0.20, -1.03);
  const rightAStart = new THREE.Vector3(1.20, 0.96, -0.72);
  const rightAEnd = new THREE.Vector3(1.28, -0.20, -1.03);
  tubeBetween(leftAStart, leftAEnd, 0.038, gunMetalMat);
  tubeBetween(rightAStart, rightAEnd, 0.038, gunMetalMat);
  tubeBetween(new THREE.Vector3(-1.20, 0.96, -0.72), new THREE.Vector3(1.20, 0.96, -0.72), 0.042, weatheredSteelMat);
  tubeBetween(new THREE.Vector3(-1.22, 0.91, -0.72), new THREE.Vector3(-1.25, 0.40, -0.86), 0.072, cabinTrimMat);
  const roofBrow = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.065, 0.22), cabinTrimMat);
  roofBrow.position.set(0, 0.91, -0.70);
  const roofLiner = new THREE.Mesh(
    new THREE.BoxGeometry(2.38, 0.055, 0.58),
    new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.96 })
  );
  roofLiner.position.set(0, 1.015, -0.20);
  const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.14, 8), gunMetalMat);
  mirrorStem.position.set(0, 0.84, -0.78);
  const rearMirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.075, 0.045),
    new THREE.MeshStandardMaterial({ color: 0x090d13, roughness: 0.22, metalness: 0.72 })
  );
  rearMirror.position.set(0, 0.80, -0.78);
  const rearMirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.39, 0.052),
    new THREE.MeshPhysicalMaterial({ color: 0x34404b, roughness: 0.12, metalness: 0.9, clearcoat: 1 })
  );
  rearMirrorGlass.position.set(0, 0.80, -0.748);
  group.add(roofBrow, roofLiner, mirrorStem, rearMirror, rearMirrorGlass);

  // Subtle fender/door wing mirrors mounted squarely onto the outer lower A-pillar shoulder (zero floating gap)
  const sideMirrorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8c9aa8,
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  for (const side of [-1, 1]) {
    const mirrorUnit = new THREE.Group();
    mirrorUnit.position.set(side * 1.04, -0.32, -0.92);
    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.14), cabinTrimMat);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.115, 0.1), hoodMat);
    housing.position.set(side * 0.075, 0.04, -0.02);
    housing.rotation.y = side * -0.18;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.092), sideMirrorGlassMat);
    glass.position.set(side * 0.075, 0.04, 0.032);
    glass.rotation.y = side * -0.18;
    const signal = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.02, 0.028),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    signal.position.set(side * 0.165, 0.04, -0.018);
    mirrorUnit.add(gusset, housing, glass, signal);
    group.add(mirrorUnit);
  }

  // Compact 5-LED motorsport RPM shift-light bar centered cleanly atop the steering column cowl
  const rpmBarBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.042), cabinTrimMat);
  rpmBarBase.position.set(0, -0.195, -0.76);
  group.add(rpmBarBase);
  const rpmLeds: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.01, 0.012),
      new THREE.MeshBasicMaterial({ color: 0x181c22 })
    );
    led.position.set(-0.18 + i * 0.027, -0.194, -0.737);
    group.add(led);
    rpmLeds.push(led);
  }

  // Subtle wet windshield rain droplet & wiper smear overlay plane
  const windshieldGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 1.35),
    new THREE.MeshBasicMaterial({
      map: textures.windshieldRainMap,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  windshieldGlass.position.set(0, 0.14, -1.0);
  windshieldGlass.rotation.x = 0.24;
  group.add(windshieldGlass);

  // 4. Centered flat-bottom D-shaped sport steering wheel with aluminum Y-spokes & red 12-o'clock marker
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, -0.055, -0.22);
  steeringWheel.scale.setScalar(0.95);
  steeringWheel.rotation.x = -0.32;
  // True hollow D-shaped suede rim. A tube path leaves the center open so
  // the driver can see the live instrument cluster through the wheel.
  const rimPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, -0.09, 0),
    new THREE.Vector3(-0.17, 0.015, 0),
    new THREE.Vector3(-0.145, 0.105, 0),
    new THREE.Vector3(-0.08, 0.165, 0),
    new THREE.Vector3(0, 0.18, 0),
    new THREE.Vector3(0.08, 0.165, 0),
    new THREE.Vector3(0.145, 0.105, 0),
    new THREE.Vector3(0.17, 0.015, 0),
    new THREE.Vector3(0.17, -0.09, 0),
    new THREE.Vector3(0.12, -0.135, 0),
    new THREE.Vector3(-0.12, -0.135, 0),
  ], true, 'centripetal');
  const rimGeo = new THREE.TubeGeometry(rimPath, 72, 0.022, 10, true);
  const rim = new THREE.Mesh(rimGeo, leatherMat);
  rim.position.z = -0.022;
  steeringWheel.add(rim);

  // Sculpted thicker side grip bolsters at 9 & 3 o'clock
  for (const s of [-1, 1]) {
    const bolster = new THREE.Mesh(
      new THREE.TorusGeometry(0.185, 0.024, 10, 8, 0.48),
      leatherMat
    );
    bolster.rotation.z = s === 1 ? -0.24 : Math.PI - 0.24;
    steeringWheel.add(bolster);
  }

  // Driver's gloved hands and forearms, positioned at a natural 9-and-3 grip.
  // They are children of the steering wheel so the grip follows steering input.
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x171b21, roughness: 0.88 });
  const gloveSeamMat = new THREE.MeshStandardMaterial({ color: 0x343c47, roughness: 0.72 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x090d13, roughness: 0.92 });
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 4, 8), sleeveMat);
    arm.position.set(side * 0.205, -0.205, -0.015);
    arm.rotation.z = side * -0.28;
    steeringWheel.add(arm);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 12), gloveMat);
    palm.scale.set(1.02, 0.78, 0.62);
    palm.position.set(side * 0.142, -0.058, 0.035);
    palm.rotation.z = side * -0.2;
    steeringWheel.add(palm);

    // Four curled fingers wrap over the leather rim.
    for (let finger = 0; finger < 4; finger++) {
      const fingerMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.014, 0.047 - finger * 0.003, 3, 6),
        gloveMat
      );
      fingerMesh.position.set(side * (0.158 + finger * 0.006), -0.012 - finger * 0.027, 0.047);
      fingerMesh.rotation.z = side * (0.22 + finger * 0.06);
      steeringWheel.add(fingerMesh);
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), gloveSeamMat);
      knuckle.scale.set(1, 0.55, 0.5);
      knuckle.position.copy(fingerMesh.position);
      knuckle.position.z += 0.009;
      steeringWheel.add(knuckle);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.055, 3, 7), gloveMat);
    thumb.position.set(side * 0.092, -0.085, 0.055);
    thumb.rotation.z = side * 0.92;
    steeringWheel.add(thumb);

    // Raised glove cuff and subtle stitched wrist seam.
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.045, 12), gloveSeamMat);
    cuff.position.set(side * 0.205, -0.285, -0.012);
    cuff.rotation.z = side * -0.28;
    steeringWheel.add(cuff);
  }

  // Red 12-o'clock centering stripe
  const tape = new THREE.Mesh(
    new THREE.TorusGeometry(0.185, 0.022, 8, 8, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xf4c542, roughness: 0.42, metalness: 0.12 })
  );
  tape.rotation.z = Math.PI / 2 - 0.09;
  steeringWheel.add(tape);

  // Leather airbag horn pad + chrome ring emblem
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.044, 20), leatherMat);
  hub.rotation.x = Math.PI / 2;
  const emblemRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 8, 20), brushedAlumMat);
  emblemRing.position.z = 0.024;
  steeringWheel.add(hub, emblemRing);

  // Carbon-fibre button plate, illuminated thumb buttons and dual rotary encoders.
  const buttonPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.245, 0.105, 0.018),
    new THREE.MeshStandardMaterial({ map: textures.carbonWeaveMap, color: 0x333b45, roughness: 0.38, metalness: 0.62 })
  );
  buttonPlate.position.set(0, -0.012, 0.024);
  steeringWheel.add(buttonPlate);
  const wheelButtonColors = [0xfacc15, 0x38bdf8, 0xef4444, 0x22c55e, 0xf97316, 0xa78bfa];
  for (let i = 0; i < wheelButtonColors.length; i++) {
    const side = i < 3 ? -1 : 1;
    const row = i % 3;
    const button = new THREE.Mesh(
      new THREE.CircleGeometry(0.016, 18),
      new THREE.MeshStandardMaterial({ color: wheelButtonColors[i], roughness: 0.32, metalness: 0.18, emissive: wheelButtonColors[i], emissiveIntensity: 0.12 })
    );
    button.position.set(side * (0.055 + row * 0.035), -0.01 - (row % 2) * 0.025, 0.04);
    steeringWheel.add(button);
  }
  for (const side of [-1, 1]) {
    const encoder = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.022, 20), brushedAlumMat);
    encoder.rotation.x = Math.PI / 2;
    encoder.position.set(side * 0.083, -0.095, 0.035);
    const encoderCap = new THREE.Mesh(new THREE.CircleGeometry(0.018, 18), new THREE.MeshBasicMaterial({ color: side < 0 ? 0x1bc8b1 : 0xef665c }));
    encoderCap.position.set(side * 0.083, -0.095, 0.049);
    steeringWheel.add(encoder, encoderCap);
  }

  // Brushed aluminum Y-spokes
  const spokeAngles = [Math.PI, 0, -Math.PI / 2];
  for (const ang of spokeAngles) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.155, 0.014), brushedAlumMat);
    spoke.rotation.z = ang + Math.PI / 2;
    spoke.position.set(Math.cos(ang) * 0.088, Math.sin(ang) * 0.088, -0.002);
    steeringWheel.add(spoke);
  }

  // Behind-wheel aluminum paddle shifters
  for (const side of [-1, 1]) {
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.006), brushedAlumMat);
    paddle.position.set(side * 0.125, 0.03, -0.035);
    paddle.rotation.z = side * -0.18;
    steeringWheel.add(paddle);
  }
  group.add(steeringWheel);

  // 5. Articulated dual-pivot windshield wipers
  const buildWiper = (x: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.35, -1.03);
    const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 10), gunMetalMat);
    knuckle.rotation.x = Math.PI / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.34, 0.012), gunMetalMat);
    arm.position.set(0, 0.16, 0.004);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.56, 0.012), cabinTrimMat);
    blade.position.set(0.01, 0.32, 0.008);
    blade.rotation.z = -0.06;
    pivot.add(knuckle, arm, blade);
    pivot.rotation.z = -1.48;
    return pivot;
  };
  const wiperLeft = buildWiper(-0.68);
  const wiperRight = buildWiper(0.22);
  group.add(wiperLeft, wiperRight);

  // 6. Low-profile passenger-fender tactical weapon turret (unobstructed driver view)
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.78, -0.415, -1.92);

  const mountBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.38), weatheredSteelMat);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.54), gunMetalMat);
  rail.position.set(0, 0.09, -0.2);
  weaponMount.add(mountBase, rail);

  const shotgunBarrels = new THREE.Group();
  const barrelGeo = new THREE.CylinderGeometry(0.034, 0.038, 0.98, 14);
  barrelGeo.rotateX(Math.PI / 2);
  const sbL = new THREE.Mesh(barrelGeo, gunMetalMat);
  sbL.position.set(-0.04, 0.044, -0.45);
  const sbR = new THREE.Mesh(barrelGeo, gunMetalMat);
  sbR.position.set(0.04, 0.044, -0.45);
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.058, 0.46), weatheredSteelMat);
  shroud.position.set(0, 0.044, -0.28);
  const muzzleCollar = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.072, 0.06), brushedAlumMat);
  muzzleCollar.position.set(0, 0.044, -0.84);
  // Side-saddle red 12-gauge shells rack
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a442, roughness: 0.25, metalness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8).rotateZ(Math.PI / 2), shellMat);
    shell.position.set(-0.085, 0.048, -0.14 - i * 0.042);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.016, 8).rotateZ(Math.PI / 2), brassMat);
    cap.position.set(-0.115, 0.048, -0.14 - i * 0.042);
    shotgunBarrels.add(shell, cap);
  }
  shotgunBarrels.add(sbL, sbR, shroud, muzzleCollar);
  weaponMount.add(shotgunBarrels);

  const mgBarrel = new THREE.Group();
  mgBarrel.visible = false;
  const mgTubeGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.12, 8);
  mgTubeGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const tube = new THREE.Mesh(mgTubeGeo, gunMetalMat);
    tube.position.set(Math.cos(a) * 0.032, 0.044 + Math.sin(a) * 0.032, -0.49);
    mgBarrel.add(tube);
  }
  const mgCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.1, 14).rotateX(Math.PI / 2),
    brushedAlumMat
  );
  mgCollar.position.set(0, 0.044, -0.84);
  const ammoDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.09, 14).rotateZ(Math.PI / 2),
    weatheredSteelMat
  );
  ammoDrum.position.set(0.14, 0.03, -0.2);
  mgBarrel.add(mgCollar, ammoDrum);
  weaponMount.add(mgBarrel);

  // Kept unobstructed: no distracting solid laser stick cutting across driver's view

  const muzzleFlashGroup = new THREE.Group();
  muzzleFlashGroup.position.set(0, 0.048, -1.06);
  const mfMat = new THREE.MeshBasicMaterial({
    map: textures.muzzleStarMap,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mfFront = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), mfMat);
  const mfSide = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), mfMat);
  mfSide.rotation.y = Math.PI / 2;
  muzzleFlashGroup.add(mfFront, mfSide);
  weaponMount.add(muzzleFlashGroup);

  group.add(weaponMount);

  const strobeOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 2.2),
    new THREE.MeshBasicMaterial({
      color: 0xdff8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  strobeOverlay.position.set(0, 0.15, -1.15);
  group.add(strobeOverlay);

  return {
    group,
    steeringWheel,
    wiperLeft,
    wiperRight,
    speedNeedle,
    weaponMount,
    shotgunBarrels,
    mgBarrel,
    muzzleFlashGroup,
    headlightPool,
    headlightCones,
    strobeOverlay,
    windshieldGlass,
    rpmLeds,
    updateDashboard,
    sideMirrorMaterial: sideMirrorGlassMat,
  };
}

export interface PlayerCarRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  exhaustFlames: THREE.Group[];
  brakeGlowMat: THREE.MeshBasicMaterial;
  brakeHalos: THREE.Sprite[];
  turretMount: THREE.Group;
  shotgunBarrels: THREE.Group;
  mgBarrel: THREE.Group;
  muzzleFlashGroup: THREE.Group;
  headlightPool: THREE.Mesh;
  sprayPlumes: THREE.Sprite[];
  redTrail: THREE.Mesh;
}

interface LoftStation {
  z: number;
  yFloor: number;
  yBelt: number;
  yRoof: number;
  wBot: number;
  wMax: number;
  wBelt: number;
  wRoof: number;
}

function buildLoftedBodyGeo(stations: LoftStation[]): THREE.BufferGeometry {
  // 13-point closed cross-section from bottom-center -> right side -> roof -> left side -> bottom-center
  // Winding checked: (a, c, b) and (c, d, b) yield outward normals for +Z progression!
  const ringPts = (st: LoftStation): Array<[number, number]> => {
    const { yFloor, yBelt, yRoof, wBot, wMax, wBelt, wRoof } = st;
    const yMid = yFloor + (yBelt - yFloor) * 0.56;
    const yDome = yRoof + 0.045;
    return [
      [0, yFloor],
      [wBot, yFloor + 0.02],
      [wMax, yMid],
      [wBelt, yBelt],
      [wRoof + (wBelt - wRoof) * 0.35, yBelt + (yRoof - yBelt) * 0.56],
      [wRoof, yRoof],
      [0, yDome],
      [-wRoof, yRoof],
      [-(wRoof + (wBelt - wRoof) * 0.35), yBelt + (yRoof - yBelt) * 0.56],
      [-wBelt, yBelt],
      [-wMax, yMid],
      [-wBot, yFloor + 0.02],
    ];
  };

  const ringSize = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = stations[0].z;
  const zSpan = Math.max(0.01, stations[stations.length - 1].z - zMin);

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const pts = ringPts(st);
    const vCoord = (st.z - zMin) / zSpan;
    for (let j = 0; j < ringSize; j++) {
      positions.push(pts[j][0], pts[j][1], st.z);
      uvs.push(j / ringSize, vCoord);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const r0 = i * ringSize;
    const r1 = (i + 1) * ringSize;
    for (let j = 0; j < ringSize; j++) {
      const jNext = (j + 1) % ringSize;
      const a = r0 + j;
      const b = r1 + j;
      const c = r0 + jNext;
      const d = r1 + jNext;
      indices.push(a, c, b, c, d, b);
    }
  }

  // Front nose cap
  const frontCenterIdx = positions.length / 3;
  const st0 = stations[0];
  positions.push(0, (st0.yFloor + st0.yBelt) * 0.5, st0.z - 0.04);
  uvs.push(0.5, 0);
  for (let j = 0; j < ringSize; j++) {
    const jNext = (j + 1) % ringSize;
    indices.push(frontCenterIdx, jNext, j);
  }

  // Rear fascia cap
  const rearCenterIdx = positions.length / 3;
  const stLast = stations[stations.length - 1];
  const lastBase = (stations.length - 1) * ringSize;
  positions.push(0, (stLast.yFloor + stLast.yBelt) * 0.52, stLast.z + 0.03);
  uvs.push(0.5, 1);
  for (let j = 0; j < ringSize; j++) {
    const jNext = (j + 1) % ringSize;
    indices.push(rearCenterIdx, lastBase + j, lastBase + jNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildLoftedCanopyGlassGeo(stations: LoftStation[]): THREE.BufferGeometry {
  // Smooth continuous wrap-around curved glass canopy over cabin stations
  const glassStations = stations.filter((s) => s.yRoof - s.yBelt > 0.07);
  const positions: number[] = [];
  const indices: number[] = [];
  const stripCols = 5; // right-belt -> right-roof -> center -> left-roof -> left-belt

  for (let i = 0; i < glassStations.length; i++) {
    const st = glassStations[i];
    const inset = 0.015;
    const row: Array<[number, number]> = [
      [st.wBelt - 0.04, st.yBelt + 0.04],
      [st.wRoof + (st.wBelt - st.wRoof) * 0.36, st.yBelt + (st.yRoof - st.yBelt) * 0.58 + inset],
      [0, st.yRoof + 0.045 + inset],
      [-(st.wRoof + (st.wBelt - st.wRoof) * 0.36), st.yBelt + (st.yRoof - st.yBelt) * 0.58 + inset],
      [-(st.wBelt - 0.04), st.yBelt + 0.04],
    ];
    for (let j = 0; j < stripCols; j++) {
      positions.push(row[j][0], row[j][1], st.z);
    }
  }

  for (let i = 0; i < glassStations.length - 1; i++) {
    const r0 = i * stripCols;
    const r1 = (i + 1) * stripCols;
    for (let j = 0; j < stripCols - 1; j++) {
      const a = r0 + j;
      const b = r1 + j;
      const c = r0 + j + 1;
      const d = r1 + j + 1;
      indices.push(a, c, b, c, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCurvedGtStations(style: 'player' | 'speedster' | 'rammer' | 'blocker'): LoftStation[] {
  const zList = [
    -2.46, -2.3, -2.02, -1.68, -1.48, -1.24, -0.96, -0.68, -0.34,
    0.02, 0.38, 0.74, 1.08, 1.44, 1.72, 2.02, 2.28, 2.44,
  ];
  const isSuv = style === 'blocker';
  const isInterceptor = style === 'rammer';

  return zList.map((z) => {
    // Plan-view sculpted fender bulges over front (-1.48) and rear (+1.44) axles + pinched waist!
    const frontAxleBulge = Math.exp(-Math.pow((z + 1.48) / 0.42, 2)) * 0.14;
    const rearAxleBulge = Math.exp(-Math.pow((z - 1.44) / 0.46, 2)) * 0.17;
    const noseTaper = z < -1.8 ? Math.pow((-1.8 - z) / 0.68, 1.45) * 0.22 : 0;
    const tailTaper = z > 1.85 ? Math.pow((z - 1.85) / 0.6, 1.4) * 0.1 : 0;

    const baseHalfW = style === 'player' ? 0.99 : isSuv ? 0.98 : 0.95;
    const wMax = Math.max(0.74, baseHalfW + frontAxleBulge + rearAxleBulge - noseTaper - tailTaper);
    const wBot = Math.max(0.68, wMax - 0.08);
    const wBelt = Math.max(0.66, wMax - (isSuv ? 0.06 : 0.11));

    // Longitudinal hood -> beltline -> rear haunch wave
    let yBelt = 0.84;
    if (z < -1.1) {
      const f = (-1.1 - z) / 1.36;
      yBelt = (isSuv ? 0.98 : isInterceptor ? 0.88 : 0.84) - f * f * (isSuv ? 0.18 : 0.34);
    } else if (z > 0.6) {
      const f = (z - 0.6) / 1.84;
      yBelt = (isSuv ? 1.0 : 0.86) + Math.sin(Math.min(1, f) * Math.PI * 0.72) * (isSuv ? 0.08 : 0.11);
    }

    // Fastback greenhouse arc vs interceptor coupe vs armored suv
    let yRoof = yBelt + 0.02;
    let wRoof = wBelt * 0.72;
    if (z >= -1.02 && z <= (isSuv ? 2.15 : 1.98)) {
      const spanStart = -1.02;
      const spanEnd = isSuv ? 2.15 : 1.98;
      const u = (z - spanStart) / (spanEnd - spanStart);
      if (isSuv) {
        const dome = Math.sin(Math.pow(u, 0.75) * Math.PI);
        yRoof = yBelt + dome * 0.66;
        wRoof = wBelt * (0.76 - 0.08 * Math.abs(u - 0.5));
      } else {
        // Low swept GT3 fastback roofline peaking near z = -0.1
        const peakShift = Math.sin(Math.pow(u, 0.82) * Math.PI);
        yRoof = yBelt + peakShift * (style === 'player' ? 0.45 : isInterceptor ? 0.47 : 0.43);
        wRoof = wBelt * (0.74 - 0.16 * Math.abs(u - 0.45));
      }
    }

    const yFloor = z < -2.1 ? 0.23 : z > 2.0 ? 0.28 : isSuv ? 0.31 : 0.2;
    return { z, yFloor, yBelt, yRoof, wBot, wMax, wBelt, wRoof };
  });
}

function createLatheTireGeo(outerR: number, width: number): THREE.LatheGeometry {
  const hw = width * 0.5;
  const rInner = outerR * 0.66;
  const pts = [
    new THREE.Vector2(rInner, -hw * 0.84),
    new THREE.Vector2(outerR * 0.82, -hw),
    new THREE.Vector2(outerR * 0.96, -hw * 0.92),
    new THREE.Vector2(outerR, -hw * 0.72),
    new THREE.Vector2(outerR, hw * 0.72),
    new THREE.Vector2(outerR * 0.96, hw * 0.92),
    new THREE.Vector2(outerR * 0.82, hw),
    new THREE.Vector2(rInner, hw * 0.84),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flagship matte-carbon sculpted widebody GT3/AMG-GT inspired player car!
 * Local -Z is forward, +Y is up, y=0 rests flush on wet asphalt.
 */
export function buildPlayerGtCar(textures: ProceduralTexturePack): PlayerCarRig {
  const group = new THREE.Group();

  const carbonBodyMat = new THREE.MeshPhysicalMaterial({
    map: textures.carbonWeaveMap,
    roughnessMap: textures.carPaintRough,
    color: 0x3b4554,
    roughness: 0.18,
    metalness: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.5,
  });
  const aeroMat = new THREE.MeshStandardMaterial({
    map: textures.carbonWeaveMap,
    color: 0x151a22,
    roughness: 0.24,
    metalness: 0.88,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0xc2cddb,
    roughness: 0.14,
    metalness: 0.98,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x050911,
    roughness: 0.03,
    metalness: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.85,
  });
  const smokedLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x120608,
    roughness: 0.08,
    metalness: 0.4,
    transparent: true,
    opacity: 0.52,
    clearcoat: 1.0,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d11,
    roughness: 0.88,
    metalness: 0.06,
  });
  const caliperMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 6.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  // Sculpted 3D lofted widebody fastback GT body + seamless curved smoked glass shell
  const stations = buildCurvedGtStations('player');
  const bodyMesh = new THREE.Mesh(buildLoftedBodyGeo(stations), carbonBodyMat);
  group.add(bodyMesh);

  const canopyGlass = new THREE.Mesh(buildLoftedCanopyGlassGeo(stations), glassMat);
  group.add(canopyGlass);

  // Front Panamericana-style vertical grille recess + carbon front splitter + dive canards + wing mirrors
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.28, 0.08), aeroMat);
  frontGrille.position.set(0, 0.44, -2.44);
  group.add(frontGrille);

  const splitterCurve = new THREE.BoxGeometry(2.14, 0.05, 0.34);
  const splitter = new THREE.Mesh(splitterCurve, aeroMat);
  splitter.position.set(0, 0.22, -2.41);
  group.add(splitter);

  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 2.25), aeroMat);
    skirt.position.set(side * 1.07, 0.22, -0.02);
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.32), aeroMat);
    canard.position.set(side * 1.02, 0.36, -2.26);
    canard.rotation.z = side * -0.22;
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.05), aeroMat);
    mirrorStem.position.set(side * 0.98, 0.94, -0.62);
    const mirrorShell = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), carbonBodyMat);
    mirrorShell.scale.set(1.2, 0.72, 1.15);
    mirrorShell.position.set(side * 1.1, 0.96, -0.6);
    group.add(skirt, canard, mirrorStem, mirrorShell);
  }

  // Sculpted high-mount swan-neck carbon GT airfoil rear wing (sleekly arched, never boxy!)
  const wingCurveShape = new THREE.Shape();
  wingCurveShape.moveTo(-1.18, 0);
  wingCurveShape.quadraticCurveTo(0, 0.045, 1.18, 0);
  wingCurveShape.lineTo(1.18, -0.04);
  wingCurveShape.quadraticCurveTo(0, 0.005, -1.18, -0.04);
  wingCurveShape.closePath();
  const wingBladeGeo = new THREE.ExtrudeGeometry(wingCurveShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  wingBladeGeo.translate(0, 0, -0.21);
  const wingBlade = new THREE.Mesh(wingBladeGeo, aeroMat);
  wingBlade.position.set(0, 1.48, 2.26);
  wingBlade.rotation.x = 0.14;
  group.add(wingBlade);

  for (const side of [-1, 1]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.3, 0.54), aeroMat);
    endplate.position.set(side * 1.2, 1.45, 2.27);
    const uprightCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.42, 0.94, 2.02),
      new THREE.Vector3(side * 0.42, 1.32, 2.12),
      new THREE.Vector3(side * 0.42, 1.54, 2.22),
      new THREE.Vector3(side * 0.42, 1.49, 2.3),
    ]);
    const strut = new THREE.Mesh(new THREE.TubeGeometry(uprightCurve, 10, 0.032, 6, false), titaniumMat);
    group.add(endplate, strut);
  }

  // Aggressive rear diffuser + strakes
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.28, 0.24), aeroMat);
  diffuser.position.set(0, 0.32, 2.35);
  group.add(diffuser);
  for (const fx of [-0.8, -0.56, -0.32, 0.32, 0.56, 0.8]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.24), aeroMat);
    fin.position.set(fx, 0.32, 2.43);
    group.add(fin);
  }

  // Quad burnt-titanium GT exhaust tips recessed inside rear diffuser + crossed tapered afterburner plumes (hidden at cruise)
  const exGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.16, 14).rotateX(Math.PI / 2);
  const boreGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.04, 12).rotateX(Math.PI / 2);
  const recessGeo = new THREE.BoxGeometry(0.38, 0.14, 0.08);
  const recessMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const exhaustRingMat = new THREE.MeshStandardMaterial({
    color: 0x8da4be,
    roughness: 0.18,
    metalness: 0.96,
  });
  const flamePlaneGeo = new THREE.PlaneGeometry(0.22, 0.66);
  flamePlaneGeo.translate(0, 0.33, 0);
  flamePlaneGeo.rotateX(Math.PI / 2);

  for (const rx of [-0.555, 0.555]) {
    const recess = new THREE.Mesh(recessGeo, recessMat);
    recess.position.set(rx, 0.33, 2.38);
    group.add(recess);
  }

  const exhaustFlames: THREE.Group[] = [];
  for (const ex of [-0.64, -0.47, 0.47, 0.64]) {
    const tip = new THREE.Mesh(exGeo, exhaustRingMat);
    tip.position.set(ex, 0.33, 2.4);
    const bore = new THREE.Mesh(boreGeo, recessMat);
    bore.position.set(ex, 0.33, 2.47);
    const flameMat = new THREE.MeshBasicMaterial({
      map: textures.exhaustFlameMap,
      color: 0x67e8f9,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const flameGroup = new THREE.Group();
    flameGroup.position.set(ex, 0.33, 2.46);
    flameGroup.visible = false;
    const planeA = new THREE.Mesh(flamePlaneGeo, flameMat);
    const planeB = new THREE.Mesh(flamePlaneGeo, flameMat);
    planeB.rotation.z = Math.PI / 2;
    flameGroup.add(planeA, planeB);
    exhaustFlames.push(flameGroup);
    group.add(tip, bore, flameGroup);
  }

  // Smoked dark outer taillight lens + recessed curved AMG-GT twin LED crimson light blades!
  const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.21, 0.1), smokedLensMat);
  tailHousing.position.set(0, 0.79, 2.45);
  group.add(tailHousing);

  const brakeGlowMat = new THREE.MeshBasicMaterial({ color: 0xff2228 });
  const brakeCoreMat = new THREE.MeshBasicMaterial({ color: 0xff9e9e });
  const brakeHalos: THREE.Sprite[] = [];
  const haloSpriteMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xff1a22,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const side of [-1, 1]) {
    const topBlade = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.036, 0.05), brakeGlowMat);
    topBlade.position.set(side * 0.65, 0.83, 2.475);
    topBlade.rotation.y = side * -0.09;
    const topCore = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.014, 0.056), brakeCoreMat);
    topCore.position.set(side * 0.65, 0.83, 2.482);
    topCore.rotation.y = side * -0.09;

    const botBlade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.028, 0.05), brakeGlowMat);
    botBlade.position.set(side * 0.64, 0.755, 2.475);
    botBlade.rotation.y = side * -0.09;

    const halo = new THREE.Sprite(haloSpriteMat);
    halo.position.set(side * 0.66, 0.79, 2.55);
    halo.scale.set(1.5, 0.72, 1);
    brakeHalos.push(halo);
    group.add(topBlade, topCore, botBlade, halo);
  }

  // Long smeared crimson taillight reflection streak onto wet asphalt
  const redTrail = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 8.8),
    new THREE.MeshBasicMaterial({
      map: textures.lampStreakMap,
      color: 0xff242b,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  redTrail.rotation.x = -Math.PI / 2;
  redTrail.position.set(0, 0.07, 6.2);
  group.add(redTrail);

  // Recessed rear license plate with crisp subtle glow
  const plateLed = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.12),
    new THREE.MeshBasicMaterial({ map: textures.plateMap, color: 0x8f9dad })
  );
  plateLed.position.set(0, 0.56, 2.48);
  group.add(plateLed);

  // Curved Lathe tires + concave 6-Y-spoke forged racing rims + cross-drilled discs + red Brembo calipers!
  const archPositions: [number, number, number][] = [
    [-1.02, 0.4, -1.48],
    [1.02, 0.4, -1.48],
    [-1.06, 0.43, 1.44],
    [1.06, 0.43, 1.44],
  ];
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const tireGeoF = createLatheTireGeo(0.4, 0.34);
  const tireGeoR = createLatheTireGeo(0.43, 0.44);
  const rotorGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.08, 18).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.09, 12).rotateZ(Math.PI / 2);
  const rimLipGeo = new THREE.TorusGeometry(0.285, 0.026, 10, 26).rotateY(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.028, 0.27, 0.032);
  const caliperGeo = new THREE.BoxGeometry(0.09, 0.17, 0.095);

  archPositions.forEach(([wx, wy, wz], idx) => {
    const isRear = idx >= 2;
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const wg = new THREE.Group();
    const side = Math.sign(wx);
    const tire = new THREE.Mesh(isRear ? tireGeoR : tireGeoF, tireMat);
    const rotor = new THREE.Mesh(rotorGeo, titaniumMat);
    rotor.position.x = side * (isRear ? 0.09 : 0.065);
    const hub = new THREE.Mesh(hubGeo, aeroMat);
    hub.position.x = side * (isRear ? 0.15 : 0.11);
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(side * (isRear ? 0.1 : 0.075), 0.13, 0.13);
    const rim = new THREE.Mesh(rimLipGeo, titaniumMat);
    rim.position.x = side * (isRear ? 0.205 : 0.155);
    wg.add(tire, rotor, hub, caliper, rim);
    for (let s = 0; s < 6; s++) {
      const sp = new THREE.Mesh(spokeGeo, aeroMat);
      const a = (s / 6) * Math.PI * 2;
      sp.position.set(side * (isRear ? 0.185 : 0.14), Math.cos(a) * 0.135, Math.sin(a) * 0.135);
      sp.rotation.x = a;
      sp.rotation.z = side * -0.14; // concave spoke dish!
      wg.add(sp);
    }
    pivot.add(wg);
    group.add(pivot);
    wheels.push(wg);
    if (!isRear) frontWheelPivots.push(pivot);
  });

  // Dynamic rear tire water spray mist plumes
  const sprayPlumes: THREE.Sprite[] = [];
  for (const side of [-1, 1]) {
    const spMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0x8ea4bc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(spMat);
    sp.position.set(side * 1.15, 0.55, 2.85);
    sp.scale.set(2.4, 1.35, 1);
    sprayPlumes.push(sp);
    group.add(sp);
  }

  // Forward warm-white headlight road pool beaming onto wet asphalt
  const headlightPool = new THREE.Mesh(
    new THREE.PlaneGeometry(15.5, 42),
    new THREE.MeshBasicMaterial({
      map: textures.headlightPoolMap,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  headlightPool.rotation.x = -Math.PI / 2;
  headlightPool.position.set(0, 0.08, -22);
  group.add(headlightPool);

  // Sleek low-profile front hood-cowl recessed combat barrels (keeps pure supercar GT silhouette — zero roof Lego brick!)
  const turretMount = new THREE.Group();
  turretMount.position.set(0.56, 0.85, -1.25);

  const shotgunBarrels = new THREE.Group();
  const sbGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.82, 12).rotateX(Math.PI / 2);
  const sbL = new THREE.Mesh(sbGeo, titaniumMat);
  sbL.position.set(-0.035, 0.02, -0.35);
  const sbR = new THREE.Mesh(sbGeo, titaniumMat);
  sbR.position.set(0.035, 0.02, -0.35);
  const sShroud = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.44), aeroMat);
  sShroud.position.set(0, 0.02, -0.2);
  shotgunBarrels.add(sbL, sbR, sShroud);
  turretMount.add(shotgunBarrels);

  const mgBarrel = new THREE.Group();
  mgBarrel.visible = false;
  const mgTubeGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.9, 8).rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const tube = new THREE.Mesh(mgTubeGeo, titaniumMat);
    tube.position.set(Math.cos(a) * 0.028, 0.02 + Math.sin(a) * 0.028, -0.4);
    mgBarrel.add(tube);
  }
  turretMount.add(mgBarrel);

  const muzzleFlashGroup = new THREE.Group();
  muzzleFlashGroup.position.set(0, 0.03, -0.92);
  const mfMat = new THREE.MeshBasicMaterial({
    map: textures.muzzleStarMap,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mfFront = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), mfMat);
  const mfSide = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mfMat);
  mfSide.rotation.y = Math.PI / 2;
  muzzleFlashGroup.add(mfFront, mfSide);
  turretMount.add(muzzleFlashGroup);

  group.add(turretMount);

  return {
    group,
    wheels,
    frontWheelPivots,
    exhaustFlames,
    brakeGlowMat,
    brakeHalos,
    turretMount,
    shotgunBarrels,
    mgBarrel,
    muzzleFlashGroup,
    headlightPool,
    sprayPlumes,
    redTrail,
  };
}

export interface RivalRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  hitMeshes: THREE.Mesh[];
  telegraphLights: THREE.Mesh[];
  tailLightMaterial: THREE.MeshBasicMaterial;
  exhaustFlames: THREE.Group[];
}

export function buildRivalCar(
  role: AiRole,
  color: number,
  accentColor: number,
  textures: ProceduralTexturePack
): RivalRig {
  const group = new THREE.Group();
  group.scale.setScalar(1.32);
  // Keep each rival's paint readable at phone scale: a dark carbon overlay was
  // crushing the distinct roster colors into nearly identical black silhouettes.
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color,
    emissive: new THREE.Color(accentColor),
    emissiveIntensity: 1.45,
    toneMapped: false,
    roughness: 0.27,
    metalness: 0.58,
    clearcoat: 1.0,
    clearcoatRoughness: 0.11,
    envMapIntensity: 1.6,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x13171d,
    roughness: 0.34,
    metalness: 0.86,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xbac4d0,
    roughness: 0.14,
    metalness: 0.98,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x050911,
    roughness: 0.03,
    metalness: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.75,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d11,
    roughness: 0.88,
    metalness: 0.05,
  });
  const caliperMat = new THREE.MeshBasicMaterial({ color: 0xb91c1c });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 6.6),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const hitMeshes: THREE.Mesh[] = [];
  const style = role === 'blocker' ? 'blocker' : role === 'rammer' ? 'rammer' : 'speedster';
  const stations = buildCurvedGtStations(style);
  const bodyMesh = new THREE.Mesh(buildLoftedBodyGeo(stations), bodyMat);
  group.add(bodyMesh);
  hitMeshes.push(bodyMesh);

  // Robust mobile-visible GT silhouette: the sculpted loft remains the surface detail,
  // while these rounded-volume forms guarantee a readable car body at distance.
  const mobileBodyMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    fog: false,
    toneMapped: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const mobileBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.88, 5.0),
    mobileBodyMat
  );
  mobileBody.position.set(0, 1.18, 0.02);
  mobileBody.renderOrder = 40;
  group.add(mobileBody);

  const mobileCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(1.34, 0.58, 1.92),
    new THREE.MeshBasicMaterial({ color: 0x091522, fog: false, toneMapped: false, depthTest: false })
  );
  mobileCanopy.position.set(0, 1.72, -0.20);
  mobileCanopy.renderOrder = 41;
  group.add(mobileCanopy);

  const canopyGlass = new THREE.Mesh(buildLoftedCanopyGlassGeo(stations), glassMat);
  group.add(canopyGlass);

  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 2.1), trimMat);
    skirt.position.set(side * 1.02, 0.24, -0.02);
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.05), trimMat);
    mirrorArm.position.set(side * 0.96, 0.96, -0.66);
    const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), bodyMat);
    mirrorCap.scale.set(1.2, 0.72, 1.15);
    mirrorCap.position.set(side * 1.08, 0.98, -0.64);
    group.add(skirt, mirrorArm, mirrorCap);
  }

  // Rear diffuser + quad chrome exhausts + license plate
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.24, 0.2), trimMat);
  diffuser.position.set(0, 0.34, 2.34);
  group.add(diffuser);
  const exGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.26, 12).rotateX(Math.PI / 2);
  const boreGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10).rotateX(Math.PI / 2);
  const boreMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const exhaustFlames: THREE.Group[] = [];
  const exhaustFlameGeo = new THREE.PlaneGeometry(0.16, 0.52);
  exhaustFlameGeo.translate(0, 0.26, 0);
  exhaustFlameGeo.rotateX(Math.PI / 2);
  for (const ex of [-0.66, -0.5, 0.5, 0.66]) {
    const tip = new THREE.Mesh(exGeo, chromeMat);
    tip.position.set(ex, 0.34, 2.43);
    const bore = new THREE.Mesh(boreGeo, boreMat);
    bore.position.set(ex, 0.34, 2.55);
    const flameMat = new THREE.MeshBasicMaterial({
      map: textures.exhaustFlameMap, color: 0xff9b33, transparent: true,
      opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const flame = new THREE.Group();
    flame.position.set(ex, 0.34, 2.57);
    flame.visible = false;
    flame.add(new THREE.Mesh(exhaustFlameGeo, flameMat));
    const cross = new THREE.Mesh(exhaustFlameGeo, flameMat);
    cross.rotation.z = Math.PI / 2;
    flame.add(cross);
    exhaustFlames.push(flame);
    group.add(tip, bore, flame);
  }

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.15),
    new THREE.MeshBasicMaterial({ map: textures.plateMap, color: 0xaab4be })
  );
  plate.position.set(0, 0.58, 2.46);
  group.add(plate);

  // GT-R signature: four separate circular LED rings, never a full-width light bar.
  const tailLensMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.24, metalness: 0.45 });
  const tailRingMat = new THREE.MeshBasicMaterial({ color: 0xff252b, toneMapped: false });
  const tailCoreMat = new THREE.MeshBasicMaterial({ color: 0x8f1118, toneMapped: false });
  const tailRingGeo = new THREE.TorusGeometry(0.17, 0.034, 10, 28);
  for (const sx of [-0.78, -0.48, 0.48, 0.78]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.045, 28), tailLensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(sx, 0.84, 2.425);
    const ring = new THREE.Mesh(tailRingGeo, tailRingMat);
    ring.position.set(sx, 0.84, 2.45);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.115, 28), tailCoreMat);
    core.position.set(sx, 0.84, 2.452);
    group.add(lens, ring, core);
  }
  // High-mounted colored rear ID beacon makes each AI rival readable at phone scale.
  const roofBeacon = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.12, 0.14),
    new THREE.MeshBasicMaterial({ color: accentColor, toneMapped: false, fog: false, depthTest: false })
  );
  roofBeacon.position.set(0, 1.68, 0.42);
  roofBeacon.renderOrder = 50;
  group.add(roofBeacon);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff252b, toneMapped: false });

  const glowMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xff2028,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowL = new THREE.Sprite(glowMat);
  glowL.position.set(-0.63, 0.84, 2.48);
  glowL.scale.set(0.72, 0.58, 1);
  const glowR = new THREE.Sprite(glowMat);
  glowR.position.set(0.63, 0.84, 2.48);
  glowR.scale.set(0.72, 0.58, 1);
  group.add(glowL, glowR);

  // Wet asphalt taillight reflection streak
  const roadGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 9.0),
    new THREE.MeshBasicMaterial({
      map: textures.lampStreakMap,
      color: accentColor,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  roadGlow.rotation.x = -Math.PI / 2;
  roadGlow.position.set(0, 0.07, 6.2);
  group.add(roadGlow);

  // Front fascia: grille mesh + splitter + quad projector headlights
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 0.08), trimMat);
  frontGrille.position.set(0, 0.46, -2.42);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.05, 0.24), trimMat);
  splitter.position.set(0, 0.24, -2.42);
  group.add(frontGrille, splitter);

  const headMat = new THREE.MeshBasicMaterial({ color: 0xffd58f });
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.06), headMat);
  headL.position.set(-0.68, 0.68, -2.35);
  const headR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.06), headMat);
  headR.position.set(0.68, 0.68, -2.35);
  group.add(headL, headR);

  const headGlowMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffd58f,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const hgL = new THREE.Sprite(headGlowMat);
  hgL.position.set(-0.68, 0.68, -2.46);
  hgL.scale.set(1.9, 1.25, 1);
  const hgR = new THREE.Sprite(headGlowMat);
  hgR.position.set(0.68, 0.68, -2.46);
  hgR.scale.set(1.9, 1.25, 1);
  group.add(hgL, hgR);

  const rivalHeadPool = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 13.5),
    new THREE.MeshBasicMaterial({
      map: textures.headlightPoolMap,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  rivalHeadPool.rotation.x = -Math.PI / 2;
  rivalHeadPool.position.set(0, 0.06, -9.2);
  group.add(rivalHeadPool);

  // Subtle aggressive GT aero differentiation per rival role
  if (role === 'speedster' || role === 'rammer') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.045, 0.34), trimMat);
    wing.position.set(0, 1.26, 2.2);
    wing.rotation.x = 0.14;
    const endL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.42), trimMat);
    endL.position.set(-1.02, 1.24, 2.2);
    const endR = endL.clone();
    endR.position.x = 1.02;
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.14), chromeMat);
    strutL.position.set(-0.56, 1.08, 2.18);
    const strutR = strutL.clone();
    strutR.position.x = 0.56;
    group.add(wing, endL, endR, strutL, strutR);
  } else {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.24), trimMat);
    spoiler.position.set(0, 1.48, 2.18);
    spoiler.rotation.x = 0.2;
    group.add(spoiler);
  }

  // Curved Lathe wheels with brake rotors & red calipers
  const archPositions: [number, number, number][] = [
    [-0.99, 0.41, -1.48],
    [0.99, 0.41, -1.48],
    [-1.02, 0.41, 1.44],
    [1.02, 0.41, 1.44],
  ];
  const tireGeo = createLatheTireGeo(0.41, 0.34);
  const rotorGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16).rotateZ(Math.PI / 2);
  const rimRingGeo = new THREE.TorusGeometry(0.27, 0.026, 8, 22).rotateY(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.028, 0.25, 0.036);
  const caliperGeo = new THREE.BoxGeometry(0.085, 0.15, 0.09);

  const wheels: THREE.Group[] = [];
  for (const [wx, wy, wz] of archPositions) {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const side = Math.sign(wx);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const rotor = new THREE.Mesh(rotorGeo, chromeMat);
    rotor.position.x = side * 0.06;
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(side * 0.075, 0.13, 0.13);
    const rimRing = new THREE.Mesh(rimRingGeo, chromeMat);
    rimRing.position.x = side * 0.155;
    wg.add(tire, rotor, caliper, rimRing);
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(spokeGeo, trimMat);
      const a = (s / 5) * Math.PI * 2;
      sp.position.set(side * 0.145, Math.cos(a) * 0.125, Math.sin(a) * 0.125);
      sp.rotation.x = a;
      sp.rotation.z = side * -0.12;
      wg.add(sp);
    }
    group.add(wg);
    wheels.push(wg);
  }

  // Subtle flashing beacon strip on roof (invisible unless telegraphing)
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e, transparent: true, opacity: 0 });
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.16), beaconMat);
  beacon.position.set(0, role === 'blocker' ? 1.72 : 1.38, 0.15);
  group.add(beacon);

  // Custom lofted rival meshes are kept out of frustum-culling edge cases on mobile.
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.frustumCulled = false;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      material.fog = false;
    }
  });

  return { group, wheels, hitMeshes, telegraphLights: [beacon, headL, headR], tailLightMaterial: tailMat, exhaustFlames };
}

// Sculpted terrifying realistic corpse-clinger monster (zero box torso or cartoon red balls!)
export function buildClingerMonster(textures: ProceduralTexturePack): {
  group: THREE.Group;
  eyes: THREE.Mesh[];
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  hitMeshes: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const boneMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b6154,
    roughness: 0.78,
    metalness: 0.05,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x453d34,
    roughness: 0.85,
    metalness: 0.04,
  });
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x050203 });
  const hitMeshes: THREE.Mesh[] = [];

  // Shared skeletal "排骨" (exposed bony ribcage + spine + sternum + clavicles + pelvis)
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, -0.22, 0.02);
  spineGroup.rotation.x = 0.16;

  // Vertical spine column + 7 stacked bony vertebrae discs
  const spineRod = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.72, 8), jointMat);
  spineRod.position.set(0, -0.04, -0.09);
  spineGroup.add(spineRod);
  hitMeshes.push(spineRod);

  for (let v = 0; v < 7; v++) {
    const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.04, 0.045, 8), boneMat);
    vert.position.set(0, 0.25 - v * 0.098, -0.09);
    spineGroup.add(vert);
  }

  // Front flat sternum (breastbone plate)
  const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.42, 0.024), boneMat);
  sternum.position.set(0, 0.08, 0.115);
  spineGroup.add(sternum);
  hitMeshes.push(sternum);

  // Horizontal collarbones (clavicles) linking sternum to gaunt shoulders
  for (const side of [-1, 1]) {
    const clavCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.26, 0.11),
      new THREE.Vector3(side * 0.12, 0.275, 0.095),
      new THREE.Vector3(side * 0.25, 0.25, 0.04),
    ]);
    const clav = new THREE.Mesh(new THREE.TubeGeometry(clavCurve, 8, 0.017, 6, false), boneMat);
    spineGroup.add(clav);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), jointMat);
    shoulder.position.set(side * 0.255, 0.24, 0.035);
    spineGroup.add(shoulder);
  }

  // 7 pairs of clearly separated, curved ivory "排骨" rib arches!
  for (let i = 0; i < 7; i++) {
    const ry = 0.22 - i * 0.068;
    const widthScale = i < 4 ? 0.195 + i * 0.014 : 0.23 - (i - 3) * 0.028;
    const depthScale = i < 5 ? 0.115 : 0.09;
    const attachFront = i < 5;
    for (const side of [-1, 1]) {
      const rCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, ry + 0.012, -0.09),
        new THREE.Vector3(side * widthScale * 0.85, ry + 0.004, -0.04),
        new THREE.Vector3(side * widthScale, ry - 0.014, 0.045),
        attachFront
          ? new THREE.Vector3(side * 0.032, ry - 0.022, depthScale)
          : new THREE.Vector3(side * widthScale * 0.45, ry - 0.036, depthScale),
      ]);
      const rib = new THREE.Mesh(new THREE.TubeGeometry(rCurve, 12, 0.018, 6, false), boneMat);
      spineGroup.add(rib);
      hitMeshes.push(rib);
    }
  }

  // Narrow bony pelvis ring at the bottom of the spine
  const pelvis = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 7, 14), boneMat);
  pelvis.scale.set(1.2, 0.62, 0.85);
  pelvis.rotation.x = Math.PI / 2 - 0.2;
  pelvis.position.set(0, -0.38, -0.03);
  spineGroup.add(pelvis);

  group.add(spineGroup);

  // User-supplied photo mapped cleanly onto the monster's head (body untouched!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.24, 0.11);
  headGroup.rotation.z = 0.08;

  const headBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x161214, roughness: 0.9 })
  );
  headBack.scale.set(0.95, 1.2, 0.65);
  headBack.position.set(0, 0, -0.04);
  headGroup.add(headBack);

  const headFaceMat = new THREE.MeshBasicMaterial({
    map: textures.monsterHeadMap,
    color: 0xe6e0da,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
  });
  const headFace = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.45), headFaceMat);
  headFace.position.set(0, 0, 0.068);
  headGroup.add(headFace);
  group.add(headGroup);

  // Hidden eye stubs kept for rig interface compatibility
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.005, 4, 4), socketMat);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.005, 4, 4), socketMat);
  eyeL.visible = false;
  eyeR.visible = false;
  group.add(eyeL, eyeR);

  // Multi-jointed crouched clutching skeletal arms reaching downward & forward onto glass/trunk
  const buildSpindlyArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.22, -0.02, 0.04);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.16, -0.08, 0.1),
      new THREE.Vector3(side * 0.26, -0.22, 0.18),
      new THREE.Vector3(side * 0.32, -0.32, 0.24),
    ]);
    const armTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.019, 8, false), boneMat);
    arm.add(armTube);
    hitMeshes.push(armTube);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), jointMat);
    elbow.position.set(side * 0.16, -0.08, 0.1);
    arm.add(elbow);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), jointMat);
    palm.scale.set(0.95, 1.1, 0.6);
    palm.position.set(side * 0.32, -0.32, 0.24);
    arm.add(palm);

    for (let f = -2; f <= 2; f++) {
      const fCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.32 + f * 0.016, -0.32, 0.24),
        new THREE.Vector3(side * 0.34 + f * 0.024, -0.38 - Math.abs(f) * 0.01, 0.27),
        new THREE.Vector3(side * 0.34 + f * 0.028, -0.43 - Math.abs(f) * 0.015, 0.23),
      ]);
      const finger = new THREE.Mesh(new THREE.TubeGeometry(fCurve, 6, 0.007, 5, false), boneMat);
      arm.add(finger);
    }
    return arm;
  };
  const leftArm = buildSpindlyArm(-1);
  const rightArm = buildSpindlyArm(1);
  group.add(leftArm, rightArm);

  return { group, eyes: [eyeL, eyeR], leftArm, rightArm, hitMeshes };
}

// Tall standing exposed ribcage skeleton ("排骨") roadside stalker with user photo head!
export function buildRoadStalker(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const boneMat = new THREE.MeshPhysicalMaterial({
    color: 0xe3dac5,
    roughness: 0.48,
    metalness: 0.04,
    clearcoat: 0.35,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0xc4b89f,
    roughness: 0.62,
    metalness: 0.04,
  });

  // Central spine column & 9 stacked vertebrae from pelvis to neck
  const spineRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.96, 8), jointMat);
  spineRod.position.set(0, 1.24, 0.06);
  spineRod.rotation.x = 0.12;
  group.add(spineRod);
  for (let v = 0; v < 9; v++) {
    const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.048, 8), boneMat);
    vert.position.set(0, 1.62 - v * 0.095, 0.11 - v * 0.012);
    group.add(vert);
  }

  // Front sternum plate + horizontal clavicles
  const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.48, 0.028), boneMat);
  sternum.position.set(0, 1.38, 0.29);
  sternum.rotation.x = 0.14;
  group.add(sternum);

  for (const side of [-1, 1]) {
    const clav = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 1.56, 0.28),
          new THREE.Vector3(side * 0.14, 1.58, 0.25),
          new THREE.Vector3(side * 0.29, 1.54, 0.18),
        ]),
        8,
        0.022,
        6,
        false
      ),
      boneMat
    );
    group.add(clav);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), jointMat);
    sh.position.set(side * 0.295, 1.53, 0.18);
    group.add(sh);
  }

  // 7 pairs of clearly separated curved ivory "排骨" rib arches!
  for (let i = 0; i < 7; i++) {
    const ry = 1.51 - i * 0.072;
    const widthScale = i < 4 ? 0.22 + i * 0.018 : 0.26 - (i - 3) * 0.032;
    const zBack = 0.09 - i * 0.008;
    const zFront = 0.295 - i * 0.008;
    const attachFront = i < 5;
    for (const side of [-1, 1]) {
      const rCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, ry + 0.014, zBack),
        new THREE.Vector3(side * widthScale * 0.88, ry + 0.004, (zBack + zFront) * 0.45),
        new THREE.Vector3(side * widthScale, ry - 0.016, zFront - 0.07),
        attachFront
          ? new THREE.Vector3(side * 0.034, ry - 0.024, zFront)
          : new THREE.Vector3(side * widthScale * 0.48, ry - 0.038, zFront - 0.02),
      ]);
      const rib = new THREE.Mesh(new THREE.TubeGeometry(rCurve, 12, 0.022, 6, false), boneMat);
      group.add(rib);
    }
  }

  // Pelvis ring + bare skeletal femur/tibia legs standing on the asphalt!
  const pelvis = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.034, 7, 14), boneMat);
  pelvis.scale.set(1.22, 0.62, 0.88);
  pelvis.rotation.x = Math.PI / 2;
  pelvis.position.set(0, 0.82, 0.06);
  group.add(pelvis);

  for (const side of [-1, 1]) {
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 0.8, 0.06),
      new THREE.Vector3(side * 0.15, 0.42, 0.12),
      new THREE.Vector3(side * 0.13, 0.02, 0.06),
    ]);
    const leg = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 8, 0.026, 6, false), boneMat);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), jointMat);
    knee.position.set(side * 0.15, 0.42, 0.12);
    group.add(leg, knee);
  }

  // User-supplied photo mapped cleanly onto the stalker's head!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.88, 0.28);
  headGroup.rotation.z = -0.1;

  const headBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0x161214, roughness: 0.9 })
  );
  headBack.scale.set(0.95, 1.2, 0.65);
  headBack.position.set(0, 0, -0.045);
  headGroup.add(headBack);

  const headFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.58),
    new THREE.MeshBasicMaterial({
      map: textures.monsterHeadMap,
      color: 0xe6e0da,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
    })
  );
  headFace.position.set(0, 0, 0.075);
  headGroup.add(headFace);
  group.add(headGroup);

  // Unnaturally long bare skeletal dangling arms reaching past knees
  for (const side of [-1, 1]) {
    const aCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.295, 1.53, 0.18),
      new THREE.Vector3(side * 0.36, 1.06, 0.25),
      new THREE.Vector3(side * 0.31, 0.56, 0.3),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(aCurve, 8, 0.022, 6, false), boneMat);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), jointMat);
    elbow.position.set(side * 0.355, 1.06, 0.25);
    group.add(arm, elbow);
  }

  return group;
}

export function buildPickupMesh(kind: PickupKind, textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const glowColor = kind === 'repair' ? 0x2dd4bf : kind === 'ammo' ? 0xf59e0b : 0x38bdf8;
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d7e0, roughness: 0.24, metalness: 0.92 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.5, metalness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99c3c, roughness: 0.32, metalness: 0.88 });

  // Soft wet asphalt reflection pool beneath pickup instead of a rigid cartoon ring
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({
      map: textures.lampPoolMap,
      color: glowColor,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.04;
  group.add(pool);

  if (kind === 'nitro') {
    // High-pressure glossy metallic blue NOS Nitrous Oxide cylinder
    const tankPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.02),
      new THREE.Vector2(0.28, 0.14),
      new THREE.Vector2(0.28, 0.88),
      new THREE.Vector2(0.25, 1.02),
      new THREE.Vector2(0.14, 1.15),
      new THREE.Vector2(0.085, 1.22),
      new THREE.Vector2(0.085, 1.32),
      new THREE.Vector2(0.0, 1.32),
    ];
    const tankMat = new THREE.MeshPhysicalMaterial({
      map: textures.nosBottleMap,
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.72,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.18,
    });
    const tank = new THREE.Mesh(new THREE.LatheGeometry(tankPts, 20), tankMat);
    tank.position.y = 0.32;
    tank.rotation.z = 0.18;

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.12, 12), chromeMat);
    neck.position.set(0.0, 1.26, 0);
    tank.add(neck);

    const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 10), brassMat);
    valveStem.position.set(0, 1.39, 0);
    tank.add(valveStem);

    const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 8, 16), darkTrimMat);
    valveWheel.rotation.x = Math.PI / 2;
    valveWheel.position.set(0, 1.48, 0);
    tank.add(valveWheel);

    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.035, 12), chromeMat);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(0.09, 1.38, 0.05);
    tank.add(gauge);

    for (const sy of [0.3, 0.78]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.286, 0.018, 6, 20), darkTrimMat);
      strap.rotation.x = Math.PI / 2;
      strap.position.y = sy;
      tank.add(strap);
    }

    group.add(tank);
  } else if (kind === 'repair') {
    // Red enameled steel mechanic toolbox with twin chrome latches, carry handle & white cross emblem
    const box = new THREE.Group();
    box.position.y = 0.62;

    const redSteelMat = new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      roughness: 0.34,
      metalness: 0.56,
      clearcoat: 0.55,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.12,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.44, 0.48), redSteelMat);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 0.52), darkTrimMat);
    lid.position.y = 0.25;
    box.add(base, lid);

    // Arched chrome carry handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.32, 0),
      new THREE.Vector3(-0.2, 0.48, 0),
      new THREE.Vector3(0.2, 0.48, 0),
      new THREE.Vector3(0.24, 0.32, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.024, 8, false), chromeMat);
    box.add(handle);

    // Twin front & back latches
    for (const side of [-1, 1]) {
      for (const lx of [-0.28, 0.28]) {
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.04), chromeMat);
        latch.position.set(lx, 0.18, side * 0.255);
        box.add(latch);
      }
      // Crisp white first-aid / repair cross emblem
      const crossMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
      const cH = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.02), crossMat);
      const cV = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.02), crossMat);
      cH.position.set(0, -0.02, side * 0.246);
      cV.position.set(0, -0.02, side * 0.246);
      box.add(cH, cV);
    }

    group.add(box);
  } else {
    // Olive-drab heavy military steel ammo can with stamped stencil & brass clamp
    const can = new THREE.Group();
    can.position.y = 0.62;

    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x364030,
      roughness: 0.72,
      metalness: 0.58,
      emissive: 0xd97706,
      emissiveIntensity: 0.08,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: textures.ammoCanMap,
      roughness: 0.66,
      metalness: 0.52,
      emissive: 0xb45309,
      emissiveIntensity: 0.1,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.44), [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      frontMat,
      frontMat,
    ]);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.1, 0.48), darkTrimMat);
    lid.position.y = 0.3;
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.05), brassMat);
    clamp.position.set(0.39, 0.2, 0);
    const bailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.35, 0),
      new THREE.Vector3(-0.18, 0.46, 0),
      new THREE.Vector3(0.18, 0.46, 0),
      new THREE.Vector3(0.22, 0.35, 0),
    ]);
    const bail = new THREE.Mesh(new THREE.TubeGeometry(bailCurve, 10, 0.018, 6, false), chromeMat);
    can.add(body, lid, clamp, bail);
    group.add(can);
  }

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: glowColor,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.y = 0.85;
  halo.scale.set(1.9, 1.9, 1);
  group.add(halo);

  return group;
}

export interface LampPosition {
  x: number;
  y: number;
  z: number;
  isRed: boolean;
}

export interface WorldTrackObjects {
  roadMesh: THREE.Mesh;
  guardrailLeft: THREE.Mesh;
  guardrailRight: THREE.Mesh;
  railPosts: THREE.InstancedMesh;
  reflectors: THREE.InstancedMesh;
  treesGroup: THREE.Group;
  lampPoles: THREE.InstancedMesh;
  lampArms: THREE.InstancedMesh;
  lampHalos: THREE.Group;
  lampPositions: LampPosition[];
  environmentProps: THREE.Group;
  mountains: THREE.Mesh;
  tunnels: THREE.Group;
  startArch: THREE.Group;
}

export function buildWorldTrack(textures: ProceduralTexturePack): WorldTrackObjects {
  const segs = TRACK_SEGMENTS;
  const roadPos: number[] = [];
  const roadUv: number[] = [];
  const roadIdx: number[] = [];

  // Full 3D beveled trapezoidal concrete New Jersey barrier side walls (inner slope + top cap + outer slope!)
  const barrierLPos: number[] = [];
  const barrierLUv: number[] = [];
  const barrierRPos: number[] = [];
  const barrierRUv: number[] = [];
  const barrierIdx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const frac = i / segs;
    const s = frac * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const lx = sm.x - sm.rx * ROAD_HALF_WIDTH;
    const lz = sm.z - sm.rz * ROAD_HALF_WIDTH;
    const rx = sm.x + sm.rx * ROAD_HALF_WIDTH;
    const rz = sm.z + sm.rz * ROAD_HALF_WIDTH;

    roadPos.push(lx, sm.y + 0.05, lz, rx, sm.y + 0.05, rz);
    roadUv.push(0, frac * (TRACK_LENGTH / 14), 1, frac * (TRACK_LENGTH / 14));

    const uLen = frac * (TRACK_LENGTH / 7.5);
    // 4 vertices per cross section: inner flared toe -> inner sloped ridge -> outer top lip -> outer base toe
    const dToeIn = ROAD_HALF_WIDTH + 0.02;
    const dTopIn = ROAD_HALF_WIDTH + 0.3;
    const dTopOut = ROAD_HALF_WIDTH + 0.56;
    const dToeOut = ROAD_HALF_WIDTH + 0.82;
    barrierLPos.push(
      sm.x - sm.rx * dToeIn, sm.y + 0.04, sm.z - sm.rz * dToeIn,
      sm.x - sm.rx * dTopIn, sm.y + 1.02, sm.z - sm.rz * dTopIn,
      sm.x - sm.rx * dTopOut, sm.y + 1.02, sm.z - sm.rz * dTopOut,
      sm.x - sm.rx * dToeOut, sm.y + 0.02, sm.z - sm.rz * dToeOut
    );
    barrierLUv.push(uLen, 0, uLen, 0.45, uLen, 0.65, uLen, 1);

    barrierRPos.push(
      sm.x + sm.rx * dToeIn, sm.y + 0.04, sm.z + sm.rz * dToeIn,
      sm.x + sm.rx * dTopIn, sm.y + 1.02, sm.z + sm.rz * dTopIn,
      sm.x + sm.rx * dTopOut, sm.y + 1.02, sm.z + sm.rz * dTopOut,
      sm.x + sm.rx * dToeOut, sm.y + 0.02, sm.z + sm.rz * dToeOut
    );
    barrierRUv.push(uLen, 0, uLen, 0.45, uLen, 0.65, uLen, 1);

    if (i < segs) {
      const a = i * 2;
      roadIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      const ba = i * 4;
      const bb = (i + 1) * 4;
      barrierIdx.push(
        ba, ba + 1, bb, bb, ba + 1, bb + 1,
        ba + 1, ba + 2, bb + 1, bb + 1, ba + 2, bb + 2,
        ba + 2, ba + 3, bb + 2, bb + 2, ba + 3, bb + 3
      );
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();

  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadMap,
    color: 0x111216,
    roughness: 0.52,
    metalness: 0.035,
    envMapIntensity: 0.42,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    color: 0x7b8086,
    roughness: 0.88,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const railLGeo = new THREE.BufferGeometry();
  railLGeo.setAttribute('position', new THREE.Float32BufferAttribute(barrierLPos, 3));
  railLGeo.setAttribute('uv', new THREE.Float32BufferAttribute(barrierLUv, 2));
  railLGeo.setIndex(barrierIdx);
  railLGeo.computeVertexNormals();
  const guardrailLeft = new THREE.Mesh(railLGeo, concreteMat);

  const railRGeo = new THREE.BufferGeometry();
  railRGeo.setAttribute('position', new THREE.Float32BufferAttribute(barrierRPos, 3));
  railRGeo.setAttribute('uv', new THREE.Float32BufferAttribute(barrierRUv, 2));
  railRGeo.setIndex(barrierIdx);
  railRGeo.computeVertexNormals();
  const guardrailRight = new THREE.Mesh(railRGeo, concreteMat);

  // Heavy concrete barrier top coping posts + glowing curve cat-eye reflector studs
  const postCount = 360;
  const postGeo = new THREE.BoxGeometry(0.28, 0.14, 1.8);
  const railPosts = new THREE.InstancedMesh(
    postGeo,
    new THREE.MeshStandardMaterial({ color: 0x35393f, roughness: 0.9, metalness: 0.1 }),
    postCount
  );
  const refGeo = new THREE.BoxGeometry(0.1, 0.14, 0.24);
  const reflectors = new THREE.InstancedMesh(
    refGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    postCount
  );
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  for (let i = 0; i < postCount / 2; i++) {
    const s = (i / (postCount / 2)) * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const yaw = Math.atan2(sm.tx, sm.tz);
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const side = sideIdx === 0 ? -1 : 1;
      const idx = i * 2 + sideIdx;
      const ox = sm.x + sm.rx * side * (ROAD_HALF_WIDTH + 0.36);
      const oz = sm.z + sm.rz * side * (ROAD_HALF_WIDTH + 0.36);
      dummy.position.set(ox, sm.y + 1.05, oz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      railPosts.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(
        sm.x + sm.rx * side * (ROAD_HALF_WIDTH + 0.18),
        sm.y + 0.86,
        sm.z + sm.rz * side * (ROAD_HALF_WIDTH + 0.18)
      );
      dummy.updateMatrix();
      reflectors.setMatrixAt(idx, dummy.matrix);
      colorTmp.setHex(side === -1 ? 0xf59e0b : 0xdc2626);
      reflectors.setColorAt(idx, colorTmp);
    }
  }
  railPosts.computeBoundingSphere();
  reflectors.computeBoundingSphere();

  // Track clearance helper so NO Tokyo tower ever sits close to or clips ANY highway curve!
  const trackSamplesXZ: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < 160; i++) {
    const sm = sampleTrack((i / 160) * TRACK_LENGTH);
    trackSamplesXZ.push({ x: sm.x, z: sm.z });
  }
  const minTrackDist = (bx: number, bz: number): number => {
    let minD = Infinity;
    for (let i = 0; i < trackSamplesXZ.length; i++) {
      const dx = bx - trackSamplesXZ[i].x;
      const dz = bz - trackSamplesXZ[i].z;
      const d = dx * dx + dz * dz;
      if (d < minD) minD = d;
    }
    return Math.sqrt(minD);
  };

  // Modular procedural Tokyo night skyscrapers across 3 depth belts with stepped, octagonal, residential & commercial silhouettes
  const treesGroup = buildModularTokyoSkyline(textures, minTrackDist);

  // Curved sodium highway streetlamps + glowing fog halos
  const lampCount = 88;
  const poleGeo = new THREE.CylinderGeometry(0.075, 0.12, 7.8, 8);
  poleGeo.translate(0, 3.9, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.65, metalness: 0.75 });
  const lampPoles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
  const armGeo = new THREE.BoxGeometry(2.2, 0.12, 0.12);
  const lampArms = new THREE.InstancedMesh(armGeo, poleMat, lampCount);

  const lampHalos = new THREE.Group();
  const amberHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffb347,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const redHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xef4444,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const lampPositions: LampPosition[] = [];
  const amberPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lampPoolMap,
    color: 0xffc06a,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const redPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lampPoolMap,
    color: 0xff3b3b,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (let i = 0; i < lampCount; i++) {
    const s = (i / lampCount) * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const side = i % 2 === 0 ? -1 : 1;
    const ox = sm.x + sm.rx * side * (ROAD_HALF_WIDTH + 1.35);
    const oz = sm.z + sm.rz * side * (ROAD_HALF_WIDTH + 1.35);
    const yaw = Math.atan2(sm.tx, sm.tz);

    dummy.position.set(ox, sm.y, oz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoles.setMatrixAt(i, dummy.matrix);

    const armX = ox - sm.rx * side * 1.05;
    const armZ = oz - sm.rz * side * 1.05;
    dummy.position.set(armX, sm.y + 7.75, armZ);
    dummy.updateMatrix();
    lampArms.setMatrixAt(i, dummy.matrix);

    if (i % 6 !== 4) {
      const isRed = i % 7 === 0;
      const bulbX = ox - sm.rx * side * 1.95;
      const bulbZ = oz - sm.rz * side * 1.95;
      const sprite = new THREE.Sprite(isRed ? redHaloMat : amberHaloMat);
      sprite.position.set(bulbX, sm.y + 7.55, bulbZ);
      sprite.scale.set(isRed ? 7.6 : 8.6, isRed ? 5.2 : 6.0, 1);
      lampHalos.add(sprite);

      const fixture = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.12, 0.25),
        new THREE.MeshBasicMaterial({ color: isRed ? 0xff3b3b : 0xffd27d })
      );
      fixture.position.set(bulbX, sm.y + 7.66, bulbZ);
      fixture.rotation.y = yaw;
      lampHalos.add(fixture);

      const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 13.5), isRed ? redPoolMat : amberPoolMat);
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.rotation.z = yaw;
      poolMesh.position.set(bulbX - sm.rx * side * 1.8, sm.y + 0.08, bulbZ - sm.rz * side * 1.8);
      lampHalos.add(poolMesh);

      const streakMat = new THREE.MeshBasicMaterial({
        map: textures.lampStreakMap,
        color: isRed ? 0xff3b3b : 0xffbe66,
        transparent: true,
        opacity: isRed ? 0.34 : 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const streak = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 22), streakMat);
      streak.rotation.x = -Math.PI / 2;
      streak.rotation.z = yaw;
      streak.position.set(bulbX - sm.rx * side * 1.8 - sm.tx * 7.5, sm.y + 0.085, bulbZ - sm.rz * side * 1.8 - sm.tz * 7.5);
      lampHalos.add(streak);

      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(4.4, 7.6, 12, 1, true),
        new THREE.MeshBasicMaterial({
          map: textures.lampStreakMap,
          color: isRed ? 0xff2e2e : 0xffb347,
          transparent: true,
          opacity: 0.055,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      cone.position.set(bulbX, sm.y + 3.85, bulbZ);
      lampHalos.add(cone);

      lampPositions.push({ x: bulbX, y: sm.y + 7.1, z: bulbZ, isRed });
    }
  }
  lampPoles.computeBoundingSphere();
  lampArms.computeBoundingSphere();

  // Elevated Concrete Viaduct Deck Underside Girder & Highway Support Piers (replaces ground-clipping!)
  const environmentProps = new THREE.Group();
  const chevronMat = new THREE.MeshBasicMaterial({ map: textures.hazardChevronMap, side: THREE.DoubleSide });
  const signPostMat = new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.72, metalness: 0.65 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xd94e1f, roughness: 0.6 });
  const coneBandMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const viaductMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.88, metalness: 0.14 });

  // Under-road concrete box girder & reinforced viaduct support columns every ~45m
  const pierCount = 64;
  const pierGeo = new THREE.CylinderGeometry(1.05, 1.35, 34, 10);
  const pierMesh = new THREE.InstancedMesh(pierGeo, viaductMat, pierCount);
  const girderGeo = new THREE.BoxGeometry(ROAD_HALF_WIDTH * 1.95, 1.85, TRACK_LENGTH / pierCount + 1.2);
  const girderMesh = new THREE.InstancedMesh(girderGeo, viaductMat, pierCount);
  for (let i = 0; i < pierCount; i++) {
    const s = (i / pierCount) * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const yaw = Math.atan2(sm.tx, sm.tz);
    dummy.position.set(sm.x, sm.y - 17.8, sm.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pierMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sm.x, sm.y - 0.95, sm.z);
    dummy.updateMatrix();
    girderMesh.setMatrixAt(i, dummy.matrix);
  }
  pierMesh.computeBoundingSphere();
  girderMesh.computeBoundingSphere();
  environmentProps.add(pierMesh, girderMesh);

  for (let i = 0; i < 90; i++) {
    const s = (i / 90) * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const yaw = Math.atan2(sm.tx, sm.tz);

    if (Math.abs(sm.curvature) > 0.008) {
      const outerSide = sm.curvature > 0 ? -1 : 1;
      const cx = sm.x + sm.rx * outerSide * (ROAD_HALF_WIDTH + 0.95);
      const cz = sm.z + sm.rz * outerSide * (ROAD_HALF_WIDTH + 0.95);
      const boardGroup = new THREE.Group();
      boardGroup.position.set(cx, sm.y, cz);
      boardGroup.rotation.y = yaw + (outerSide === -1 ? 0.35 : -0.35);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 0.08), signPostMat);
      post.position.y = 1.1;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.95), chevronMat);
      panel.position.y = 2.0;
      if (outerSide === -1) panel.rotation.y = Math.PI;
      boardGroup.add(post, panel);
      environmentProps.add(boardGroup);

      if (i % 2 === 0) {
        for (let dIdx = 0; dIdx < 2; dIdx++) {
          const dx = sm.x + sm.rx * outerSide * (ROAD_HALF_WIDTH - 0.32) + sm.tx * (dIdx * 1.15 - 0.5);
          const dz = sm.z + sm.rz * outerSide * (ROAD_HALF_WIDTH - 0.32) + sm.tz * (dIdx * 1.15 - 0.5);
          const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.88, 10), coneMat);
          drum.position.set(dx, sm.y + 0.48, dz);
          const stripeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.305, 0.18, 10), coneBandMat);
          stripeBand.position.y = 0.18;
          drum.add(stripeBand);
          environmentProps.add(drum);
        }
      }
    }
  }

  // Raised 3D reflective cat's-eye road studs (Botts' dots) down center double-yellow line & lane dividers
  const studSegs = 220;
  const studCount = studSegs * 3;
  const studGeo = new THREE.BoxGeometry(0.13, 0.045, 0.17);
  const studMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const roadStuds = new THREE.InstancedMesh(studGeo, studMat, studCount);
  let studIdx = 0;
  for (let i = 0; i < studSegs; i++) {
    const s = (i / studSegs) * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const yaw = Math.atan2(sm.tx, sm.tz);
    const laneOffsets = [-ROAD_HALF_WIDTH * 0.45, 0, ROAD_HALF_WIDTH * 0.45];
    for (let li = 0; li < 3; li++) {
      const off = laneOffsets[li];
      dummy.position.set(sm.x + sm.rx * off, sm.y + 0.068, sm.z + sm.rz * off);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      roadStuds.setMatrixAt(studIdx, dummy.matrix);
      colorTmp.setHex(li === 1 ? 0xf5b942 : 0xdbeafe);
      roadStuds.setColorAt(studIdx, colorTmp);
      studIdx++;
    }
  }
  roadStuds.computeBoundingSphere();
  environmentProps.add(roadStuds);

  // Raised concrete shoulder drainage curbs running cleanly along both concrete barrier toes
  const curbSegs = 280;
  const curbGeo = new THREE.BoxGeometry(0.46, 0.18, TRACK_LENGTH / curbSegs + 0.25);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x3b4149, roughness: 0.92, metalness: 0.08 });
  const curbs = new THREE.InstancedMesh(curbGeo, curbMat, curbSegs * 2);
  let curbIdx = 0;
  for (let i = 0; i < curbSegs; i++) {
    const s = (i / curbSegs) * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const yaw = Math.atan2(sm.tx, sm.tz);
    for (const side of [-1, 1]) {
      dummy.position.set(
        sm.x + sm.rx * side * (ROAD_HALF_WIDTH - 0.14),
        sm.y + 0.09,
        sm.z + sm.rz * side * (ROAD_HALF_WIDTH - 0.14)
      );
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      curbs.setMatrixAt(curbIdx++, dummy.matrix);
    }
  }
  curbs.computeBoundingSphere();
  environmentProps.add(curbs);

  // Periodic dark steel highway bridge expansion joints catching headlight glint across the road
  const jointCount = 40;
  const jointGeo = new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 - 0.2, 0.025, 0.42);
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.34, metalness: 0.85 });
  const joints = new THREE.InstancedMesh(jointGeo, jointMat, jointCount);
  for (let i = 0; i < jointCount; i++) {
    const s = ((i + 0.5) / jointCount) * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const yaw = Math.atan2(sm.tx, sm.tz);
    dummy.position.set(sm.x, sm.y + 0.06, sm.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    joints.setMatrixAt(i, dummy.matrix);
  }
  joints.computeBoundingSphere();
  environmentProps.add(joints);

  // Seamless continuous elevated expressway acoustic sound barrier walls along outer curbs
  const soundWallCount = 440;
  const swGeo = new THREE.BoxGeometry(0.28, 1.55, 11.2);
  const swMat = new THREE.MeshStandardMaterial({
    color: 0x1d2633,
    roughness: 0.42,
    metalness: 0.62,
  });
  const soundWalls = new THREE.InstancedMesh(swGeo, swMat, soundWallCount);
  const railStripGeo = new THREE.BoxGeometry(0.08, 0.08, 11.2);
  const railStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.26 });
  const railStrips = new THREE.InstancedMesh(railStripGeo, railStripMat, soundWallCount);
  for (let i = 0; i < soundWallCount; i++) {
    const s = (Math.floor(i / 2) / (soundWallCount / 2)) * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const side = i % 2 === 0 ? -1 : 1;
    const off = ROAD_HALF_WIDTH + 1.45;
    dummy.position.set(sm.x + sm.rx * side * off, sm.y + 0.72, sm.z + sm.rz * side * off);
    dummy.rotation.set(0, Math.atan2(sm.tx, sm.tz), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    soundWalls.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sm.x + sm.rx * side * (off - 0.16), sm.y + 1.46, sm.z + sm.rz * side * (off - 0.16));
    dummy.updateMatrix();
    railStrips.setMatrixAt(i, dummy.matrix);
  }
  soundWalls.computeBoundingSphere();
  railStrips.computeBoundingSphere();
  environmentProps.add(soundWalls, railStrips);

  // Real 360-degree Photorealistic Tokyo Night Panorama Ring (Tokyo Tower, Rainbow Bridge & Shinjuku Skyline)
  const cityRingGeo = new THREE.CylinderGeometry(840, 840, 240, 72, 1, true);
  textures.tokyoSkylineMap.repeat.set(1.5, 1);
  const mountains = new THREE.Mesh(
    cityRingGeo,
    new THREE.MeshBasicMaterial({
      map: textures.tokyoSkylineMap,
      color: 0xe6effa,
      side: THREE.BackSide,
      fog: false,
      transparent: true,
      opacity: 0.98,
    })
  );
  mountains.position.y = 42;

  // Modern expressway steel overhead lighting gantries along the longer track
  const tunnels = new THREE.Group();
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.35, metalness: 0.85 });
  const downlightMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
  for (let i = 0; i < segs; i += 44) {
    const s = (i / segs) * TRACK_LENGTH;
    const sm = sampleTrack(s);
    const arch = new THREE.Group();
    arch.position.set(sm.x, sm.y, sm.z);
    arch.rotation.y = Math.atan2(sm.tx, sm.tz);
    const colL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 8.6, 10), gantryMat);
    colL.position.set(-ROAD_HALF_WIDTH - 1.5, 4.3, 0);
    const colR = colL.clone();
    colR.position.x = ROAD_HALF_WIDTH + 1.5;
    const truss = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 3.4, 0.55, 0.65), gantryMat);
    truss.position.set(0, 8.5, 0);
    const lightBarL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.24), downlightMat);
    lightBarL.position.set(-3.4, 8.18, 0);
    const lightBarR = lightBarL.clone();
    lightBarR.position.x = 3.4;
    arch.add(colL, colR, truss, lightBarL, lightBarR);
    tunnels.add(arch);
  }

  // Tall rusted steel start gantry truss arch with solid-backed 国道 666 sign facing -Z!
  const startArch = new THREE.Group();
  const s0 = sampleTrack(112);
  startArch.position.set(s0.x, s0.y, s0.z);
  startArch.rotation.y = Math.atan2(s0.tx, s0.tz);
  const gMat = new THREE.MeshStandardMaterial({
    map: textures.rustMap,
    color: 0x22262c,
    roughness: 0.68,
    metalness: 0.72,
  });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 9.2, 0.68), gMat);
  postL.position.set(-ROAD_HALF_WIDTH - 0.75, 4.6, 0);
  const postR = postL.clone();
  postR.position.x = ROAD_HALF_WIDTH + 0.75;
  const header = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 2.4, 0.65, 0.55), gMat);
  header.position.set(0, 8.7, 0);

  const signBack = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 2.8, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x181e26, roughness: 0.72, metalness: 0.78 })
  );
  signBack.position.set(0, 7.6, -0.34);
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 2.65),
    new THREE.MeshBasicMaterial({ map: textures.highwaySignMap })
  );
  signMesh.position.set(0, 7.6, -0.44);
  signMesh.rotation.y = Math.PI;
  startArch.add(signBack, signMesh);

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const hazardL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.16), beaconMat);
  hazardL.position.set(-5.6, 8.7, -0.38);
  const hazardR = hazardL.clone();
  hazardR.position.x = 5.6;
  const haloL = new THREE.Sprite(redHaloMat);
  haloL.position.set(-5.6, 8.7, -0.58);
  haloL.scale.set(4.2, 2.6, 1);
  const haloR = haloL.clone();
  haloR.position.x = 5.6;
  startArch.add(postL, postR, header, hazardL, hazardR, haloL, haloR);

  return {
    roadMesh,
    guardrailLeft,
    guardrailRight,
    railPosts,
    reflectors,
    treesGroup,
    lampPoles,
    lampArms,
    lampHalos,
    lampPositions,
    environmentProps,
    mountains,
    tunnels,
    startArch,
  };
}
