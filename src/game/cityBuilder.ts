import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import { ROAD_HALF_WIDTH, TRACK_LENGTH, sampleTrack } from './track';

export type BuildingArchetype = 'stepped' | 'residential' | 'octagonal' | 'midrise' | 'tapered' | 'twist';

export interface ModularTowerSpec {
  x: number;
  y: number;
  z: number;
  yaw: number;
  w: number;
  d: number;
  h: number;
  shade: number;
  facadeIdx: 0 | 1 | 2;
  archetype: BuildingArchetype;
  hasCrownTrim: boolean;
  hasSpire: boolean;
  hasBeacon: boolean;
}

function makePrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateModularSkylineData(
  minTrackDist: (x: number, z: number) => number,
  seed = 88421
): ModularTowerSpec[] {
  const rand = makePrng(seed);
  const specs: ModularTowerSpec[] = [];

  // Place randomized multi-zone Tokyo city blocks along & outside the entire expressway loop
  const zoneConfigs = [
    // Inner expressway corridor: varied mid-rise commercial & slender apartments
    { count: 105, minOff: ROAD_HALF_WIDTH + 20, maxOff: ROAD_HALF_WIDTH + 44, minH: 30, maxH: 76, minW: 13, maxW: 26 },
    // Mid-tier Shibuya / Minato towers: stepped & octagonal skyscrapers
    { count: 110, minOff: ROAD_HALF_WIDTH + 48, maxOff: ROAD_HALF_WIDTH + 92, minH: 60, maxH: 142, minW: 16, maxW: 32 },
    // Deep Shinjuku / Bayfront megatower skyline: tall landmark spires
    { count: 92, minOff: ROAD_HALF_WIDTH + 96, maxOff: ROAD_HALF_WIDTH + 168, minH: 92, maxH: 208, minW: 20, maxW: 42 },
  ];

  const archetypes: BuildingArchetype[] = ['stepped', 'residential', 'octagonal', 'midrise', 'tapered', 'twist'];

  for (let zIdx = 0; zIdx < zoneConfigs.length; zIdx++) {
    const zc = zoneConfigs[zIdx];
    for (let i = 0; i < zc.count; i++) {
      const s = ((i + rand() * 0.88) / zc.count) * TRACK_LENGTH;
      const sm = sampleTrack(s);
      const side = rand() > 0.5 ? 1 : -1;
      const offset = zc.minOff + rand() * (zc.maxOff - zc.minOff);
      const bx = sm.x + sm.rx * side * offset + (rand() - 0.5) * 14;
      const bz = sm.z + sm.rz * side * offset + (rand() - 0.5) * 14;

      const w = zc.minW + rand() * (zc.maxW - zc.minW);
      const d = zc.minW + rand() * (zc.maxW - zc.minW);
      const clearance = ROAD_HALF_WIDTH + 17 + Math.hypot(w, d) * 0.52;
      if (minTrackDist(bx, bz) < clearance) continue;

      // Prevent overlaps across every generation zone, not just the last 36
      // accepted towers. Circumscribed footprints remain conservative for rotated
      // rectangles, so towers cannot clip each other when zone batches meet.
      let overlaps = false;
      const candidateRadius = Math.hypot(w, d) * 0.5;
      for (let j = specs.length - 1; j >= 0; j--) {
        const other = specs[j];
        const minSep = candidateRadius + Math.hypot(other.w, other.d) * 0.5 + 1.5;
        const dx = bx - other.x;
        const dz = bz - other.z;
        if (dx * dx + dz * dz < minSep * minSep) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const h = zc.minH + Math.pow(rand(), 1.15) * (zc.maxH - zc.minH);
      const skylineRoll = rand();
      const archIdx =
        zIdx === 2
          ? skylineRoll < 0.28 ? 0
            : skylineRoll < 0.48 ? 2
              : skylineRoll < 0.67 ? 4
                : skylineRoll < 0.84 ? 5
                  : 1
          : Math.floor(rand() * archetypes.length);
      const archetype = archetypes[archIdx];
      const facadeIdx = (Math.floor(rand() * 3) % 3) as 0 | 1 | 2;
      const yawJitter = (rand() - 0.5) * 0.48 + (rand() > 0.7 ? Math.PI * 0.5 : 0);

      specs.push({
        x: bx,
        y: -28,
        z: bz,
        yaw: Math.atan2(sm.tx, sm.tz) + yawJitter,
        w,
        d,
        h,
        shade: 0.68 + rand() * 0.3,
        facadeIdx,
        archetype,
        hasCrownTrim: archetype === 'stepped' || archetype === 'octagonal' || archetype === 'tapered' || archetype === 'twist' || rand() > 0.45,
        hasSpire: (archetype === 'stepped' || archetype === 'octagonal' || archetype === 'tapered' || archetype === 'twist') && h > 72 && rand() > 0.35,
        hasBeacon: h > 56 && rand() > 0.25,
      });
    }
  }

  return specs;
}

export function buildModularTokyoSkyline(
  textures: ProceduralTexturePack,
  minTrackDist: (x: number, z: number) => number
): THREE.Group {
  const specs = generateModularSkylineData(minTrackDist);
  const cityGroup = new THREE.Group();

  const facadeTints = [0x74879b, 0x637b92, 0x998b78];

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);

  const octGeo = new THREE.CylinderGeometry(0.46, 0.54, 1, 8);
  octGeo.translate(0, 0.5, 0);

  // Collect modular sub-volume matrices grouped by [facadeIdx][shape: 0=box, 1=oct]
  interface PartMatrix {
    mat: THREE.Matrix4;
    shade: number;
  }
  const boxBuckets: PartMatrix[][] = [[], [], []];
  const octBuckets: PartMatrix[][] = [[], [], []];
  const trimMatrices: THREE.Matrix4[] = [];
  const spireMatrices: THREE.Matrix4[] = [];
  const beaconMatrices: THREE.Matrix4[] = [];
  const windowFrameMatrices: THREE.Matrix4[] = [];
  const windowGlassMatrices: THREE.Matrix4[] = [];
  const windowGlassColors: number[] = [];

  const dummy = new THREE.Object3D();
  const pushBox = (
    facadeIdx: 0 | 1 | 2,
    x: number,
    y: number,
    z: number,
    yaw: number,
    w: number,
    h: number,
    d: number,
    shade: number
  ) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    boxBuckets[facadeIdx].push({ mat: dummy.matrix.clone(), shade });
  };

  for (const b of specs) {
    let topY = b.y + b.h;

    if (b.archetype === 'octagonal') {
      // Wide rectangular podium + tall octagonal landmark shaft + glowing parapet crown
      const podH = b.h * 0.24;
      pushBox(b.facadeIdx, b.x, b.y, b.z, b.yaw, b.w * 1.12, podH, b.d * 1.12, b.shade * 0.88);
      dummy.position.set(b.x, b.y + podH, b.z);
      dummy.rotation.set(0, b.yaw + Math.PI / 8, 0);
      dummy.scale.set(b.w * 0.92, b.h - podH, b.d * 0.92);
      dummy.updateMatrix();
      octBuckets[b.facadeIdx].push({ mat: dummy.matrix.clone(), shade: b.shade });
    } else if (b.archetype === 'stepped') {
      // 3-tier setback modern skyscraper (podium -> mid shaft -> setback penthouse core)
      const h1 = b.h * 0.34;
      const h2 = b.h * 0.44;
      const h3 = b.h * 0.22;
      pushBox(b.facadeIdx, b.x, b.y, b.z, b.yaw, b.w, h1, b.d, b.shade * 0.92);
      pushBox(b.facadeIdx, b.x, b.y + h1, b.z, b.yaw, b.w * 0.78, h2, b.d * 0.78, b.shade);
      pushBox(b.facadeIdx, b.x, b.y + h1 + h2, b.z, b.yaw, b.w * 0.52, h3, b.d * 0.52, b.shade * 1.05);
    } else if (b.archetype === 'residential') {
      // Slender dual-wing high-rise with recessed rooftop penthouse
      const hMain = b.h * 0.86;
      const hPent = b.h * 0.14;
      pushBox(b.facadeIdx, b.x, b.y, b.z, b.yaw, b.w * 0.82, hMain, b.d * 0.68, b.shade);
      pushBox(b.facadeIdx, b.x, b.y + hMain, b.z, b.yaw, b.w * 0.48, hPent, b.d * 0.44, b.shade * 0.9);
    } else if (b.archetype === 'tapered') {
      // Broad commercial podium with a visibly narrower upper tower.
      const podiumH = b.h * 0.2;
      pushBox(b.facadeIdx, b.x, b.y, b.z, b.yaw, b.w * 1.08, podiumH, b.d * 1.08, b.shade * 0.88);
      pushBox(b.facadeIdx, b.x, b.y + podiumH, b.z, b.yaw, b.w * 0.72, b.h - podiumH, b.d * 0.72, b.shade);
    } else if (b.archetype === 'twist') {
      // Four stacked setbacks with a small progressive yaw change, creating a
      // distinct twisting silhouette without introducing expensive mesh geometry.
      const tierH = b.h * 0.25;
      for (let tier = 0; tier < 4; tier++) {
        const scale = 1 - tier * 0.075;
        pushBox(
          b.facadeIdx,
          b.x,
          b.y + tier * tierH,
          b.z,
          b.yaw + tier * 0.055,
          b.w * scale,
          tierH,
          b.d * scale,
          b.shade * (1 - tier * 0.035)
        );
      }
    } else {
      // Asymmetric Shibuya/Shinjuku commercial block with side annex wing
      const hMain = b.h;
      const hAnnex = b.h * 0.62;
      pushBox(b.facadeIdx, b.x, b.y, b.z, b.yaw, b.w, hMain, b.d * 0.82, b.shade);
      const offX = Math.cos(b.yaw) * b.w * 0.42;
      const offZ = -Math.sin(b.yaw) * b.w * 0.42;
      pushBox(b.facadeIdx, b.x + offX, b.y, b.z + offZ, b.yaw, b.w * 0.45, hAnnex, b.d * 0.95, b.shade * 0.86);
    }

    // Add restrained architectural articulation so towers read as designed buildings,
    // not repeated featureless boxes. All details are instanced for mobile performance.
    const finCount = b.w > 24 ? 4 : 3;
    const finHeight = Math.max(12, b.h * 0.84);
    for (let fin = 0; fin < finCount; fin++) {
      const u = fin / (finCount - 1) - 0.5;
      const localX = u * b.w * 0.78;
      // Front and rear vertical metal mullions.
      pushBox(b.facadeIdx, b.x + Math.cos(b.yaw) * localX + Math.sin(b.yaw) * (b.d * 0.5 + 0.035),
        b.y + 1.2, b.z - Math.sin(b.yaw) * localX + Math.cos(b.yaw) * (b.d * 0.5 + 0.035),
        b.yaw, 0.14, finHeight, 0.13, b.shade * 0.68);
      pushBox(b.facadeIdx, b.x + Math.cos(b.yaw) * localX - Math.sin(b.yaw) * (b.d * 0.5 + 0.035),
        b.y + 1.2, b.z - Math.sin(b.yaw) * localX - Math.cos(b.yaw) * (b.d * 0.5 + 0.035),
        b.yaw, 0.14, finHeight, 0.13, b.shade * 0.62);
    }
    // A small mechanical penthouse and parapet details break up the roof silhouette.
    if (b.h > 48) {
      const unitW = Math.max(1.4, b.w * 0.16);
      const unitD = Math.max(1.4, b.d * 0.16);
      pushBox(b.facadeIdx, b.x - b.w * 0.18, topY + 0.7, b.z, b.yaw, unitW, 1.4, unitD, b.shade * 0.54);
      pushBox(b.facadeIdx, b.x + b.w * 0.18, topY + 0.55, b.z + b.d * 0.08, b.yaw, unitW * 0.72, 1.1, unitD * 0.72, b.shade * 0.48);
    }
    // Sparse illuminated crown bands: architectural accents, not neon outlines.
    if (b.h > 72 && (Math.round(b.x + b.z) % 3 === 0)) {
      pushBox(b.facadeIdx, b.x, b.y + b.h * 0.72, b.z, b.yaw, b.w * 0.82, 0.16, b.d * 0.82, b.shade * 1.08);
    }

    if (b.hasCrownTrim) {
      const crownScale = b.archetype === 'stepped' ? 0.54 : b.archetype === 'octagonal' ? 0.74 : 0.78;
      dummy.position.set(b.x, topY - 0.5, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w * crownScale, 1.1, b.d * crownScale);
      dummy.updateMatrix();
      trimMatrices.push(dummy.matrix.clone());
    }

    if (b.hasSpire) {
      const spireH = 12 + (b.h % 14);
      dummy.position.set(b.x, topY, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(0.45, spireH, 0.45);
      dummy.updateMatrix();
      spireMatrices.push(dummy.matrix.clone());
      topY += spireH;
    }

    if (b.hasBeacon) {
      dummy.position.set(b.x, topY + 0.35, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(0.75, 0.48, 0.75);
      dummy.updateMatrix();
      beaconMatrices.push(dummy.matrix.clone());
    }

    // Add true 3D recessed window modules to the visible street-facing façades.
    // These are individual meshes in one instanced batch, not a flat building photo.
    const floors = Math.max(4, Math.min(24, Math.floor(b.h / 4.2)));
    const frontColumns = Math.max(3, Math.min(9, Math.floor(b.w / 2.7)));
    const sideColumns = Math.max(3, Math.min(8, Math.floor(b.d / 2.7)));
    const cos = Math.cos(b.yaw);
    const sin = Math.sin(b.yaw);
    const addWindow = (localX: number, localZ: number, angle: number, floor: number, col: number) => {
      const wx = b.x + cos * localX + sin * localZ;
      const wz = b.z - sin * localX + cos * localZ;
      const wy = b.y + 2.05 + floor * 3.85;
      dummy.position.set(wx, wy, wz);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      windowFrameMatrices.push(dummy.matrix.clone());
      dummy.position.set(wx + Math.sin(angle) * 0.055, wy, wz + Math.cos(angle) * 0.055);
      dummy.scale.set(0.72, 1.12, 1);
      dummy.updateMatrix();
      windowGlassMatrices.push(dummy.matrix.clone());
      const windowPattern = (floor * 17 + col * 11 + Math.round(b.x * 3) + Math.round(b.z)) % 10;
      windowGlassColors.push(windowPattern < 3 ? 0x26394b : windowPattern < 6 ? 0xffc56e : 0x88c8f0);
    };
    for (let floor = 0; floor < floors; floor++) {
      for (let col = 0; col < frontColumns; col++) {
        const lx = -b.w * 0.42 + (col / Math.max(1, frontColumns - 1)) * b.w * 0.84;
        addWindow(lx, b.d * 0.5 + 0.12, b.yaw, floor, col);
        addWindow(lx, -b.d * 0.5 - 0.12, b.yaw + Math.PI, floor, col + frontColumns);
      }
      for (let col = 0; col < sideColumns; col++) {
        const lz = -b.d * 0.42 + (col / Math.max(1, sideColumns - 1)) * b.d * 0.84;
        addWindow(b.w * 0.5 + 0.12, lz, b.yaw + Math.PI / 2, floor, col + frontColumns * 2);
        addWindow(-b.w * 0.5 - 0.12, lz, b.yaw - Math.PI / 2, floor, col + frontColumns * 2 + sideColumns);
      }
    }
  }

  const colorTmp = new THREE.Color();
  for (let f = 0; f < 3; f++) {
    const mat = new THREE.MeshStandardMaterial({
      color: facadeTints[f],
      roughness: 0.78,
      metalness: 0.12,
    });

    if (boxBuckets[f].length > 0) {
      const mesh = new THREE.InstancedMesh(boxGeo, mat, boxBuckets[f].length);
      boxBuckets[f].forEach((item, idx) => {
        mesh.setMatrixAt(idx, item.mat);
        colorTmp.setRGB(item.shade * 0.85, item.shade * 0.92, item.shade);
        mesh.setColorAt(idx, colorTmp);
      });
      mesh.computeBoundingSphere();
      cityGroup.add(mesh);
    }

    if (octBuckets[f].length > 0) {
      const mesh = new THREE.InstancedMesh(octGeo, mat, octBuckets[f].length);
      octBuckets[f].forEach((item, idx) => {
        mesh.setMatrixAt(idx, item.mat);
        colorTmp.setRGB(item.shade * 0.85, item.shade * 0.92, item.shade);
        mesh.setColorAt(idx, colorTmp);
      });
      mesh.computeBoundingSphere();
      cityGroup.add(mesh);
    }
  }

  if (trimMatrices.length > 0) {
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x0e141d,
      emissive: new THREE.Color(0x1e3a5f),
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.8,
    });
    const trimMesh = new THREE.InstancedMesh(boxGeo, trimMat, trimMatrices.length);
    trimMatrices.forEach((m, idx) => trimMesh.setMatrixAt(idx, m));
    trimMesh.computeBoundingSphere();
    cityGroup.add(trimMesh);
  }

  if (spireMatrices.length > 0) {
    const spireGeo = new THREE.CylinderGeometry(0.14, 0.45, 1, 6);
    spireGeo.translate(0, 0.5, 0);
    const spireMesh = new THREE.InstancedMesh(
      spireGeo,
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.9 }),
      spireMatrices.length
    );
    spireMatrices.forEach((m, idx) => spireMesh.setMatrixAt(idx, m));
    spireMesh.computeBoundingSphere();
    cityGroup.add(spireMesh);
  }

  if (beaconMatrices.length > 0) {
    const beaconMesh = new THREE.InstancedMesh(
      boxGeo,
      new THREE.MeshBasicMaterial({ color: 0xff3b3b }),
      beaconMatrices.length
    );
    beaconMatrices.forEach((m, idx) => beaconMesh.setMatrixAt(idx, m));
    beaconMesh.computeBoundingSphere();
    cityGroup.add(beaconMesh);
  }

  if (windowFrameMatrices.length > 0) {
    const frameGeo = new THREE.BoxGeometry(1.0, 1.45, 0.12);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x17212c, roughness: 0.68, metalness: 0.28 });
    const frames = new THREE.InstancedMesh(frameGeo, frameMat, windowFrameMatrices.length);
    windowFrameMatrices.forEach((m, idx) => frames.setMatrixAt(idx, m));
    frames.computeBoundingSphere();
    const glassGeo = new THREE.BoxGeometry(0.72, 1.12, 0.045);
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    });
    const glass = new THREE.InstancedMesh(glassGeo, glassMat, windowGlassMatrices.length);
    windowGlassMatrices.forEach((m, idx) => {
      glass.setMatrixAt(idx, m);
      const color = new THREE.Color(windowGlassColors[idx]);
      glass.setColorAt(idx, color);
    });
    glass.computeBoundingSphere();
    cityGroup.add(frames, glass);
  }

  return cityGroup;
}
