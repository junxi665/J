import * as THREE from 'three';
import tokyoPanoramaUrl from '../assets/images/tokyo_night_panorama_1797859456477.jpg';
import tokyoShinjukuPanoramaUrl from '../assets/images/tokyo_shinjuku_panorama_1797860335982.jpg';
import tokyoFacadeUrl from '../assets/images/tokyo_tower_facade_1797859458031.jpg';
import tokyoShibuyaFacadeUrl from '../assets/images/tokyo_shibuya_facade_1797860338011.jpg';
import tokyoMinatoFacadeUrl from '../assets/images/tokyo_minato_facade_1797860338249.jpg';
import tokyoNightSkyUrl from '../assets/images/tokyo_night_sky_dome_1797860338351.jpg';
import monsterHeadPortraitUrl from '../assets/images/monster_head_portrait.jpg';

export interface ProceduralTexturePack {
  roadMap: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  roadRough: THREE.CanvasTexture;
  railMap: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  hazardChevronMap: THREE.CanvasTexture;
  dashMap: THREE.CanvasTexture;
  clusterMap: THREE.CanvasTexture;
  groundMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  rustMap: THREE.CanvasTexture;
  carPaintRough: THREE.CanvasTexture;
  plateMap: THREE.CanvasTexture;
  fleshMap: THREE.CanvasTexture;
  fleshBump: THREE.CanvasTexture;
  fleshRough: THREE.CanvasTexture;
  hairMap: THREE.CanvasTexture;
  skyMap: THREE.CanvasTexture;
  treeBranchMap: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  muzzleStarMap: THREE.CanvasTexture;
  headlightPoolMap: THREE.CanvasTexture;
  headlightConeMap: THREE.CanvasTexture;
  windshieldRainMap: THREE.CanvasTexture;
  highwaySignMap: THREE.CanvasTexture;
  monsterHeadMap: THREE.CanvasTexture;
  nosBottleMap: THREE.CanvasTexture;
  ammoCanMap: THREE.CanvasTexture;
  lampPoolMap: THREE.CanvasTexture;
  lampStreakMap: THREE.CanvasTexture;
  exhaustFlameMap: THREE.CanvasTexture;
  cityFacadeMap: THREE.CanvasTexture;
  cityFacadeMapB: THREE.CanvasTexture;
  cityFacadeMapC: THREE.CanvasTexture;
  tokyoSkylineMap: THREE.CanvasTexture;
  rainSplashMap: THREE.CanvasTexture;
  cloudLayerMap: THREE.CanvasTexture;
  tireMarkMap: THREE.CanvasTexture;
  carbonWeaveMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const rand = seededRand(66619);

  // 1. Real photorealistic stormy midnight Tokyo Bay sky dome (cropped & horizontally mirrored for seamless 360 sky)
  const [skc, skctx] = makeCanvas(2048, 1024);
  const skyGrad = skctx.createLinearGradient(0, 0, 0, 1024);
  skyGrad.addColorStop(0.0, '#04080f');
  skyGrad.addColorStop(0.35, '#0b1524');
  skyGrad.addColorStop(0.54, '#132236');
  skyGrad.addColorStop(0.75, '#0a121d');
  skyGrad.addColorStop(1.0, '#04070c');
  skctx.fillStyle = skyGrad;
  skctx.fillRect(0, 0, 2048, 1024);

  const skyMap = new THREE.CanvasTexture(skc);
  skyMap.colorSpace = THREE.SRGBColorSpace;
  skyMap.mapping = THREE.EquirectangularReflectionMapping;
  skyMap.wrapS = THREE.RepeatWrapping;
  skyMap.wrapT = THREE.ClampToEdgeWrapping;
  skyMap.anisotropy = maxAnisotropy;

  if (typeof Image !== 'undefined') {
    const skyImg = new Image();
    skyImg.crossOrigin = 'anonymous';
    skyImg.onload = () => {
      const iw = skyImg.naturalWidth || skyImg.width;
      const ih = skyImg.naturalHeight || skyImg.height;
      // Crop top 78% (stormy overcast clouds & moonlit mist) and extend past equator so zero seam appears
      const cropH = Math.round(ih * 0.78);
      skctx.drawImage(skyImg, 0, 0, iw, cropH, 0, 0, 1024, 640);
      skctx.save();
      skctx.translate(2048, 0);
      skctx.scale(-1, 1);
      skctx.drawImage(skyImg, 0, 0, iw, cropH, 0, 0, 1024, 640);
      skctx.restore();
      // Gradual atmospheric blend into dark zenith & midnight mist horizon
      const zenithFade = skctx.createLinearGradient(0, 0, 0, 140);
      zenithFade.addColorStop(0, 'rgba(5, 9, 16, 0.88)');
      zenithFade.addColorStop(1, 'rgba(5, 9, 16, 0)');
      skctx.fillStyle = zenithFade;
      skctx.fillRect(0, 0, 2048, 140);

      const horizFade = skctx.createLinearGradient(0, 390, 0, 680);
      horizFade.addColorStop(0, 'rgba(13, 24, 40, 0)');
      horizFade.addColorStop(0.55, 'rgba(13, 24, 40, 0.45)');
      horizFade.addColorStop(1, 'rgba(10, 18, 30, 0.96)');
      skctx.fillStyle = horizFade;
      skctx.fillRect(0, 390, 2048, 290);
      skyMap.needsUpdate = true;
    };
    skyImg.src = tokyoNightSkyUrl;
  }

  // 2. High-detail wet dark bituminous asphalt (1024x512) — zero cold cement/ice tint!
  const [rc, rctx] = makeCanvas(1024, 512);
  const [rrc, rrctx] = makeCanvas(1024, 512);
  const [rbc, rbctx] = makeCanvas(512, 256);

  rctx.fillStyle = '#0d0e11';
  rctx.fillRect(0, 0, 1024, 512);
  rrctx.fillStyle = '#dedede'; // matte coarse asphalt grit by default
  rrctx.fillRect(0, 0, 1024, 512);
  rbctx.fillStyle = '#808080';
  rbctx.fillRect(0, 0, 512, 256);

  // Coarse & fine crushed stone aggregate for tactile dark tarmac (no cool blue tint!)
  for (let i = 0; i < 34000; i++) {
    const x = rand() * 1024;
    const y = rand() * 512;
    const v = 9 + Math.floor(rand() * 32);
    const sz = rand() > 0.82 ? 3 : 2;
    rctx.fillStyle = `rgb(${v + 1},${v + 1},${v})`;
    rctx.fillRect(x, y, sz, sz);
  }
  for (let i = 0; i < 16000; i++) {
    const v = 32 + Math.floor(rand() * 188);
    rbctx.fillStyle = `rgb(${v},${v},${v})`;
    rbctx.fillRect(rand() * 512, rand() * 256, 2, 2);
  }

  // Dark longitudinal tire wear ruts (extra smooth & glossy where tires polish tarmac)
  const rutCenters = [150, 226, 384, 456, 568, 640, 798, 874];
  for (const rx of rutCenters) {
    const rg = rrctx.createLinearGradient(rx - 28, 0, rx + 28, 0);
    rg.addColorStop(0, 'rgba(68,68,68,0)');
    rg.addColorStop(0.5, 'rgba(34,34,34,0.88)');
    rg.addColorStop(1, 'rgba(68,68,68,0)');
    rrctx.fillStyle = rg;
    rrctx.fillRect(rx - 28, 0, 56, 512);
    rctx.fillStyle = 'rgba(4, 5, 7, 0.42)';
    rctx.fillRect(rx - 20, 0, 40, 512);
  }
  // Faint slick dark oil-sheen ribbon down lane centers
  for (const lx of [188, 420, 604, 836]) {
    const og = rctx.createLinearGradient(lx - 14, 0, lx + 14, 0);
    og.addColorStop(0, 'rgba(8, 10, 12, 0)');
    og.addColorStop(0.5, 'rgba(6, 7, 9, 0.32)');
    og.addColorStop(1, 'rgba(8, 10, 12, 0)');
    rctx.fillStyle = og;
    rctx.fillRect(lx - 14, 0, 28, 512);
  }

  // Irregular glossy wet rain puddles reflecting warm lamps & red taillights against matte aggregate
  for (let i = 0; i < 36; i++) {
    const px = 72 + rand() * 880;
    const py = rand() * 512;
    const pr = 30 + rand() * 72;
    const pg = rrctx.createRadialGradient(px, py, 2, px, py, pr);
    pg.addColorStop(0, 'rgba(24,24,24,0.96)');
    pg.addColorStop(0.6, 'rgba(54,54,54,0.68)');
    pg.addColorStop(1, 'rgba(210,210,210,0)');
    rrctx.fillStyle = pg;
    rrctx.beginPath();
    rrctx.ellipse(px, py, pr * 0.65, pr * 1.35, 0, 0, Math.PI * 2);
    rrctx.fill();

    rctx.fillStyle = 'rgba(3, 4, 6, 0.56)';
    rctx.beginPath();
    rctx.ellipse(px, py, pr * 0.62, pr * 1.25, 0, 0, Math.PI * 2);
    rctx.fill();
  }

  // Shoulder rumble strip grooves & damp concrete drainage edge
  rctx.fillStyle = 'rgba(18, 22, 26, 0.94)';
  rctx.fillRect(0, 0, 62, 512);
  rctx.fillRect(962, 0, 62, 512);
  for (let y = 0; y < 512; y += 22) {
    rctx.fillStyle = 'rgba(4, 6, 8, 0.98)';
    rctx.fillRect(10, y, 40, 10);
    rctx.fillRect(974, y, 40, 10);
    rbctx.fillStyle = '#202020';
    rbctx.fillRect(5, y / 2, 20, 5);
    rbctx.fillRect(487, y / 2, 20, 5);
  }

  // Crisp faded solid white highway shoulder lines
  rctx.fillStyle = 'rgba(232, 238, 244, 0.84)';
  rctx.fillRect(58, 0, 13, 512);
  rctx.fillRect(953, 0, 13, 512);

  // Double amber-yellow center divider (weathered tire patches)
  for (let y = 0; y < 512; y += 4) {
    const fade = 0.68 + Math.sin(y * 0.08) * 0.2;
    rctx.fillStyle = `rgba(238, 174, 48, ${fade})`;
    if (rand() > 0.06) rctx.fillRect(495, y, 13, 4);
    if (rand() > 0.06) rctx.fillRect(517, y, 13, 4);
  }

  // Side lane dashes
  rctx.fillStyle = 'rgba(218, 228, 238, 0.56)';
  for (let y = 14; y < 512; y += 128) {
    rctx.fillRect(280, y, 9, 60);
    rctx.fillRect(735, y, 9, 60);
  }

  // Painted directional white highway arrows (pointing forward along traffic lane)
  const drawLaneArrow = (ax: number, ay: number) => {
    rctx.save();
    rctx.translate(ax, ay);
    rctx.fillStyle = 'rgba(222, 232, 242, 0.52)';
    rctx.beginPath();
    rctx.moveTo(0, -44);
    rctx.lineTo(24, -4);
    rctx.lineTo(9, -4);
    rctx.lineTo(9, 44);
    rctx.lineTo(-9, 44);
    rctx.lineTo(-9, -4);
    rctx.lineTo(-24, -4);
    rctx.closePath();
    rctx.fill();
    rctx.restore();
  };
  drawLaneArrow(188, 256);
  drawLaneArrow(400, 256);
  drawLaneArrow(624, 256);
  drawLaneArrow(836, 256);

  // Subtle asphalt patching seam rectangle
  rctx.fillStyle = 'rgba(8, 10, 14, 0.34)';
  rctx.fillRect(640, 80, 140, 110);
  rctx.strokeStyle = 'rgba(3, 5, 8, 0.85)';
  rctx.lineWidth = 3;
  rctx.strokeRect(640, 80, 140, 110);

  // Branching tar-sealed cracks (also etched into roadBump)
  rctx.strokeStyle = 'rgba(3, 5, 8, 0.94)';
  rctx.lineWidth = 3.0;
  rbctx.strokeStyle = '#181818';
  rbctx.lineWidth = 2.0;
  for (let i = 0; i < 28; i++) {
    let cx = rand() * 1024;
    let cy = rand() * 512;
    rctx.beginPath();
    rbctx.beginPath();
    rctx.moveTo(cx, cy);
    rbctx.moveTo(cx / 2, cy / 2);
    for (let j = 0; j < 8; j++) {
      cx += (rand() - 0.5) * 44;
      cy += rand() * 28;
      rctx.lineTo(cx, cy);
      rbctx.lineTo(cx / 2, cy / 2);
    }
    rctx.stroke();
    rbctx.stroke();
  }

  const roadMap = new THREE.CanvasTexture(rc);
  roadMap.wrapS = THREE.RepeatWrapping;
  roadMap.wrapT = THREE.RepeatWrapping;
  roadMap.colorSpace = THREE.SRGBColorSpace;
  roadMap.anisotropy = maxAnisotropy;

  const roadRough = new THREE.CanvasTexture(rrc);
  roadRough.wrapS = THREE.RepeatWrapping;
  roadRough.wrapT = THREE.RepeatWrapping;
  roadRough.colorSpace = THREE.NoColorSpace;

  const roadBump = new THREE.CanvasTexture(rbc);
  roadBump.wrapS = THREE.RepeatWrapping;
  roadBump.wrapT = THREE.RepeatWrapping;
  roadBump.colorSpace = THREE.NoColorSpace;

  // 3. Weathered wet modular concrete New Jersey barrier texture (matches photorealistic night highway walls!)
  const [cnc, cnctx] = makeCanvas(512, 256);
  const cGrad = cnctx.createLinearGradient(0, 0, 0, 256);
  cGrad.addColorStop(0.0, '#626870');
  cGrad.addColorStop(0.14, '#4e545c');
  cGrad.addColorStop(0.75, '#3b4047');
  cGrad.addColorStop(1.0, '#22262b');
  cnctx.fillStyle = cGrad;
  cnctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 6500; i++) {
    const v = 50 + Math.floor(rand() * 56);
    cnctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.46)`;
    cnctx.fillRect(rand() * 512, rand() * 256, 3, 3);
  }
  // Rain grime streaks dripping downward
  for (let i = 0; i < 58; i++) {
    const gx = rand() * 512;
    const gh = 48 + rand() * 195;
    const gg = cnctx.createLinearGradient(gx, 0, gx, gh);
    gg.addColorStop(0, 'rgba(14, 18, 18, 0.62)');
    gg.addColorStop(1, 'rgba(14, 18, 18, 0)');
    cnctx.fillStyle = gg;
    cnctx.fillRect(gx, 0, 4 + rand() * 14, gh);
  }
  // Tire scuff marks near lower barrier face
  for (let i = 0; i < 18; i++) {
    cnctx.fillStyle = 'rgba(14, 14, 16, 0.58)';
    cnctx.fillRect(rand() * 512, 160 + rand() * 72, 26 + rand() * 72, 10 + rand() * 24);
  }
  // Crisp modular precast concrete panel joints & forklift lifting notches
  cnctx.fillStyle = 'rgba(8, 10, 12, 0.92)';
  cnctx.fillRect(0, 0, 7, 256);
  cnctx.fillRect(253, 0, 7, 256);
  cnctx.fillStyle = 'rgba(180, 188, 198, 0.22)';
  cnctx.fillRect(8, 0, 3, 256);
  cnctx.fillRect(261, 0, 3, 256);
  // Subtle drainage scupper cutouts at base
  cnctx.fillStyle = 'rgba(6, 8, 10, 0.95)';
  cnctx.fillRect(112, 232, 34, 24);
  cnctx.fillRect(368, 232, 34, 24);
  const concreteMap = new THREE.CanvasTexture(cnc);
  concreteMap.wrapS = THREE.RepeatWrapping;
  concreteMap.wrapT = THREE.RepeatWrapping;
  concreteMap.colorSpace = THREE.SRGBColorSpace;
  concreteMap.anisotropy = maxAnisotropy;

  // 4. Reflective yellow/black highway curve warning chevron board
  const [hcv, hcvctx] = makeCanvas(256, 256);
  hcvctx.fillStyle = '#d99a0b';
  hcvctx.fillRect(0, 0, 256, 256);
  hcvctx.fillStyle = '#0e1012';
  hcvctx.beginPath();
  hcvctx.moveTo(0, 0);
  hcvctx.lineTo(105, 0);
  hcvctx.lineTo(225, 128);
  hcvctx.lineTo(105, 256);
  hcvctx.lineTo(0, 256);
  hcvctx.lineTo(120, 128);
  hcvctx.closePath();
  hcvctx.fill();
  hcvctx.strokeStyle = '#181a1c';
  hcvctx.lineWidth = 10;
  hcvctx.strokeRect(5, 5, 246, 246);
  // Dirt speckles
  for (let i = 0; i < 65; i++) {
    hcvctx.fillStyle = 'rgba(20,16,12,0.28)';
    hcvctx.fillRect(rand() * 256, rand() * 256, 6 + rand() * 14, 6 + rand() * 22);
  }
  const hazardChevronMap = new THREE.CanvasTexture(hcv);
  hazardChevronMap.colorSpace = THREE.SRGBColorSpace;
  hazardChevronMap.anisotropy = maxAnisotropy;

  // 5. Corrugated rusted steel highway guardrail
  const [grl, grlctx] = makeCanvas(256, 128);
  grlctx.fillStyle = '#2d333b';
  grlctx.fillRect(0, 0, 256, 128);
  const bands = [
    { y: 12, h: 16, c: '#4c545e' },
    { y: 28, h: 18, c: '#1f242a' },
    { y: 46, h: 20, c: '#59616b' },
    { y: 66, h: 18, c: '#1c2026' },
    { y: 84, h: 16, c: '#424952' },
  ];
  for (const b of bands) {
    grlctx.fillStyle = b.c;
    grlctx.fillRect(0, b.y, 256, b.h);
  }
  for (let i = 0; i < 42; i++) {
    grlctx.fillStyle = 'rgba(110, 48, 24, 0.34)';
    grlctx.fillRect(rand() * 256, rand() * 128, 12 + rand() * 24, 8 + rand() * 18);
  }
  const railMap = new THREE.CanvasTexture(grl);
  railMap.wrapS = THREE.RepeatWrapping;
  railMap.wrapT = THREE.RepeatWrapping;
  railMap.colorSpace = THREE.SRGBColorSpace;
  railMap.anisotropy = maxAnisotropy;

  // 6. Grained dark leather dashboard texture
  const [dc, dctx] = makeCanvas(512, 256);
  dctx.fillStyle = '#11151b';
  dctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 5200; i++) {
    const v = 12 + Math.floor(rand() * 24);
    dctx.fillStyle = `rgba(${v + 2}, ${v + 3}, ${v + 6}, 0.55)`;
    dctx.fillRect(rand() * 512, rand() * 256, 2, 2);
  }
  // Double red contrast stitching seam
  dctx.strokeStyle = 'rgba(160, 32, 32, 0.65)';
  dctx.lineWidth = 1.5;
  dctx.setLineDash([7, 5]);
  dctx.beginPath();
  dctx.moveTo(0, 88);
  dctx.lineTo(512, 88);
  dctx.stroke();
  const dashMap = new THREE.CanvasTexture(dc);
  dashMap.colorSpace = THREE.SRGBColorSpace;
  dashMap.anisotropy = maxAnisotropy;

  // 7. Instrument cluster texture (kept for compat)
  const [cc, cctx] = makeCanvas(512, 144);
  cctx.fillStyle = '#070a0f';
  cctx.fillRect(0, 0, 512, 144);
  const clusterMap = new THREE.CanvasTexture(cc);
  clusterMap.colorSpace = THREE.SRGBColorSpace;

  // 8. Dark midnight Tokyo Bay water/slate surface far below elevated viaduct (zero brown mud!)
  const [grc, grctx] = makeCanvas(256, 256);
  grctx.fillStyle = '#060b12';
  grctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const v = 5 + Math.floor(rand() * 14);
    grctx.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
    grctx.fillRect(rand() * 256, rand() * 256, 6 + rand() * 8, 2);
  }
  const groundMap = new THREE.CanvasTexture(grc);
  groundMap.wrapS = THREE.RepeatWrapping;
  groundMap.wrapT = THREE.RepeatWrapping;
  groundMap.repeat.set(64, 64);
  groundMap.colorSpace = THREE.SRGBColorSpace;

  // 9. Radial soft contact shadow disc
  const [sc, sctx] = makeCanvas(128, 128);
  const sg = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sg.addColorStop(0, 'rgba(0,0,0,0.88)');
  sg.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sc);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 10. Weathered painted metal hull texture with scratches & subtle panel grime
  const [rmc, rmctx] = makeCanvas(512, 512);
  rmctx.fillStyle = '#6c737d';
  rmctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    rmctx.fillStyle = rand() > 0.55 ? 'rgba(98, 42, 24, 0.24)' : 'rgba(14, 18, 24, 0.28)';
    rmctx.fillRect(x, y, 6 + rand() * 22, 4 + rand() * 14);
  }
  // Fine steel panel seam scratches
  rmctx.strokeStyle = 'rgba(220, 228, 238, 0.16)';
  rmctx.lineWidth = 1;
  for (let i = 0; i < 32; i++) {
    const sx = rand() * 512;
    const sy = rand() * 512;
    rmctx.beginPath();
    rmctx.moveTo(sx, sy);
    rmctx.lineTo(sx + (rand() - 0.5) * 48, sy + (rand() - 0.5) * 28);
    rmctx.stroke();
  }
  const rustMap = new THREE.CanvasTexture(rmc);
  rustMap.colorSpace = THREE.SRGBColorSpace;
  rustMap.anisotropy = maxAnisotropy;

  // 11. Wet car paint roughness map with rain droplets & streaks
  const [cpc, cpctx] = makeCanvas(256, 256);
  cpctx.fillStyle = '#606060';
  cpctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 190; i++) {
    cpctx.fillStyle = 'rgba(24,24,24,0.85)';
    cpctx.beginPath();
    cpctx.arc(rand() * 256, rand() * 256, 1.5 + rand() * 3.5, 0, Math.PI * 2);
    cpctx.fill();
  }
  for (let i = 0; i < 24; i++) {
    cpctx.fillStyle = 'rgba(16,16,16,0.58)';
    cpctx.fillRect(rand() * 256, rand() * 180, 2, 18 + rand() * 68);
  }
  const carPaintRough = new THREE.CanvasTexture(cpc);
  carPaintRough.colorSpace = THREE.NoColorSpace;

  // 12. Weathered license plate
  const [plc, plctx] = makeCanvas(256, 96);
  plctx.fillStyle = '#cbd2d6';
  plctx.fillRect(0, 0, 256, 96);
  plctx.strokeStyle = '#14181e';
  plctx.lineWidth = 6;
  plctx.strokeRect(4, 4, 248, 88);
  plctx.fillStyle = 'rgba(42,24,18,0.34)';
  for (let i = 0; i < 18; i++) {
    plctx.fillRect(rand() * 256, rand() * 96, 14 + rand() * 26, 8 + rand() * 18);
  }
  plctx.fillStyle = '#121519';
  plctx.font = 'bold 44px "JetBrains Mono", monospace';
  plctx.textAlign = 'center';
  plctx.fillText('PB-888', 128, 64);
  const plateMap = new THREE.CanvasTexture(plc);
  plateMap.colorSpace = THREE.SRGBColorSpace;

  // 13. Realistic Necrotic Flesh PBR maps (Pale bruised corpse skin + capillary veins + wet arterial blood!)
  const [flc, flctx] = makeCanvas(512, 512);
  const [flb, flbctx] = makeCanvas(512, 512);
  const [flr, flrctx] = makeCanvas(512, 512);
  flctx.fillStyle = '#8b8378';
  flctx.fillRect(0, 0, 512, 512);
  flbctx.fillStyle = '#808080';
  flbctx.fillRect(0, 0, 512, 512);
  flrctx.fillStyle = '#888888';
  flrctx.fillRect(0, 0, 512, 512);

  // Bruised lividity mottling (corpse purples, sickly olive, pale ash)
  for (let i = 0; i < 140; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 18 + rand() * 68;
    const bg = flctx.createRadialGradient(x, y, 2, x, y, r);
    const tone = i % 3 === 0 ? '68,48,58' : i % 3 === 1 ? '102,98,84' : '152,146,134';
    bg.addColorStop(0, `rgba(${tone}, 0.36)`);
    bg.addColorStop(1, `rgba(${tone}, 0)`);
    flctx.fillStyle = bg;
    flctx.beginPath();
    flctx.arc(x, y, r, 0, Math.PI * 2);
    flctx.fill();
  }
  // Fine skin pores & scarred bumps
  for (let i = 0; i < 4800; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 55 + Math.floor(rand() * 145);
    flbctx.fillStyle = `rgb(${v},${v},${v})`;
    flbctx.fillRect(x, y, 2, 2);
  }
  // Branching dark necrotic veins
  for (let i = 0; i < 34; i++) {
    let vx = rand() * 512;
    let vy = rand() * 512;
    flctx.strokeStyle = i % 2 === 0 ? 'rgba(54, 24, 34, 0.58)' : 'rgba(32, 38, 44, 0.45)';
    flctx.lineWidth = 1.2 + rand() * 2.2;
    flbctx.strokeStyle = 'rgba(200, 200, 200, 0.6)';
    flbctx.lineWidth = 2;
    flctx.beginPath();
    flbctx.beginPath();
    flctx.moveTo(vx, vy);
    flbctx.moveTo(vx, vy);
    for (let j = 0; j < 7; j++) {
      vx += (rand() - 0.5) * 38;
      vy += (rand() - 0.25) * 44;
      flctx.lineTo(vx, vy);
      flbctx.lineTo(vx, vy);
    }
    flctx.stroke();
    flbctx.stroke();
  }
  // Wet coagulated dark crimson blood streaks (extra glossy!)
  for (let i = 0; i < 28; i++) {
    const bx = rand() * 512;
    const by = rand() * 400;
    const bh = 28 + rand() * 115;
    const bw = 4 + rand() * 12;
    const blg = flctx.createLinearGradient(bx, by, bx, by + bh);
    blg.addColorStop(0, 'rgba(68, 6, 10, 0.88)');
    blg.addColorStop(0.7, 'rgba(110, 12, 16, 0.7)');
    blg.addColorStop(1, 'rgba(62, 6, 8, 0)');
    flctx.fillStyle = blg;
    flctx.fillRect(bx, by, bw, bh);
    flrctx.fillStyle = 'rgba(16, 16, 16, 0.9)'; // wet blood shines!
    flrctx.fillRect(bx, by, bw, bh);
  }
  const fleshMap = new THREE.CanvasTexture(flc);
  fleshMap.colorSpace = THREE.SRGBColorSpace;
  fleshMap.anisotropy = maxAnisotropy;
  const fleshBump = new THREE.CanvasTexture(flb);
  fleshBump.colorSpace = THREE.NoColorSpace;
  const fleshRough = new THREE.CanvasTexture(flr);
  fleshRough.colorSpace = THREE.NoColorSpace;

  // 14. Matted wet black corpse hair alpha strands
  const [hc, hctx] = makeCanvas(128, 256);
  hctx.clearRect(0, 0, 128, 256);
  for (let i = 0; i < 42; i++) {
    const sx = 12 + rand() * 104;
    const len = 140 + rand() * 112;
    hctx.strokeStyle = i % 3 === 0 ? '#0b0a0a' : '#181414';
    hctx.lineWidth = 2 + rand() * 3.5;
    hctx.beginPath();
    hctx.moveTo(sx, 0);
    hctx.quadraticCurveTo(sx + (rand() - 0.5) * 28, len * 0.55, sx + (rand() - 0.5) * 34, len);
    hctx.stroke();
  }
  const hairMap = new THREE.CanvasTexture(hc);
  hairMap.colorSpace = THREE.SRGBColorSpace;

  // 15. Organic Dead Horror Pine & Gnarled Branches Alpha Cutout Texture
  const [tc, tctx] = makeCanvas(512, 512);
  tctx.clearRect(0, 0, 512, 512);
  tctx.fillStyle = '#0e1316';
  tctx.beginPath();
  tctx.moveTo(234, 512);
  tctx.quadraticCurveTo(242, 340, 250, 180);
  tctx.lineTo(256, 26);
  tctx.lineTo(263, 180);
  tctx.quadraticCurveTo(270, 340, 278, 512);
  tctx.closePath();
  tctx.fill();
  const drawBough = (y: number, dir: number, len: number, droop: number, thickness: number) => {
    tctx.strokeStyle = '#0c1215';
    tctx.lineCap = 'round';
    tctx.lineWidth = thickness;
    tctx.beginPath();
    tctx.moveTo(256, y);
    tctx.quadraticCurveTo(256 + dir * len * 0.55, y - 6 + droop * 0.25, 256 + dir * len, y + droop);
    tctx.stroke();
    const steps = 12;
    for (let k = 1; k <= steps; k++) {
      const f = k / steps;
      const bx = 256 + dir * len * f;
      const by = y + droop * f * f;
      const subLen = (1 - f * 0.55) * (24 + rand() * 32);
      tctx.lineWidth = Math.max(2, thickness * 0.34);
      tctx.strokeStyle = k % 2 === 0 ? '#0b1212' : '#121c1a';
      tctx.beginPath();
      tctx.moveTo(bx, by);
      tctx.lineTo(bx + dir * (4 + rand() * 14), by + subLen);
      tctx.stroke();
      if (rand() > 0.32) {
        tctx.beginPath();
        tctx.moveTo(bx, by);
        tctx.lineTo(bx + dir * (6 + rand() * 16), by - subLen * 0.45);
        tctx.stroke();
      }
    }
  };
  for (let i = 0; i < 18; i++) {
    const frac = i / 17;
    const y = 66 + frac * 318;
    const len = 36 + frac * 185 + (rand() - 0.5) * 26;
    const droop = 18 + frac * 42;
    const thick = 5 + frac * 9;
    drawBough(y, i % 2 === 0 ? -1 : 1, len, droop, thick);
    drawBough(y + 10, i % 2 === 0 ? 1 : -1, len * 0.86, droop * 0.9, thick * 0.85);
  }
  const treeBranchMap = new THREE.CanvasTexture(tc);
  treeBranchMap.colorSpace = THREE.SRGBColorSpace;
  treeBranchMap.anisotropy = maxAnisotropy;

  // 16. Soft radial glow sprite
  const [glc, glctx] = makeCanvas(128, 128);
  const gg = glctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gg.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  gg.addColorStop(0.22, 'rgba(255, 255, 255, 0.52)');
  gg.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  gg.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  glctx.fillStyle = gg;
  glctx.fillRect(0, 0, 128, 128);
  const glowSprite = new THREE.CanvasTexture(glc);
  glowSprite.colorSpace = THREE.SRGBColorSpace;

  // 17. Multi-prong radial star muzzle flash texture
  const [mfc, mfctx] = makeCanvas(256, 256);
  const mg = mfctx.createRadialGradient(128, 128, 4, 128, 128, 118);
  mg.addColorStop(0, 'rgba(255, 250, 220, 1)');
  mg.addColorStop(0.25, 'rgba(255, 185, 70, 0.85)');
  mg.addColorStop(0.65, 'rgba(255, 95, 25, 0.25)');
  mg.addColorStop(1, 'rgba(255, 60, 0, 0)');
  mfctx.fillStyle = mg;
  mfctx.beginPath();
  mfctx.arc(128, 128, 118, 0, Math.PI * 2);
  mfctx.fill();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.18;
    mfctx.save();
    mfctx.translate(128, 128);
    mfctx.rotate(a);
    mfctx.fillStyle = 'rgba(255, 230, 160, 0.84)';
    mfctx.beginPath();
    mfctx.moveTo(0, -10);
    mfctx.lineTo(120, 0);
    mfctx.lineTo(0, 10);
    mfctx.closePath();
    mfctx.fill();
    mfctx.restore();
  }
  const muzzleStarMap = new THREE.CanvasTexture(mfc);
  muzzleStarMap.colorSpace = THREE.SRGBColorSpace;

  // 18. Soft headlight road light-pool decal
  const [hpc, hpctx] = makeCanvas(256, 256);
  const hpg = hpctx.createRadialGradient(128, 224, 8, 128, 126, 148);
  hpg.addColorStop(0, 'rgba(255, 232, 178, 0.42)');
  hpg.addColorStop(0.45, 'rgba(245, 192, 102, 0.16)');
  hpg.addColorStop(1, 'rgba(245, 192, 102, 0)');
  hpctx.fillStyle = hpg;
  hpctx.fillRect(0, 0, 256, 256);
  const headlightPoolMap = new THREE.CanvasTexture(hpc);
  headlightPoolMap.colorSpace = THREE.SRGBColorSpace;

  // 19. Volumetric mist headlight cone texture
  const [hcc, hcctx] = makeCanvas(128, 256);
  const hcg = hcctx.createLinearGradient(0, 256, 0, 0);
  hcg.addColorStop(0.0, 'rgba(255, 228, 170, 0.24)');
  hcg.addColorStop(0.45, 'rgba(240, 200, 140, 0.08)');
  hcg.addColorStop(1.0, 'rgba(240, 200, 140, 0)');
  hcctx.fillStyle = hcg;
  hcctx.beginPath();
  hcctx.moveTo(48, 256);
  hcctx.lineTo(80, 256);
  hcctx.lineTo(128, 0);
  hcctx.lineTo(0, 0);
  hcctx.closePath();
  hcctx.fill();
  const headlightConeMap = new THREE.CanvasTexture(hcc);
  headlightConeMap.colorSpace = THREE.SRGBColorSpace;

  // 20. Subtle windshield rain streaks & delicate wiper arc smear (sharp drops, no snow bokeh!)
  const [wrc, wrctx] = makeCanvas(512, 256);
  wrctx.clearRect(0, 0, 512, 256);
  for (let i = 0; i < 140; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const len = 3 + rand() * 9;
    wrctx.strokeStyle = 'rgba(205, 226, 245, 0.16)';
    wrctx.lineWidth = 0.8 + rand() * 0.7;
    wrctx.beginPath();
    wrctx.moveTo(x, y);
    wrctx.lineTo(x + (x - 256) * 0.018, y + len);
    wrctx.stroke();
  }
  wrctx.strokeStyle = 'rgba(220, 235, 248, 0.05)';
  wrctx.lineWidth = 2;
  wrctx.beginPath();
  wrctx.arc(150, 260, 195, -Math.PI * 0.85, -Math.PI * 0.15);
  wrctx.stroke();
  wrctx.beginPath();
  wrctx.arc(365, 260, 185, -Math.PI * 0.85, -Math.PI * 0.15);
  wrctx.stroke();
  const windshieldRainMap = new THREE.CanvasTexture(wrc);
  windshieldRainMap.colorSpace = THREE.SRGBColorSpace;

  // 21. Crisp modern green reflective overhead expressway sign
  const [hsc, hsctx] = makeCanvas(512, 160);
  hsctx.fillStyle = '#0c4a38';
  hsctx.fillRect(0, 0, 512, 160);
  hsctx.strokeStyle = 'rgba(245, 250, 248, 0.94)';
  hsctx.lineWidth = 7;
  hsctx.strokeRect(10, 10, 492, 140);
  hsctx.fillStyle = '#f8fafc';
  hsctx.font = 'bold 68px "Noto Sans TC", sans-serif';
  hsctx.textAlign = 'center';
  hsctx.fillText('排 骨', 256, 94);
  hsctx.fillStyle = '#fbbf24';
  hsctx.font = 'bold 20px "Noto Sans TC", monospace';
  hsctx.fillText('▲ 禁止停車 · KEEP CLEAR', 256, 134);
  const highwaySignMap = new THREE.CanvasTexture(hsc);
  highwaySignMap.colorSpace = THREE.SRGBColorSpace;
  highwaySignMap.anisotropy = maxAnisotropy;

  // 22. Monster head texture cropped directly from the user-supplied photo!
  const [mhc, mhctx] = makeCanvas(256, 320);
  mhctx.clearRect(0, 0, 256, 320);
  const monsterHeadMap = new THREE.CanvasTexture(mhc);
  monsterHeadMap.colorSpace = THREE.SRGBColorSpace;
  monsterHeadMap.anisotropy = maxAnisotropy;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      // The user-provided portrait is pre-cropped to the head; keep the skull body model unchanged.
      mhctx.clearRect(0, 0, 256, 320);
      mhctx.save();
      mhctx.beginPath();
      mhctx.ellipse(128, 160, 114, 148, 0, 0, Math.PI * 2);
      mhctx.clip();
      mhctx.drawImage(img, 0, 0, iw, ih, 8, 8, 240, 304);
      // Subtle eerie edge vignette so the photo sits naturally inside the midnight horror scene
      const vig = mhctx.createRadialGradient(128, 155, 65, 128, 160, 152);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(0.75, 'rgba(18,14,16,0.22)');
      vig.addColorStop(1, 'rgba(10,6,8,0.82)');
      mhctx.fillStyle = vig;
      mhctx.fillRect(0, 0, 256, 320);
      mhctx.restore();
      monsterHeadMap.needsUpdate = true;
    };
    img.onerror = () => {
      // Keep the procedural canvas fallback if the bundled local portrait cannot be decoded.
      mhctx.clearRect(0, 0, 256, 320);
      const fallback = mhctx.createLinearGradient(0, 0, 0, 320);
      fallback.addColorStop(0, '#30272a');
      fallback.addColorStop(1, '#100d10');
      mhctx.fillStyle = fallback;
      mhctx.fillRect(0, 0, 256, 320);
      monsterHeadMap.needsUpdate = true;
    };
    img.src = monsterHeadPortraitUrl;
  }

  // 23. Glossy metallic blue NOS Nitrous Oxide bottle wrap label
  const [nbc, nbctx] = makeCanvas(256, 256);
  const ng = nbctx.createLinearGradient(0, 0, 256, 0);
  ng.addColorStop(0, '#09345a');
  ng.addColorStop(0.35, '#0e6cb0');
  ng.addColorStop(0.65, '#1986cf');
  ng.addColorStop(1, '#09345a');
  nbctx.fillStyle = ng;
  nbctx.fillRect(0, 0, 256, 256);
  nbctx.fillStyle = '#0f172a';
  nbctx.fillRect(0, 74, 256, 108);
  nbctx.fillStyle = '#f59e0b';
  nbctx.fillRect(0, 72, 256, 6);
  nbctx.fillRect(0, 180, 256, 6);
  nbctx.fillStyle = '#f8fafc';
  nbctx.font = 'bold 58px "Oxanium", sans-serif';
  nbctx.textAlign = 'center';
  nbctx.fillText('NOS', 128, 136);
  nbctx.fillStyle = '#7dd3fc';
  nbctx.font = 'bold 16px monospace';
  nbctx.fillText('NITROUS OXIDE', 128, 166);
  const nosBottleMap = new THREE.CanvasTexture(nbc);
  nosBottleMap.colorSpace = THREE.SRGBColorSpace;
  nosBottleMap.anisotropy = maxAnisotropy;

  // 24. Olive-drab heavy military stamped ammo can stencil
  const [acc, acctx] = makeCanvas(256, 192);
  acctx.fillStyle = '#333d2e';
  acctx.fillRect(0, 0, 256, 192);
  for (let i = 0; i < 650; i++) {
    acctx.fillStyle = i % 2 === 0 ? 'rgba(18,22,14,0.34)' : 'rgba(82,76,58,0.22)';
    acctx.fillRect(rand() * 256, rand() * 192, 4 + rand() * 14, 3 + rand() * 10);
  }
  acctx.strokeStyle = 'rgba(20,24,18,0.8)';
  acctx.lineWidth = 4;
  acctx.strokeRect(8, 8, 240, 176);
  acctx.fillStyle = '#eab308';
  acctx.font = 'bold 28px monospace';
  acctx.textAlign = 'center';
  acctx.fillText('12 GA · 7.62', 128, 86);
  acctx.fillStyle = '#d4d4aa';
  acctx.font = 'bold 18px monospace';
  acctx.fillText('排骨彈藥箱', 128, 126);
  const ammoCanMap = new THREE.CanvasTexture(acc);
  ammoCanMap.colorSpace = THREE.SRGBColorSpace;

  // 25. Soft elliptical highway sodium streetlamp ground reflection pool
  const [lpc, lpctx] = makeCanvas(256, 256);
  const lpg = lpctx.createRadialGradient(128, 128, 6, 128, 128, 124);
  lpg.addColorStop(0.0, 'rgba(255, 224, 160, 0.55)');
  lpg.addColorStop(0.38, 'rgba(245, 178, 84, 0.24)');
  lpg.addColorStop(0.75, 'rgba(180, 110, 48, 0.06)');
  lpg.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  lpctx.fillStyle = lpg;
  lpctx.fillRect(0, 0, 256, 256);
  const lampPoolMap = new THREE.CanvasTexture(lpc);
  lampPoolMap.colorSpace = THREE.SRGBColorSpace;

  // 26. Stretched wet-asphalt specular reflection streak (emulates anisotropic puddle streaks from lamps & taillights!)
  const [lsc, lsctx] = makeCanvas(128, 512);
  const lsVert = lsctx.createLinearGradient(0, 0, 0, 512);
  lsVert.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  lsVert.addColorStop(0.18, 'rgba(255, 240, 210, 0.65)');
  lsVert.addColorStop(0.5, 'rgba(255, 228, 178, 0.36)');
  lsVert.addColorStop(0.84, 'rgba(255, 210, 150, 0.14)');
  lsVert.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  lsctx.fillStyle = lsVert;
  lsctx.fillRect(0, 0, 128, 512);
  // Horizontal gaussian feather + rain ripple break lines
  lsctx.globalCompositeOperation = 'destination-in';
  const lsHoriz = lsctx.createLinearGradient(0, 0, 128, 0);
  lsHoriz.addColorStop(0.0, 'rgba(0,0,0,0)');
  lsHoriz.addColorStop(0.32, 'rgba(0,0,0,0.75)');
  lsHoriz.addColorStop(0.5, 'rgba(0,0,0,1)');
  lsHoriz.addColorStop(0.68, 'rgba(0,0,0,0.75)');
  lsHoriz.addColorStop(1.0, 'rgba(0,0,0,0)');
  lsctx.fillStyle = lsHoriz;
  lsctx.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 34; i++) {
    lsctx.fillStyle = `rgba(0,0,0,${0.18 + rand() * 0.25})`;
    lsctx.fillRect(0, rand() * 512, 128, 2 + rand() * 5);
  }
  lsctx.globalCompositeOperation = 'source-over';
  const lampStreakMap = new THREE.CanvasTexture(lsc);
  lampStreakMap.colorSpace = THREE.SRGBColorSpace;

  // 27. Tapered afterburner exhaust plume texture (hot core at bottom edge y=256 fading smoothly to tip y=0)
  const [efc, efctx] = makeCanvas(128, 256);
  const efg = efctx.createLinearGradient(0, 256, 0, 0);
  efg.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
  efg.addColorStop(0.18, 'rgba(255, 232, 165, 0.82)');
  efg.addColorStop(0.5, 'rgba(255, 130, 45, 0.42)');
  efg.addColorStop(0.84, 'rgba(255, 64, 16, 0.1)');
  efg.addColorStop(1.0, 'rgba(255, 40, 0, 0)');
  efctx.fillStyle = efg;
  efctx.beginPath();
  efctx.moveTo(40, 256);
  efctx.lineTo(88, 256);
  efctx.quadraticCurveTo(84, 128, 64, 4);
  efctx.quadraticCurveTo(44, 128, 40, 256);
  efctx.closePath();
  efctx.fill();
  const exhaustFlameMap = new THREE.CanvasTexture(efc);
  exhaustFlameMap.colorSpace = THREE.SRGBColorSpace;

  const makeFacadeTexture = (url: string, fallbackHue: string): THREE.CanvasTexture => {
    const [cfc, cfctx] = makeCanvas(512, 1024);
    cfctx.fillStyle = fallbackHue;
    cfctx.fillRect(0, 0, 512, 1024);
    const cols = 16;
    const rows = 44;
    const cellW = 512 / cols;
    const cellH = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      const isMechFloor = r % 11 === 0 && r > 0;
      const bandLitProb = isMechFloor ? 0.04 : 0.28 + rand() * 0.28;
      const bandTint = rand();
      for (let c = 0; c < cols; c++) {
        const lit = rand() < bandLitProb;
        const wx = c * cellW + 4;
        const wy = r * cellH + 5;
        const ww = cellW - 8;
        const wh = cellH - 9;
        if (lit) {
          const bright = 0.55 + rand() * 0.45;
          if (bandTint < 0.45) {
            cfctx.fillStyle = `rgba(255, 224, 168, ${bright.toFixed(2)})`;
          } else if (bandTint < 0.82) {
            cfctx.fillStyle = `rgba(195, 228, 255, ${bright.toFixed(2)})`;
          } else {
            cfctx.fillStyle = `rgba(255, 178, 128, ${(bright * 0.85).toFixed(2)})`;
          }
          cfctx.fillRect(wx, wy, ww, wh);
        } else {
          const dark = 12 + Math.floor(rand() * 14);
          cfctx.fillStyle = `rgb(${dark},${dark + 6},${dark + 14})`;
          cfctx.fillRect(wx, wy, ww, wh);
        }
      }
      cfctx.fillStyle = '#070b11';
      cfctx.fillRect(0, r * cellH, 512, 4);
    }
    const tex = new THREE.CanvasTexture(cfc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;

    if (typeof Image !== 'undefined') {
      const facadeImg = new Image();
      facadeImg.crossOrigin = 'anonymous';
      facadeImg.onload = () => {
        cfctx.clearRect(0, 0, 512, 1024);
        cfctx.drawImage(facadeImg, 0, 0, 512, 1024);
        const edgeGrad = cfctx.createLinearGradient(0, 0, 512, 0);
        edgeGrad.addColorStop(0, 'rgba(6, 10, 16, 0.48)');
        edgeGrad.addColorStop(0.08, 'rgba(6, 10, 16, 0)');
        edgeGrad.addColorStop(0.92, 'rgba(6, 10, 16, 0)');
        edgeGrad.addColorStop(1, 'rgba(6, 10, 16, 0.48)');
        cfctx.fillStyle = edgeGrad;
        cfctx.fillRect(0, 0, 512, 1024);
        tex.needsUpdate = true;
      };
      facadeImg.src = url;
    }
    return tex;
  };

  // 27. Three distinct photorealistic Tokyo skyscraper facade photo textures (Commercial, Shibuya Glass, Minato Residential)
  const cityFacadeMap = makeFacadeTexture(tokyoFacadeUrl, '#090e16');
  const cityFacadeMapB = makeFacadeTexture(tokyoShibuyaFacadeUrl, '#08101c');
  const cityFacadeMapC = makeFacadeTexture(tokyoMinatoFacadeUrl, '#0d1016');

  // 28. Real 4-Panel 360-degree Seamless Tokyo Panorama (Tokyo Tower & Rainbow Bridge + Shinjuku Twin Towers & Cocoon)
  const [tkc, tkctx] = makeCanvas(4096, 768);
  const tkBg = tkctx.createLinearGradient(0, 0, 0, 768);
  tkBg.addColorStop(0, '#060c16');
  tkBg.addColorStop(0.58, '#0f1b2d');
  tkBg.addColorStop(1, '#08101b');
  tkctx.fillStyle = tkBg;
  tkctx.fillRect(0, 0, 4096, 768);
  const tokyoSkylineMap = new THREE.CanvasTexture(tkc);
  tokyoSkylineMap.colorSpace = THREE.SRGBColorSpace;
  tokyoSkylineMap.wrapS = THREE.RepeatWrapping;
  tokyoSkylineMap.wrapT = THREE.ClampToEdgeWrapping;
  tokyoSkylineMap.anisotropy = maxAnisotropy;

  if (typeof Image !== 'undefined') {
    let bayImg: HTMLImageElement | null = null;
    let shinjukuImg: HTMLImageElement | null = null;
    const tryCompositePanorama = () => {
      if (!bayImg || !shinjukuImg) return;
      tkctx.clearRect(0, 0, 4096, 768);

      const drawHalf = (img: HTMLImageElement, destX: number, mirror: boolean) => {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const cropH = Math.round(ih * 0.7);
        if (mirror) {
          tkctx.save();
          tkctx.translate(destX + 1024, 0);
          tkctx.scale(-1, 1);
          tkctx.drawImage(img, 0, 0, iw, cropH, 0, 0, 1024, 768);
          tkctx.restore();
        } else {
          tkctx.drawImage(img, 0, 0, iw, cropH, destX, 0, 1024, 768);
        }
      };

      // [Bay/Tokyo Tower] -> [Mirrored Bay] -> [Shinjuku Skyscrapers] -> [Mirrored Shinjuku] = Zero visible seam!
      drawHalf(bayImg, 0, false);
      drawHalf(bayImg, 1024, true);
      drawHalf(shinjukuImg, 2048, false);
      drawHalf(shinjukuImg, 3072, true);

      // Soft edge blending between district transitions
      for (const seamX of [1024, 2048, 3072]) {
        const seamFade = tkctx.createLinearGradient(seamX - 80, 0, seamX + 80, 0);
        seamFade.addColorStop(0, 'rgba(10, 18, 30, 0)');
        seamFade.addColorStop(0.5, 'rgba(10, 18, 30, 0.35)');
        seamFade.addColorStop(1, 'rgba(10, 18, 30, 0)');
        tkctx.fillStyle = seamFade;
        tkctx.fillRect(seamX - 80, 0, 160, 768);
      }

      // Feather top 34% completely transparent so storm clouds meet Tokyo rooftops seamlessly
      tkctx.globalCompositeOperation = 'destination-in';
      const alphaMask = tkctx.createLinearGradient(0, 0, 0, 768);
      alphaMask.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      alphaMask.addColorStop(0.32, 'rgba(0, 0, 0, 0)');
      alphaMask.addColorStop(0.56, 'rgba(0, 0, 0, 1)');
      alphaMask.addColorStop(0.84, 'rgba(0, 0, 0, 1)');
      alphaMask.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      tkctx.fillStyle = alphaMask;
      tkctx.fillRect(0, 0, 4096, 768);
      tkctx.globalCompositeOperation = 'source-over';

      tokyoSkylineMap.needsUpdate = true;
    };

    const img1 = new Image();
    img1.crossOrigin = 'anonymous';
    img1.onload = () => {
      bayImg = img1;
      tryCompositePanorama();
    };
    img1.src = tokyoPanoramaUrl;

    const img2 = new Image();
    img2.crossOrigin = 'anonymous';
    img2.onload = () => {
      shinjukuImg = img2;
      tryCompositePanorama();
    };
    img2.src = tokyoShinjukuPanoramaUrl;
  }

  // 29. Fine wet-asphalt raindrop splash ripple + specular droplet glint
  const [rsc, rsctx] = makeCanvas(128, 128);
  const rsg = rsctx.createRadialGradient(64, 64, 24, 64, 64, 58);
  rsg.addColorStop(0.0, 'rgba(215, 236, 255, 0)');
  rsg.addColorStop(0.66, 'rgba(180, 218, 255, 0)');
  rsg.addColorStop(0.8, 'rgba(225, 242, 255, 0.56)');
  rsg.addColorStop(0.9, 'rgba(180, 218, 255, 0.14)');
  rsg.addColorStop(1.0, 'rgba(215, 236, 255, 0)');
  rsctx.fillStyle = rsg;
  rsctx.fillRect(0, 0, 128, 128);
  const rainSplashMap = new THREE.CanvasTexture(rsc);
  rainSplashMap.colorSpace = THREE.SRGBColorSpace;

  // 29b. Dynamic drifting translucent storm cloud veil layer for animated sky dome
  const [clc, clctx] = makeCanvas(1024, 512);
  clctx.clearRect(0, 0, 1024, 512);
  for (let i = 0; i < 65; i++) {
    const cx = rand() * 1024;
    const cy = 60 + rand() * 200;
    const cr = 50 + rand() * 120;
    const cg = clctx.createRadialGradient(cx, cy, 4, cx, cy, cr);
    const bright = rand() > 0.5 ? '110, 138, 174' : '24, 38, 58';
    cg.addColorStop(0.0, `rgba(${bright}, 0.24)`);
    cg.addColorStop(0.55, `rgba(${bright}, 0.08)`);
    cg.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    clctx.fillStyle = cg;
    clctx.beginPath();
    clctx.ellipse(cx, cy, cr * 1.9, cr * 0.65, 0, 0, Math.PI * 2);
    clctx.fill();
  }
  const cloudLayerMap = new THREE.CanvasTexture(clc);
  cloudLayerMap.colorSpace = THREE.SRGBColorSpace;
  cloudLayerMap.wrapS = THREE.RepeatWrapping;
  cloudLayerMap.wrapT = THREE.ClampToEdgeWrapping;

  // 29c. Wet dark rubber & water-cleared tire track decal texture
  const [tmc, tmctx] = makeCanvas(64, 128);
  tmctx.clearRect(0, 0, 64, 128);
  for (const tx of [14, 24, 40, 50]) {
    const tg = tmctx.createLinearGradient(0, 0, 0, 128);
    tg.addColorStop(0.0, 'rgba(3, 4, 6, 0)');
    tg.addColorStop(0.2, 'rgba(3, 4, 6, 0.55)');
    tg.addColorStop(0.8, 'rgba(3, 4, 6, 0.55)');
    tg.addColorStop(1.0, 'rgba(3, 4, 6, 0)');
    tmctx.fillStyle = tg;
    tmctx.fillRect(tx - 3, 0, 6, 128);
  }
  const tireMarkMap = new THREE.CanvasTexture(tmc);
  tireMarkMap.colorSpace = THREE.SRGBColorSpace;

  // 30. Fine 2x2 diagonal twill satin carbon-fiber texture (256x256) for GT car body & aero
  const [cwc, cwctx] = makeCanvas(256, 256);
  cwctx.fillStyle = '#20262f';
  cwctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      cwctx.fillStyle = diag ? '#2e3642' : '#181d24';
      cwctx.fillRect(x, y, 6, 4);
      cwctx.fillStyle = diag ? '#1a2028' : '#353f4d';
      cwctx.fillRect(x + 2, y + 4, 6, 4);
    }
  }
  const carbonWeaveMap = new THREE.CanvasTexture(cwc);
  carbonWeaveMap.colorSpace = THREE.SRGBColorSpace;
  carbonWeaveMap.wrapS = THREE.RepeatWrapping;
  carbonWeaveMap.wrapT = THREE.RepeatWrapping;
  carbonWeaveMap.repeat.set(8, 8);
  carbonWeaveMap.anisotropy = maxAnisotropy;

  return {
    roadMap,
    roadBump,
    roadRough,
    railMap,
    concreteMap,
    hazardChevronMap,
    dashMap,
    clusterMap,
    groundMap,
    contactShadow,
    rustMap,
    carPaintRough,
    plateMap,
    fleshMap,
    fleshBump,
    fleshRough,
    hairMap,
    skyMap,
    treeBranchMap,
    glowSprite,
    muzzleStarMap,
    headlightPoolMap,
    headlightConeMap,
    windshieldRainMap,
    highwaySignMap,
    monsterHeadMap,
    nosBottleMap,
    ammoCanMap,
    lampPoolMap,
    lampStreakMap,
    exhaustFlameMap,
    cityFacadeMap,
    cityFacadeMapB,
    cityFacadeMapC,
    tokyoSkylineMap,
    rainSplashMap,
    cloudLayerMap,
    tireMarkMap,
    carbonWeaveMap,
    dispose: () => {
      roadMap.dispose();
      roadBump.dispose();
      roadRough.dispose();
      railMap.dispose();
      concreteMap.dispose();
      hazardChevronMap.dispose();
      dashMap.dispose();
      clusterMap.dispose();
      groundMap.dispose();
      contactShadow.dispose();
      rustMap.dispose();
      carPaintRough.dispose();
      plateMap.dispose();
      fleshMap.dispose();
      fleshBump.dispose();
      fleshRough.dispose();
      hairMap.dispose();
      skyMap.dispose();
      treeBranchMap.dispose();
      glowSprite.dispose();
      muzzleStarMap.dispose();
      headlightPoolMap.dispose();
      headlightConeMap.dispose();
      windshieldRainMap.dispose();
      highwaySignMap.dispose();
      monsterHeadMap.dispose();
      nosBottleMap.dispose();
      ammoCanMap.dispose();
      lampPoolMap.dispose();
      lampStreakMap.dispose();
      exhaustFlameMap.dispose();
      cityFacadeMap.dispose();
      cityFacadeMapB.dispose();
      cityFacadeMapC.dispose();
      tokyoSkylineMap.dispose();
      rainSplashMap.dispose();
      cloudLayerMap.dispose();
      tireMarkMap.dispose();
      carbonWeaveMap.dispose();
    },
  };
}
