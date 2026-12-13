import * as THREE from 'three';

export type BallVariant =
  | 'MIRROR_TROPHY_BALL'
  | 'SILVER_SPURS'
  | 'BLACK_SPURS'
  | 'FIESTA_CLASSIC'
  | 'PRO_ORANGE';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

export function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

// =========================================================================
// PROCEDURAL STUDIO HDRI ENVIRONMENT MAP (SPURS SILVER, BLACK & FIESTA)
// =========================================================================
function createStudioEnvMap(
  renderer: THREE.WebGLRenderer,
  disposables: Array<{ dispose: () => void }>,
  isSoftwareGl = false
): THREE.Texture {
  const W = isSoftwareGl ? 256 : 512;
  const H = isSoftwareGl ? 128 : 256;
  const sx = W / 1024;
  const sy = H / 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Sleek Obsidian-Black & Gunmetal-Silver Studio Walls
  const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
  wallGrad.addColorStop(0, '#040507');
  wallGrad.addColorStop(0.5, '#121720');
  wallGrad.addColorStop(1, '#020304');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);

  const addSoftbox = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: string
  ) => {
    const px = x * sx;
    const py = y * sy;
    const pw = w * sx;
    const ph = h * sy;
    const grad = ctx.createLinearGradient(px, py, px + pw, py + ph);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, pw, ph);
  };

  // Overhead Crisp White Key Softbox
  addSoftbox(95, 14, 834, 82, 'rgba(255, 255, 255, 0.98)');
  // High-Contrast Vertical Studio Softbox Ribbons (creates authentic liquid mirror-gold & chrome bands)
  addSoftbox(62, 70, 88, 340, 'rgba(255, 252, 240, 0.96)');
  addSoftbox(224, 95, 64, 315, 'rgba(255, 240, 200, 0.88)');
  addSoftbox(392, 84, 52, 325, 'rgba(248, 250, 252, 0.92)');
  addSoftbox(556, 98, 72, 310, 'rgba(254, 243, 199, 0.85)');
  addSoftbox(714, 78, 86, 330, 'rgba(255, 255, 255, 0.95)');
  addSoftbox(876, 86, 108, 310, 'rgba(226, 232, 240, 0.92)');
  // Subtle Spurs Fiesta Side Rim Reflections (Teal & Pink)
  addSoftbox(150, 310, 80, 120, 'rgba(0, 178, 169, 0.28)');
  addSoftbox(790, 310, 80, 120, 'rgba(239, 66, 111, 0.28)');
  // Warm Champagne & Silver Floor Bounce Strip
  addSoftbox(110, 412, 804, 54, 'rgba(235, 224, 195, 0.58)');

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envTarget = pmremGenerator.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmremGenerator.dispose();
  disposables.push(envTarget);

  return envTarget.texture;
}

// =========================================================================
// PROCEDURAL 3D BASKETBALL & SPURS UNIFORM TEXTURE GENERATOR
// =========================================================================
export function build3DBasketballTextures(
  variant: BallVariant,
  maxAnisotropy = 4
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const W = 512;
  const H = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rCtx = roughCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = variant === 'PRO_ORANGE' ? '#929292' : '#404040';
  rCtx.fillRect(0, 0, W, H);

  if (variant === 'MIRROR_TROPHY_BALL') {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#FFF7CC');
    grad.addColorStop(0.35, '#F9DC75');
    grad.addColorStop(0.7, '#E0B243');
    grad.addColorStop(1, '#C69228');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    rCtx.fillStyle = '#0C0C0C';
    rCtx.fillRect(0, 0, W, H);
  } else if (variant === 'SILVER_SPURS') {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.32, '#DCE3E8');
    grad.addColorStop(0.68, '#9AA6B2');
    grad.addColorStop(1, '#CBD5E1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  } else if (variant === 'BLACK_SPURS') {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#3F3F46');
    grad.addColorStop(0.45, '#09090B');
    grad.addColorStop(1, '#18181B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  } else if (variant === 'FIESTA_CLASSIC') {
    const gTeal = ctx.createLinearGradient(0, 0, W / 3, H);
    gTeal.addColorStop(0, '#2DD4BF');
    gTeal.addColorStop(0.5, '#00B2A9');
    gTeal.addColorStop(1, '#0F766E');
    ctx.fillStyle = gTeal;
    ctx.fillRect(0, 0, W / 3, H);

    const gPink = ctx.createLinearGradient(W / 3, 0, (W * 2) / 3, H);
    gPink.addColorStop(0, '#FB7185');
    gPink.addColorStop(0.5, '#EF426F');
    gPink.addColorStop(1, '#BE185D');
    ctx.fillStyle = gPink;
    ctx.fillRect(W / 3, 0, W / 3, H);

    const gGold = ctx.createLinearGradient((W * 2) / 3, 0, W, H);
    gGold.addColorStop(0, '#FEF08A');
    gGold.addColorStop(0.5, '#FFCD00');
    gGold.addColorStop(1, '#CA8A04');
    ctx.fillStyle = gGold;
    ctx.fillRect((W * 2) / 3, 0, W / 3 + 2, H);
  } else {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#F97316');
    grad.addColorStop(0.45, '#C2410C');
    grad.addColorStop(1, '#7C2D12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  // Subtle micro-pebble grain on basketball panels (skip heavy pebble on mirror-smooth gold trophy ball)
  if (variant !== 'MIRROR_TROPHY_BALL') {
    for (let i = 0; i < 1100; i++) {
      const px = (i * 73) % W;
      const py = (i * 137) % H;
      const pr = 1.1 + (i % 3) * 0.45;
      bCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(20,20,20,0.18)';
      bCtx.beginPath();
      bCtx.arc(px, py, pr, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Crisp Deep Recessed Basketball Seams
  const drawSeams = (
    c: CanvasRenderingContext2D,
    strokeColor: string,
    lineWidth: number
  ) => {
    c.save();
    c.strokeStyle = strokeColor;
    c.lineWidth = lineWidth;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, H * 0.5);
    c.lineTo(W, H * 0.5);
    c.moveTo(W * 0.25, 0);
    c.lineTo(W * 0.25, H);
    c.moveTo(W * 0.75, 0);
    c.lineTo(W * 0.75, H);
    c.stroke();

    c.beginPath();
    c.ellipse(W * 0.25, H * 0.5, 86, 118, 0, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.ellipse(W * 0.75, H * 0.5, 86, 118, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  };

  if (variant === 'MIRROR_TROPHY_BALL') {
    drawSeams(ctx, '#6E4C10', 4);
    drawSeams(bCtx, '#1A1A1A', 6);
    drawSeams(rCtx, '#424242', 4);
  } else {
    const seamColor = variant === 'BLACK_SPURS' ? '#DCE3EA' : '#050507';
    drawSeams(ctx, seamColor, 13);
    drawSeams(bCtx, '#000000', 16);
    drawSeams(rCtx, '#F0F0F0', 13);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

function createBrushedPebbleReliefTextures(
  maxAnisotropy = 4
): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = S;
  colorCanvas.height = S;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = S;
  bumpCanvas.height = S;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = S;
  roughCanvas.height = S;
  const rCtx = roughCanvas.getContext('2d')!;

  // Diagonal Brushed Metallic Silver-Slate Base Tone (Rich 3D Contrast, Never Flat White)
  const metalGrad = cCtx.createLinearGradient(0, 0, S, S);
  metalGrad.addColorStop(0, '#D8E0EA');
  metalGrad.addColorStop(0.28, '#93A0AF');
  metalGrad.addColorStop(0.56, '#E2E8F0');
  metalGrad.addColorStop(0.82, '#7D8A99');
  metalGrad.addColorStop(1, '#CBD5E1');
  cCtx.fillStyle = metalGrad;
  cCtx.fillRect(0, 0, S, S);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#474747';
  rCtx.fillRect(0, 0, S, S);

  // Fine horizontal brushed-metal micro-grain across all 3 maps
  for (let y = 0; y < S; y += 2) {
    const shade = 104 + ((y * 23) % 44);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(0, y, S, 1);
    const rShade = 56 + ((y * 17) % 34);
    rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
    rCtx.fillRect(0, y, S, 1);
    cCtx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.09)';
    cCtx.fillRect(0, y, S, 1);
  }

  // Subtle micro-pebble relief dots
  for (let i = 0; i < 1100; i++) {
    const x = (i * 53) % S;
    const y = (i * 97) % S;
    const rad = 0.9 + (i % 3) * 0.45;
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.32)' : 'rgba(16,16,16,0.3)';
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();

    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(0.55, 0.55);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.6, 1.6);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1.6, 1.6);
  roughnessMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap, roughnessMap };
}

function createSoftRadialTexture(
  stops: Array<[number, string]>,
  size = 128
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  stops.forEach(([offset, color]) => grad.addColorStop(offset, color));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SharedTrophyAssets {
  plinthGeo: THREE.ExtrudeGeometry;
  collarGeo: THREE.CylinderGeometry;
  coneGeo: THREE.LatheGeometry;
  cupInnerGeo: THREE.CylinderGeometry;
  crownGeo: THREE.SphereGeometry;
  crownBallTex: {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };
}

function createSharedTrophyAssets(
  maxAniso: number,
  disposables: Array<{ dispose: () => void }>,
  isSoftwareGl = false
): SharedTrophyAssets {
  const radialSegs = isSoftwareGl ? 28 : 48;

  // 1. Sleek Square Chamfered Mirror-Gold Plinth Base (matches real Larry O'Brien square plate)
  const sqHalf = 0.92;
  const plinthShape = new THREE.Shape();
  plinthShape.moveTo(-sqHalf, -sqHalf);
  plinthShape.lineTo(sqHalf, -sqHalf);
  plinthShape.lineTo(sqHalf, sqHalf);
  plinthShape.lineTo(-sqHalf, sqHalf);
  plinthShape.closePath();

  const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  plinthGeo.rotateX(-Math.PI / 2);

  // 2. Subtle Circular Collar Foot Connecting Cone to Square Base
  const collarGeo = new THREE.CylinderGeometry(0.41, 0.49, 0.12, radialSegs);

  // 3. Smooth Continuous Flared Mirror-Gold Funnel Cone with Rolled Top Lip
  const conePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.39, 0.55),
    new THREE.Vector2(0.46, 1.15),
    new THREE.Vector2(0.56, 1.75),
    new THREE.Vector2(0.67, 2.28),
    new THREE.Vector2(0.71, 2.34),
    new THREE.Vector2(0.69, 2.39),
    new THREE.Vector2(0.63, 2.39),
    new THREE.Vector2(0.55, 2.02),
    new THREE.Vector2(0.0, 2.02),
  ];
  const coneGeo = new THREE.LatheGeometry(conePts, radialSegs);
  const cupInnerGeo = new THREE.CylinderGeometry(0.58, 0.46, 0.18, radialSegs);

  // 4. Mirror-Polished Oversized 24k Gold Basketball
  const crownGeo = new THREE.SphereGeometry(0.88, radialSegs, isSoftwareGl ? 22 : 34);
  const crownBallTex = build3DBasketballTextures('MIRROR_TROPHY_BALL', maxAniso);

  disposables.push(
    plinthGeo,
    collarGeo,
    coneGeo,
    cupInnerGeo,
    crownGeo,
    crownBallTex.map,
    crownBallTex.bumpMap,
    crownBallTex.roughnessMap
  );

  return {
    plinthGeo,
    collarGeo,
    coneGeo,
    cupInnerGeo,
    crownGeo,
    crownBallTex,
  };
}

function createEtchedBackboardTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 320);

  // Ice-Silver Tempered Arena Glass Sheen
  const glassGrad = ctx.createLinearGradient(0, 0, 512, 320);
  glassGrad.addColorStop(0, 'rgba(241, 245, 249, 0.24)');
  glassGrad.addColorStop(0.5, 'rgba(196, 206, 212, 0.14)');
  glassGrad.addColorStop(1, 'rgba(15, 23, 42, 0.18)');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(0, 0, 512, 320);

  // Outer Chrome-Silver Frame Border
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 488, 296);

  // Etched Fiesta 3-Stripe Ribbon + White/Silver Spurs U-Spur & 7-Point Star Watermark on Backboard
  ctx.save();
  ctx.translate(216, 18);
  ctx.scale(0.68, 0.68);
  ctx.save();
  ctx.translate(62, 63);
  ctx.rotate((-15 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(0, 178, 169, 0.42)';
  ctx.fillRect(-66, -18, 132, 12);
  ctx.fillStyle = 'rgba(239, 66, 111, 0.42)';
  ctx.fillRect(-66, -6, 132, 12);
  ctx.fillStyle = 'rgba(255, 205, 0, 0.42)';
  ctx.fillRect(-66, 6, 132, 12);
  ctx.restore();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.68)';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'miter';
  const spurPts: Array<[number, number]> = [
    [61, 10], [75, 10], [75, 25], [61.2, 48], [76.2, 48], [90, 25],
    [90, 18], [96, 10], [110, 10], [110, 25], [91.4, 56], [86.5, 63],
    [57.5, 63], [46.5, 85], [37, 85], [48, 63], [41.5, 63], [37, 55],
    [55, 25], [55, 18],
  ];
  ctx.beginPath();
  spurPts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const r = i % 2 === 0 ? 22.8 : 8.8;
    const a = (-64.3 * Math.PI) / 180 + (i * Math.PI) / 7;
    const x = 38.8 + Math.cos(a) * r;
    const y = 91 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
  const innerPts: Array<[number, number]> = [
    [61.5, 26], [68.5, 26], [52.9, 52], [80.9, 52], [96.5, 26], [103.5, 26],
    [84.6, 57.5], [58.2, 57.5], [44.5, 85], [39.8, 84], [52.8, 57.5], [42.6, 57.5],
  ];
  ctx.beginPath();
  innerPts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.font = '900 15px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.52)';
  ctx.textAlign = 'center';
  ctx.fillText('FROST BANK CENTER · TASK HUD', 256, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createLarryOBrienTrophy(
  scale: number,
  isCenterHero: boolean,
  _year: string,
  _maxAniso: number,
  assets: SharedTrophyAssets,
  disposables: Array<{ dispose: () => void }>
): { group: THREE.Group; crownBall: THREE.Mesh } {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  // Photoreal 24k Mirror-Polished Gold Material (high-contrast liquid metallic reflection)
  const mirrorGoldMat = new THREE.MeshPhysicalMaterial({
    color: isCenterHero ? 0xffdf76 : 0xf2c852,
    metalness: 1.0,
    roughness: 0.045,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: isCenterHero ? 2.45 : 2.15,
  });

  const deepInteriorGoldMat = new THREE.MeshStandardMaterial({
    color: 0x3b2706,
    metalness: 0.92,
    roughness: 0.28,
    envMapIntensity: 0.9,
  });

  // 1. Chamfered Square Mirror-Gold Plinth Base (rests cleanly at local y = 0)
  const plinth = new THREE.Mesh(assets.plinthGeo, mirrorGoldMat);
  plinth.position.y = 0.05;
  plinth.rotation.y = 0.14;
  group.add(plinth);

  // 2. Smooth Flared Mirror-Gold Funnel Column + Collar Seat
  const collar = new THREE.Mesh(assets.collarGeo, mirrorGoldMat);
  collar.position.set(0.08, 0.28, 0);
  group.add(collar);

  const funnelCone = new THREE.Mesh(assets.coneGeo, mirrorGoldMat);
  funnelCone.position.set(0.08, 0.28, 0);
  funnelCone.rotation.z = 0.032;
  group.add(funnelCone);

  const cupInterior = new THREE.Mesh(assets.cupInnerGeo, deepInteriorGoldMat);
  cupInterior.position.set(0.01, 2.48, 0);
  cupInterior.rotation.z = 0.032;
  group.add(cupInterior);

  // 3. Mirror-Polished 24k Gold Basketball Perched Slightly Left Atop the Flared Rim
  const crownMat = new THREE.MeshPhysicalMaterial({
    map: assets.crownBallTex.map,
    bumpMap: assets.crownBallTex.bumpMap,
    bumpScale: 0.038,
    roughnessMap: assets.crownBallTex.roughnessMap,
    color: isCenterHero ? 0xffe485 : 0xf5cc58,
    metalness: 1.0,
    roughness: 0.042,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: isCenterHero ? 2.5 : 2.2,
  });
  const crownBall = new THREE.Mesh(assets.crownGeo, crownMat);
  crownBall.position.set(-0.18, 3.24, 0.06);
  crownBall.rotation.set(0.32, -0.46, 0.22);
  group.add(crownBall);

  disposables.push(mirrorGoldMat, deepInteriorGoldMat, crownMat);

  return { group, crownBall };
}

// =========================================================================
// TRUE 3D EXTRUDED FIESTA 3-STRIPE SPURS U-SPUR MONUMENT
// Composite Assembly: 3 Diagonal Fiesta Stripes (Teal/Pink/Gold) + Chrome Rim,
// Obsidian Body, Faceted Prong Bevels, Brushed Silver Y/U Channel, 7-Point Star
// =========================================================================
function create3DTexasSpursMonument(
  disposables: Array<{ dispose: () => void }>,
  maxAniso = 4
): THREE.Group {
  const group = new THREE.Group();
  const S = 0.044;
  const toVec2 = ([x, y]: [number, number]) =>
    new THREE.Vector2((x - 60) * S, (64 - y) * S);

  const buildShape = (pts: Array<[number, number]>) => {
    const sh = new THREE.Shape();
    pts.forEach((pt, idx) => {
      const v = toVec2(pt);
      if (idx === 0) sh.moveTo(v.x, v.y);
      else sh.lineTo(v.x, v.y);
    });
    sh.closePath();
    return sh;
  };

  const buildStarShape = (
    cx: number,
    cy: number,
    outerR: number,
    innerR: number
  ) => {
    const sh = new THREE.Shape();
    const startRad = (-64.3 * Math.PI) / 180;
    for (let i = 0; i < 14; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = startRad + (i * Math.PI) / 7;
      const v = toVec2([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      if (i === 0) sh.moveTo(v.x, v.y);
      else sh.lineTo(v.x, v.y);
    }
    sh.closePath();
    return sh;
  };

  const outerSpurPts: Array<[number, number]> = [
    [61, 10],
    [75, 10],
    [75, 25],
    [61.2, 48],
    [76.2, 48],
    [90, 25],
    [90, 18],
    [96, 10],
    [110, 10],
    [110, 25],
    [91.4, 56],
    [86.5, 63],
    [57.5, 63],
    [46.5, 85],
    [37, 85],
    [48, 63],
    [41.5, 63],
    [37, 55],
    [55, 25],
    [55, 18],
  ];

  const innerSilverPts: Array<[number, number]> = [
    [61.5, 26],
    [68.5, 26],
    [52.9, 52],
    [80.9, 52],
    [96.5, 26],
    [103.5, 26],
    [84.6, 57.5],
    [58.2, 57.5],
    [44.5, 85],
    [39.8, 84],
    [52.8, 57.5],
    [42.6, 57.5],
  ];

  const outerSpurShape = buildShape(outerSpurPts);
  const outerStarShape = buildStarShape(38.8, 91, 22.8, 8.8);
  const innerSilverShape = buildShape(innerSilverPts);
  const innerStarShape = buildStarShape(38.8, 91, 13.4, 5.0);

  const relief = createBrushedPebbleReliefTextures(maxAniso);
  disposables.push(relief.colorMap, relief.bumpMap, relief.roughnessMap);

  // Materials
  const dropShadowMat = new THREE.MeshBasicMaterial({
    color: 0x020305,
    transparent: true,
    opacity: 0.72,
  });

  const whiteChromeRimMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    metalness: 0.24,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.9,
  });

  const obsidianBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a0d12,
    metalness: 0.82,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 2.2,
  });

  const brushedSilverMat = new THREE.MeshPhysicalMaterial({
    map: relief.colorMap,
    color: 0xf8fafc,
    metalness: 0.94,
    roughness: 0.14,
    anisotropy: 0.85,
    anisotropyRotation: 0.4,
    bumpMap: relief.bumpMap,
    bumpScale: 0.065,
    roughnessMap: relief.roughnessMap,
    envMapIntensity: 2.35,
    emissive: 0x1e293b,
    emissiveIntensity: 0.1,
  });

  const slateFacetMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.9,
  });

  // 0. 3 Diagonal Fiesta Stripes Directly Behind the U-Spur (Teal Top / Pink Mid / Gold Bottom)
  const stripeW = 132 * S;
  const stripeH = 12.2 * S;
  const stripeShape = new THREE.Shape();
  stripeShape.moveTo(-stripeW / 2, -stripeH / 2);
  stripeShape.lineTo(stripeW / 2, -stripeH / 2);
  stripeShape.lineTo(stripeW / 2, stripeH / 2);
  stripeShape.lineTo(-stripeW / 2, stripeH / 2);
  stripeShape.closePath();

  const stripeGeo = new THREE.ExtrudeGeometry(stripeShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.014,
    bevelSegments: 2,
  });

  const makeStripeMat = (hex: number, emissiveHex: number) =>
    new THREE.MeshPhysicalMaterial({
      color: hex,
      metalness: 0.24,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.55,
      emissive: emissiveHex,
      emissiveIntensity: 0.14,
    });

  const tealStripeMat = makeStripeMat(0x00b2a9, 0x004d49);
  const pinkStripeMat = makeStripeMat(0xef426f, 0x5c0f26);
  const goldStripeMat = makeStripeMat(0xffcd00, 0x6b4e00);

  const fiestaRibbonGroup = new THREE.Group();
  fiestaRibbonGroup.position.set(2 * S, 1 * S, -0.31);
  fiestaRibbonGroup.rotation.z = 0.26;

  const tealStripeMesh = new THREE.Mesh(stripeGeo, tealStripeMat);
  tealStripeMesh.position.y = stripeH;
  const pinkStripeMesh = new THREE.Mesh(stripeGeo, pinkStripeMat);
  pinkStripeMesh.position.y = 0;
  const goldStripeMesh = new THREE.Mesh(stripeGeo, goldStripeMat);
  goldStripeMesh.position.y = -stripeH;
  fiestaRibbonGroup.add(tealStripeMesh, pinkStripeMesh, goldStripeMesh);
  group.add(fiestaRibbonGroup);

  disposables.push(stripeGeo, tealStripeMat, pinkStripeMat, goldStripeMat);

  // 1. Soft Drop Shadow Silhouette
  const shadowSpurGeo = new THREE.ExtrudeGeometry(outerSpurShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.16,
    bevelSegments: 2,
  });
  const shadowStarGeo = new THREE.ExtrudeGeometry(outerStarShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.16,
    bevelSegments: 2,
  });
  const shadowSpurMesh = new THREE.Mesh(shadowSpurGeo, dropShadowMat);
  shadowSpurMesh.position.set(0.14, -0.18, -0.46);
  const shadowStarMesh = new THREE.Mesh(shadowStarGeo, dropShadowMat);
  shadowStarMesh.position.set(0.14, -0.18, -0.46);
  group.add(shadowSpurMesh, shadowStarMesh);

  // 2. Unified White/Platinum Chrome Outer Rim Frame
  const rimSpurGeo = new THREE.ExtrudeGeometry(outerSpurShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.11,
    bevelSegments: 4,
  });
  const rimStarGeo = new THREE.ExtrudeGeometry(outerStarShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.1,
    bevelSegments: 4,
  });
  const rimSpurMesh = new THREE.Mesh(rimSpurGeo, whiteChromeRimMat);
  rimSpurMesh.position.z = -0.16;
  const rimStarMesh = new THREE.Mesh(rimStarGeo, whiteChromeRimMat);
  rimStarMesh.position.z = -0.16;
  group.add(rimSpurMesh, rimStarMesh);

  // 3. Sculpted Obsidian Black 3D Spur Body + 7-Point Star
  const bodySpurGeo = new THREE.ExtrudeGeometry(outerSpurShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.032,
    bevelSegments: 4,
  });
  const bodyStarGeo = new THREE.ExtrudeGeometry(outerStarShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.028,
    bevelSegments: 4,
  });
  const bodySpurMesh = new THREE.Mesh(bodySpurGeo, obsidianBodyMat);
  bodySpurMesh.position.z = -0.09;
  const bodyStarMesh = new THREE.Mesh(bodyStarGeo, obsidianBodyMat);
  bodyStarMesh.position.z = -0.09;
  group.add(bodySpurMesh, bodyStarMesh);

  // 4. Raised Brushed Silver Inner Y/U Channel + Inner 7-Point Star
  const silverSpurGeo = new THREE.ExtrudeGeometry(innerSilverShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.022,
    bevelSegments: 3,
  });
  const silverStarGeo = new THREE.ExtrudeGeometry(innerStarShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  const silverSpurMesh = new THREE.Mesh(silverSpurGeo, brushedSilverMat);
  silverSpurMesh.position.z = 0.07;
  const silverStarMesh = new THREE.Mesh(silverStarGeo, brushedSilverMat);
  silverStarMesh.position.z = 0.07;
  group.add(silverSpurMesh, silverStarMesh);

  // 5. Faceted 3D Vertical Beveled Prong Tip Caps (Left & Right Prong)
  const capPolygons: Array<{
    pts: Array<[number, number]>;
    mat: THREE.Material;
    zOffset: number;
  }> = [
    // Left Prong Cap
    { pts: [[62, 12.2], [65, 12.2], [65, 18.6], [57.2, 18.6]], mat: brushedSilverMat, zOffset: 0.14 },
    { pts: [[65, 12.2], [72.8, 12.2], [72.8, 18.6], [65, 18.6]], mat: slateFacetMat, zOffset: 0.12 },
    { pts: [[57.2, 19.6], [65, 19.6], [65, 23.8], [57.2, 23.8]], mat: whiteChromeRimMat, zOffset: 0.13 },
    // Right Prong Cap
    { pts: [[97, 12.2], [100, 12.2], [100, 18.6], [92.2, 18.6]], mat: brushedSilverMat, zOffset: 0.14 },
    { pts: [[100, 12.2], [107.8, 12.2], [107.8, 18.6], [100, 18.6]], mat: slateFacetMat, zOffset: 0.12 },
    { pts: [[92.2, 19.6], [100, 19.6], [100, 23.8], [92.2, 23.8]], mat: whiteChromeRimMat, zOffset: 0.13 },
  ];

  capPolygons.forEach(({ pts, mat, zOffset }) => {
    const capGeo = new THREE.ExtrudeGeometry(buildShape(pts), {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    const capMesh = new THREE.Mesh(capGeo, mat);
    capMesh.position.z = zOffset;
    group.add(capMesh);
    disposables.push(capGeo);
  });

  // 6. Recessed Obsidian Pivot Center Hub Inside 7-Point Star Rowel
  const hubPos = toVec2([38.8, 91]);
  const hubGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.42, 24);
  const hubMesh = new THREE.Mesh(hubGeo, obsidianBodyMat);
  hubMesh.rotation.x = Math.PI / 2;
  hubMesh.position.set(hubPos.x, hubPos.y, 0.24);
  group.add(hubMesh);

  disposables.push(
    dropShadowMat,
    whiteChromeRimMat,
    obsidianBodyMat,
    brushedSilverMat,
    slateFacetMat,
    shadowSpurGeo,
    shadowStarGeo,
    rimSpurGeo,
    rimStarGeo,
    bodySpurGeo,
    bodyStarGeo,
    silverSpurGeo,
    silverStarGeo,
    hubGeo
  );

  return group;
}

// =========================================================================
// SHARED ENDLESS PILING 3D BASKETBALL PHYSICS ENGINE
// Spawns 3D basketballs continuously with zero cap; balls bounce, collide
// sphere-to-sphere, stack and pile on top of each other, and remain on
// screen until cleanup() runs when the user touches to continue.
// =========================================================================
interface PilingBallConfig {
  scene: THREE.Scene;
  disposables: Array<{ dispose: () => void }>;
  isSoftwareGl: boolean;
  maxAniso: number;
  floorY: number;
  getHalfWidth: () => number;
  minZ: number;
  maxZ: number;
  spawnYMin: number;
  spawnYMax: number;
  minRadius: number;
  maxRadius: number;
  initialCount: number;
  spawnIntervalSec: number;
  gravity: number;
  onBounceThump?: () => void;
}

function createEndlessPilingBasketballs(cfg: PilingBallConfig) {
  const texOrange = build3DBasketballTextures('PRO_ORANGE', cfg.maxAniso);
  const texSilver = build3DBasketballTextures('SILVER_SPURS', cfg.maxAniso);
  const texBlack = build3DBasketballTextures('BLACK_SPURS', cfg.maxAniso);
  const texFiesta = build3DBasketballTextures('FIESTA_CLASSIC', cfg.maxAniso);
  [texOrange, texSilver, texBlack, texFiesta].forEach(t => {
    cfg.disposables.push(t.map, t.bumpMap, t.roughnessMap);
  });

  const matOrange = new THREE.MeshStandardMaterial({
    map: texOrange.map,
    bumpMap: texOrange.bumpMap,
    bumpScale: 0.095,
    roughnessMap: texOrange.roughnessMap,
    metalness: 0.14,
    roughness: 0.34,
    envMapIntensity: 1.45,
  });
  const matSilver = new THREE.MeshStandardMaterial({
    map: texSilver.map,
    bumpMap: texSilver.bumpMap,
    bumpScale: 0.09,
    roughnessMap: texSilver.roughnessMap,
    metalness: 0.88,
    roughness: 0.2,
    envMapIntensity: 1.85,
  });
  const matBlack = new THREE.MeshStandardMaterial({
    map: texBlack.map,
    bumpMap: texBlack.bumpMap,
    bumpScale: 0.09,
    roughnessMap: texBlack.roughnessMap,
    metalness: 0.56,
    roughness: 0.26,
    envMapIntensity: 1.65,
  });
  const matFiesta = new THREE.MeshStandardMaterial({
    map: texFiesta.map,
    bumpMap: texFiesta.bumpMap,
    bumpScale: 0.09,
    roughnessMap: texFiesta.roughnessMap,
    metalness: 0.35,
    roughness: 0.28,
    envMapIntensity: 1.55,
  });

  const sharedBallGeo = new THREE.SphereGeometry(
    1,
    cfg.isSoftwareGl ? 18 : 28,
    cfg.isSoftwareGl ? 14 : 20
  );
  const ballShadowGeo = new THREE.PlaneGeometry(2.6, 2.6);
  const ballShadowTex = createSoftRadialTexture([
    [0, 'rgba(196, 206, 212, 0.28)'],
    [0.36, 'rgba(15, 23, 42, 0.32)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
  const ballShadowMat = new THREE.MeshBasicMaterial({
    map: ballShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });

  cfg.disposables.push(
    matOrange,
    matSilver,
    matBlack,
    matFiesta,
    sharedBallGeo,
    ballShadowGeo,
    ballShadowTex,
    ballShadowMat
  );

  const mats = [matOrange, matSilver, matBlack, matFiesta];
  const balls: Array<{
    mesh: THREE.Mesh;
    refl: THREE.Mesh | null;
    r: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    spinX: number;
    spinY: number;
    grounded: boolean;
  }> = [];

  let spawnIndex = 0;
  let spawnAccum = 0;
  let lastThumpTime = -1;

  const spawnBall = (initialDropSpread = false) => {
    const idx = spawnIndex++;
    const r = cfg.minRadius + Math.random() * (cfg.maxRadius - cfg.minRadius);
    const mesh = new THREE.Mesh(sharedBallGeo, mats[idx % mats.length]);
    mesh.scale.setScalar(r);

    const halfW = Math.max(1.2, cfg.getHalfWidth() - r);
    const side = idx % 2 === 0 ? 1 : -1;
    const xSpread = Math.random() * halfW;
    const x = side * (xSpread * 0.85 + Math.random() * halfW * 0.15);
    const clampedX = Math.max(-halfW, Math.min(halfW, x));
    const y = initialDropSpread
      ? cfg.spawnYMin + Math.random() * (cfg.spawnYMax - cfg.spawnYMin + 3.5)
      : cfg.spawnYMin + Math.random() * (cfg.spawnYMax - cfg.spawnYMin);
    const z = cfg.minZ + Math.random() * (cfg.maxZ - cfg.minZ);

    mesh.position.set(clampedX, y, z);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI * 0.5);
    cfg.scene.add(mesh);

    let refl: THREE.Mesh | null = null;
    if (balls.length < 32) {
      refl = new THREE.Mesh(ballShadowGeo, ballShadowMat);
      refl.rotation.x = -Math.PI / 2;
      refl.position.set(clampedX, cfg.floorY + 0.02, z);
      cfg.scene.add(refl);
    }

    balls.push({
      mesh,
      refl,
      r,
      x: clampedX,
      y,
      z,
      vx: (Math.random() - 0.5) * 1.8,
      vy: -1.5 - Math.random() * 2.5,
      vz: (Math.random() - 0.5) * 1.4,
      spinX: (Math.random() - 0.5) * 3.0,
      spinY: (Math.random() - 0.5) * 3.4,
      grounded: false,
    });
  };

  for (let i = 0; i < cfg.initialCount; i++) {
    spawnBall(true);
  }

  const update = (dt: number, elapsed: number) => {
    spawnAccum += dt;
    while (spawnAccum >= cfg.spawnIntervalSec) {
      spawnAccum -= cfg.spawnIntervalSec;
      spawnBall(false);
    }

    const halfW = cfg.getHalfWidth();

    // 1. Integrate gravity, spin & container bounds
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      b.vy -= cfg.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      const speedSq = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz;
      if (!b.grounded || speedSq > 0.08) {
        const spinScale = b.grounded ? Math.min(1, Math.sqrt(speedSq) * 0.45) : 1;
        b.mesh.rotation.x += b.spinX * spinScale * dt;
        b.mesh.rotation.y += b.spinY * spinScale * dt;
      }

      const floorLim = cfg.floorY + b.r;
      if (b.y <= floorLim) {
        b.y = floorLim;
        if (b.vy < -3.6 && cfg.onBounceThump && elapsed - lastThumpTime > 0.14) {
          lastThumpTime = elapsed;
          cfg.onBounceThump();
        }
        b.vy = Math.abs(b.vy) > 0.55 ? -b.vy * 0.52 : 0;
        b.vx *= 0.92;
        b.vz *= 0.92;
        b.grounded = true;
      } else {
        b.grounded = false;
      }

      const limitX = Math.max(0.8, halfW - b.r);
      if (b.x > limitX) {
        b.x = limitX;
        b.vx = -Math.abs(b.vx) * 0.62;
      } else if (b.x < -limitX) {
        b.x = -limitX;
        b.vx = Math.abs(b.vx) * 0.62;
      }

      if (b.z > cfg.maxZ - b.r) {
        b.z = cfg.maxZ - b.r;
        b.vz = -Math.abs(b.vz) * 0.62;
      } else if (b.z < cfg.minZ + b.r) {
        b.z = cfg.minZ + b.r;
        b.vz = Math.abs(b.vz) * 0.62;
      }
    }

    // 2. Multi-pass 3D sphere-vs-sphere stacking & piling solver (zero per-frame heap allocations)
    const passes = cfg.isSoftwareGl ? 2 : 3;
    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const minDist = a.r + b.r;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq >= minDist * minDist) continue;

          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;

          // Grounded/lower balls support upper balls solidly so piles stack up cleanly
          const wA = a.y < b.y ? 0.25 : 0.75;
          const wB = 1 - wA;
          a.x -= nx * overlap * wA;
          a.y -= ny * overlap * wA;
          a.z -= nz * overlap * wA;
          b.x += nx * overlap * wB;
          b.y += ny * overlap * wB;
          b.z += nz * overlap * wB;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const rvz = b.vz - a.vz;
          const relNormal = rvx * nx + rvy * ny + rvz * nz;
          if (relNormal < 0) {
            const restitution = Math.abs(relNormal) > 1.4 ? 0.42 : 0.05;
            const impulse = -(1 + restitution) * relNormal * 0.5;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            a.vz -= impulse * nz;
            b.vx += impulse * nx;
            b.vy += impulse * ny;
            b.vz += impulse * nz;
          }

          // Gentle tangential friction so piled balls settle instead of sliding endlessly
          a.vx *= 0.985;
          a.vz *= 0.985;
          b.vx *= 0.985;
          b.vz *= 0.985;
          if (ny > 0.45) b.grounded = true;
          if (ny < -0.45) a.grounded = true;
        }
      }

      // Re-clamp floor/walls after each solver pass
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        const floorLim = cfg.floorY + b.r;
        if (b.y < floorLim) {
          b.y = floorLim;
          if (b.vy < 0) b.vy = 0;
          b.grounded = true;
        }
        const limitX = Math.max(0.8, halfW - b.r);
        if (b.x > limitX) b.x = limitX;
        else if (b.x < -limitX) b.x = -limitX;
        if (b.z > cfg.maxZ - b.r) b.z = cfg.maxZ - b.r;
        else if (b.z < cfg.minZ + b.r) b.z = cfg.minZ + b.r;
      }
    }

    // 3. Sleep micro-jitter & sync Three.js transforms
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.grounded && Math.abs(b.vy) < 0.12 && Math.abs(b.vx) < 0.08 && Math.abs(b.vz) < 0.08) {
        b.vx *= 0.85;
        b.vz *= 0.85;
        b.vy = 0;
      }
      b.mesh.position.set(b.x, b.y, b.z);
      if (b.refl) {
        const hAbove = Math.max(0, b.y - (cfg.floorY + b.r));
        const fade = Math.max(0, 1 - hAbove / 8);
        b.refl.position.set(b.x, cfg.floorY + 0.02, b.z);
        b.refl.visible = fade > 0.05;
        b.refl.scale.setScalar(b.r * (0.65 + fade * 0.5));
      }
    }
  };

  const cleanup = () => {
    for (let i = 0; i < balls.length; i++) {
      cfg.scene.remove(balls[i].mesh);
      if (balls[i].refl) cfg.scene.remove(balls[i].refl!);
    }
    balls.length = 0;
  };

  return { update, cleanup };
}

// =========================================================================
// STAGE 1A: FREESTANDING 3D FIESTA 3-STRIPE SPURS U-SPUR CREST
// + ENDLESS PILING 3D BASKETBALLS (REMAIN & STACK UNTIL USER TOUCHES APP)
// =========================================================================
export function mountVaultTriggerScene(
  container: HTMLDivElement,
  onBounceThump?: () => void
): { cleanup: () => void } {
  const isSoftwareGl = detectSoftwareGl();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();

  const aspect = width / height;
  const portraitScale = aspect < 0.72 ? 0.72 / Math.max(0.42, aspect) : 1;
  const camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 100);
  camera.position.set(0, 1.15 * (0.88 + 0.12 * portraitScale), 9.5 * portraitScale);
  camera.lookAt(0, -0.05, 0);

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.26;
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

  while (container.firstChild) container.removeChild(container.firstChild);
  container.appendChild(renderer.domElement);

  const disposables: Array<{ dispose: () => void }> = [];
  scene.environment = createStudioEnvMap(renderer, disposables, isSoftwareGl);

  // Studio 3-Point + Specular Sweep Lighting Rig
  const topLeftRim = new THREE.DirectionalLight(0xf8fafc, 1.7);
  topLeftRim.position.set(-6.0, 6.8, 3.6);
  scene.add(topLeftRim);

  const keySpot = new THREE.SpotLight(0xffffff, 155, 42, Math.PI / 4.2, 0.65, 1.15);
  keySpot.position.set(-4.2, 7.8, 7.0);
  scene.add(keySpot);

  const sweepSpot = new THREE.SpotLight(0xffffff, 165, 30, Math.PI / 7, 0.75, 1.2);
  sweepSpot.position.set(-4.5, -3.5, 6.5);
  scene.add(sweepSpot);

  const rimLight = new THREE.PointLight(0xe2e8f0, 48, 28, 1.25);
  rimLight.position.set(4.8, 4.2, -3.2);
  scene.add(rimLight);

  const fiestaTealBounce = new THREE.PointLight(0x00b2a9, 22, 22, 1.35);
  fiestaTealBounce.position.set(-3.4, -1.2, 3.6);
  scene.add(fiestaTealBounce);

  const fiestaPinkRim = new THREE.PointLight(0xef426f, 20, 22, 1.35);
  fiestaPinkRim.position.set(3.4, -0.8, -2.8);
  scene.add(fiestaPinkRim);

  // Soft Chrome-Silver & Fiesta Radial Halo Behind Freestanding 3D Crest
  const auraTex = createSoftRadialTexture([
    [0, 'rgba(226, 232, 240, 0.28)'],
    [0.34, 'rgba(148, 163, 184, 0.16)'],
    [0.64, 'rgba(0, 178, 169, 0.12)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ], 256);
  const auraGeo = new THREE.PlaneGeometry(10.0, 10.0);
  const auraMat = new THREE.MeshBasicMaterial({
    map: auraTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.85,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.set(0, 0.15, -2.4);
  scene.add(auraMesh);

  // Golden-Apple Style Expanding 3D Luminous Halo Ring Behind Spur Crest
  const haloRingGeo = new THREE.TorusGeometry(1.95, 0.026, 12, isSoftwareGl ? 40 : 64);
  const haloRingMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloRingMesh = new THREE.Mesh(haloRingGeo, haloRingMat);
  haloRingMesh.position.set(0, 0.12, -0.85);
  scene.add(haloRingMesh);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Subtle Silver Mirror Floor Pool Directly Beneath Crest (No Court Stage)
  const poolTex = createSoftRadialTexture([
    [0, 'rgba(226, 232, 240, 0.36)'],
    [0.34, 'rgba(148, 163, 184, 0.18)'],
    [0.7, 'rgba(15, 23, 42, 0.08)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
  const poolGeo = new THREE.PlaneGeometry(5.6, 5.6);
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const poolMesh = new THREE.Mesh(poolGeo, poolMat);
  poolMesh.rotation.x = -Math.PI / 2;
  poolMesh.position.set(0, -1.96, 0.15);
  scene.add(poolMesh);

  // Freestanding 3D Fiesta 3-Stripe U-Spur Monument Centered & Scaled Comfortably Inside Middle Frame
  const crestShowcaseGroup = new THREE.Group();
  crestShowcaseGroup.position.y = 0.28;

  const crestEmblem = create3DTexasSpursMonument(disposables, maxAniso);
  crestEmblem.scale.setScalar(0.84);
  crestEmblem.position.set(0.0, 0.06, 0.0);
  crestShowcaseGroup.add(crestEmblem);

  // 5 Championship Platinum-Silver Diamonds Arcing Beneath the Spur Crest
  const diamondGeo = new THREE.OctahedronGeometry(0.062, 0);
  const diamondSilverMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.96,
    roughness: 0.08,
    envMapIntensity: 2.0,
    emissive: 0x64748b,
    emissiveIntensity: 0.25,
  });
  const diamondCoords: Array<[number, number]> = [
    [-0.78, -1.62],
    [-0.39, -1.73],
    [0, -1.78],
    [0.39, -1.73],
    [0.78, -1.62],
  ];
  diamondCoords.forEach(([dx, dy]) => {
    const d = new THREE.Mesh(diamondGeo, diamondSilverMat);
    d.position.set(dx, dy, 0.12);
    crestShowcaseGroup.add(d);
  });

  scene.add(crestShowcaseGroup);

  // Subtle Inverted Ghost Floor Reflection Underneath Crest
  const reflectionGroup = crestShowcaseGroup.clone();
  reflectionGroup.scale.y = -0.36;
  reflectionGroup.position.y = -2.45;
  reflectionGroup.traverse((child: THREE.Object3D) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      const clonedMat = (mesh.material as THREE.Material).clone();
      clonedMat.transparent = true;
      clonedMat.opacity = 0.11;
      mesh.material = clonedMat;
      disposables.push(clonedMat);
    }
  });
  scene.add(reflectionGroup);

  // Endless Piling 3D Animated Basketballs (Remain & Pile on Top of Each Other Until User Touches)
  let currentAspect = aspect;
  const pilingEngine = createEndlessPilingBasketballs({
    scene,
    disposables,
    isSoftwareGl,
    maxAniso,
    floorY: -1.96,
    getHalfWidth: () => Math.max(2.15, Math.min(4.6, currentAspect * 3.15)),
    minZ: -1.35,
    maxZ: 1.95,
    spawnYMin: 4.8,
    spawnYMax: 7.4,
    minRadius: 0.26,
    maxRadius: 0.36,
    initialCount: 8,
    spawnIntervalSec: 0.42,
    gravity: 16.5,
    onBounceThump,
  });

  disposables.push(
    auraTex,
    auraGeo,
    auraMat,
    haloRingGeo,
    haloRingMat,
    poolTex,
    poolGeo,
    poolMat,
    diamondGeo,
    diamondSilverMat
  );

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let isCancelled = false;
  let frameId = 0;
  let lastTs = performance.now();
  let lastDrawTs = 0;
  let elapsed = 0;

  const tick = (now: number) => {
    if (isCancelled) return;
    frameId = requestAnimationFrame(tick);
    if (isSoftwareGl && now - lastDrawTs < 48) return;
    lastDrawTs = now;

    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    elapsed += dt;

    const rotY = Math.sin(elapsed * 0.65) * 0.28;
    const floatY = Math.sin(elapsed * 1.4) * 0.07;

    crestShowcaseGroup.rotation.y = rotY;
    crestShowcaseGroup.position.y = 0.28 + floatY;
    reflectionGroup.rotation.y = rotY;
    reflectionGroup.position.y = -2.45 - floatY * 0.36;
    poolMesh.scale.setScalar(1 - floatY * 0.35);

    // Golden-Apple Style Expanding Halo Shockwave Around the 3D U-Spur
    const ringPhase = (elapsed % 3.2) / 3.2;
    haloRingMesh.scale.setScalar(0.68 + ringPhase * 0.85);
    haloRingMat.opacity = Math.sin(ringPhase * Math.PI) * 0.72;

    pilingEngine.update(dt, elapsed);

    // Synchronized 3.8s Studio Specular Light Sweep Across the 3D Crest Relief
    const sweepPhase = (elapsed % 3.8) / 3.8;
    if (sweepPhase < 0.55) {
      const p = sweepPhase / 0.55;
      sweepSpot.position.set(-4.5 + p * 9.0, -3.2 + p * 6.8, 6.2);
      sweepSpot.intensity = Math.sin(p * Math.PI) * 185;
    } else {
      sweepSpot.intensity = 0;
    }

    renderer.render(scene, camera);
  };

  frameId = requestAnimationFrame(tick);

  const onResize = () => {
    if (!container) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const nextAspect = w / h;
    currentAspect = nextAspect;
    const nextPortraitScale = nextAspect < 0.72 ? 0.72 / Math.max(0.42, nextAspect) : 1;
    camera.aspect = nextAspect;
    camera.position.set(0, 1.15 * (0.88 + 0.12 * nextPortraitScale), 9.5 * nextPortraitScale);
    camera.lookAt(0, -0.05, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(frameId);
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  return {
    cleanup: () => {
      isCancelled = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      pilingEngine.cleanup();
      disposables.forEach(d => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

// =========================================================================
// STAGE 1B: SPURS SILVER/BLACK/WHITE MONUMENT + 5 LARRY O'BRIEN TROPHIES
// + CRISP SPURS SILVER, BLACK & FIESTA BASKETBALL SWARM
// =========================================================================
export function mountTrophyRevealScene(
  container: HTMLDivElement,
  onBounceThump: () => void
): { cleanup: () => void } {
  const isSoftwareGl = detectSoftwareGl();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();

  const aspect = width / height;
  const portraitScale = aspect < 0.78 ? 0.78 / Math.max(0.43, aspect) : 1;
  const cameraZ = 23.6 * portraitScale;
  const camera = new THREE.PerspectiveCamera(44, aspect, 0.1, 200);
  camera.position.set(0, 5.6, cameraZ);
  camera.lookAt(0, 2.35, 0);

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

  while (container.firstChild) container.removeChild(container.firstChild);
  container.appendChild(renderer.domElement);

  const disposables: Array<{ dispose: () => void }> = [];
  scene.environment = createStudioEnvMap(renderer, disposables, isSoftwareGl);

  // Spurs Arena Studio Spotlights + Top-Left Studio Rim + Fiesta Rim Accents
  const topLeftRimDir = new THREE.DirectionalLight(0xf8fafc, 1.65);
  topLeftRimDir.position.set(-12, 16, 10);
  scene.add(topLeftRimDir);

  const topLeftKey = new THREE.SpotLight(0xffffff, 155, 85, Math.PI / 4, 0.55, 1.12);
  topLeftKey.position.set(-12, 28, 20);
  scene.add(topLeftKey);

  const goldTrophySpot = new THREE.SpotLight(0xffe066, 125, 75, Math.PI / 4.2, 0.52, 1.12);
  goldTrophySpot.position.set(4, 24, 15);
  scene.add(goldTrophySpot);

  const sweepLight = new THREE.SpotLight(0xffffff, 155, 48, Math.PI / 6, 0.7, 1.15);
  sweepLight.position.set(-8, -2, 14);
  scene.add(sweepLight);

  const fiestaTealAccent = new THREE.PointLight(0x00b2a9, 24, 52, 1.4);
  fiestaTealAccent.position.set(-14, 6, -5);
  const fiestaPinkAccent = new THREE.PointLight(0xef426f, 22, 52, 1.35);
  fiestaPinkAccent.position.set(14, 6, -4);
  scene.add(fiestaTealAccent, fiestaPinkAccent);

  // Subtle Silver-White Floor Pool beneath the 5 Trophies
  const reflectionTex = createSoftRadialTexture([
    [0, 'rgba(226, 232, 240, 0.34)'],
    [0.38, 'rgba(148, 163, 184, 0.16)'],
    [0.72, 'rgba(15, 23, 42, 0.1)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
  const dynastyFloorDiscGeo = new THREE.PlaneGeometry(15.5, 10.5);
  const dynastyFloorDiscMat = new THREE.MeshBasicMaterial({
    map: reflectionTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const dynastyFloorDisc = new THREE.Mesh(dynastyFloorDiscGeo, dynastyFloorDiscMat);
  dynastyFloorDisc.rotation.x = -Math.PI / 2;
  dynastyFloorDisc.position.set(0, -2.18, 5.2);
  scene.add(dynastyFloorDisc);

  disposables.push(reflectionTex, dynastyFloorDiscGeo, dynastyFloorDiscMat);

  // 1. Extruded Brushed Metallic Silver-White Texas + Chrome U-Spur Monument
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texasMonument = create3DTexasSpursMonument(disposables, maxAniso);
  texasMonument.position.set(0, 4.45, 1.2);
  texasMonument.scale.setScalar(1.06);
  scene.add(texasMonument);

  // 2. 5 Photoreal 24k Mirror-Gold Larry O'Brien Trophies (1999, 2003, 2005, 2007, 2014 - Static Display)
  const sharedTrophyAssets = createSharedTrophyAssets(maxAniso, disposables, isSoftwareGl);

  const dynastyGroup = new THREE.Group();
  dynastyGroup.position.set(0, -2.16, 5.2);

  const trophySpecs = [
    { x: -3.9, z: -1.6, scale: 0.72, hero: false, year: '1999' },
    { x: -2.05, z: -0.7, scale: 0.86, hero: false, year: '2003' },
    { x: 0.0, z: 0.5, scale: 1.14, hero: true, year: '2005' },
    { x: 2.05, z: -0.7, scale: 0.86, hero: false, year: '2007' },
    { x: 3.9, z: -1.6, scale: 0.72, hero: false, year: '2014' },
  ];

  trophySpecs.forEach(spec => {
    const tObj = createLarryOBrienTrophy(
      spec.scale,
      spec.hero,
      spec.year,
      maxAniso,
      sharedTrophyAssets,
      disposables
    );
    tObj.group.position.set(spec.x, 0, spec.z);
    dynastyGroup.add(tObj.group);
  });

  scene.add(dynastyGroup);

  // Grounded Inverted Floor Reflection directly beneath the 5 Trophies
  const dynastyRefl = dynastyGroup.clone();
  dynastyRefl.scale.y = -0.52;
  dynastyRefl.position.set(0, -2.2, 5.2);
  dynastyRefl.traverse((child: THREE.Object3D) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      const m = (mesh.material as THREE.Material).clone();
      m.transparent = true;
      m.opacity = 0.14;
      mesh.material = m;
      disposables.push(m);
    }
  });
  scene.add(dynastyRefl);

  // 3. Crisp 3D Spurs Silver, Black & Fiesta Basketball Swarm
  let currentAspect = aspect;
  const pilingEngine = createEndlessPilingBasketballs({
    scene,
    disposables,
    isSoftwareGl,
    maxAniso,
    floorY: -3.8,
    getHalfWidth: () => Math.max(7.2, Math.min(13.5, currentAspect * 9.5)),
    minZ: -5.5,
    maxZ: 6.5,
    spawnYMin: 12.5,
    spawnYMax: 18.0,
    minRadius: 0.56,
    maxRadius: 0.86,
    initialCount: 14,
    spawnIntervalSec: 0.36,
    gravity: 24,
    onBounceThump,
  });

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let isCancelled = false;
  let frameId = 0;
  let lastTs = performance.now();
  let lastDrawTs = 0;
  let elapsed = 0;

  const tick = (now: number) => {
    if (isCancelled) return;
    frameId = requestAnimationFrame(tick);
    if (isSoftwareGl && now - lastDrawTs < 48) return;
    lastDrawTs = now;

    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    elapsed += dt;

    texasMonument.rotation.y = Math.sin(elapsed * 0.7) * 0.22;

    // Synchronized 3.8s Studio Specular Light Sweep Across the 5 Static Trophies + Monument
    const sweepPhase = (elapsed % 3.8) / 3.8;
    if (sweepPhase < 0.55) {
      const p = sweepPhase / 0.55;
      sweepLight.position.set(-10 + p * 20, -3 + p * 14, 15);
      sweepLight.intensity = Math.sin(p * Math.PI) * 185;
    } else {
      sweepLight.intensity = 0;
    }

    camera.position.x = Math.sin(elapsed * 0.25) * 2.0;
    camera.lookAt(0, 2.35, 0);

    pilingEngine.update(dt, elapsed);

    renderer.render(scene, camera);
  };

  frameId = requestAnimationFrame(tick);

  const onResize = () => {
    if (!container) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const nextAspect = w / h;
    currentAspect = nextAspect;
    const nextPortraitScale = nextAspect < 0.78 ? 0.78 / Math.max(0.43, nextAspect) : 1;
    camera.aspect = nextAspect;
    camera.position.z = 23.6 * nextPortraitScale;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(frameId);
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  return {
    cleanup: () => {
      isCancelled = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      pilingEngine.cleanup();
      disposables.forEach(d => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

// =========================================================================
// STAGE 3: REAL-TIME 3D WEBGL BASKETBALL HOOP & SHOT ARC IN TASK HUD
// =========================================================================
export function mountStrikeHoopScene(container: HTMLDivElement): {
  triggerShot: (type: 'swish' | 'brick') => void;
  cleanup: () => void;
} {
  const isSoftwareGl = detectSoftwareGl();
  const width = container.clientWidth || 180;
  const height = container.clientHeight || 112;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
  camera.position.set(0, 0.35, 6.4);
  camera.lookAt(0, 0.1, 0);

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));

  while (container.firstChild) container.removeChild(container.firstChild);
  container.appendChild(renderer.domElement);

  const disposables: Array<{ dispose: () => void }> = [];
  scene.environment = createStudioEnvMap(renderer, disposables, isSoftwareGl);

  const topLeftRim = new THREE.SpotLight(0xffffff, 78, 30, Math.PI / 3, 0.45, 1.2);
  topLeftRim.position.set(-4.5, 6.5, 5.5);
  scene.add(topLeftRim);

  const silverRim = new THREE.PointLight(0xc4ced4, 30, 25, 1.4);
  silverRim.position.set(3.5, 3.8, 3.5);
  scene.add(silverRim);

  const hoopGroup = new THREE.Group();
  hoopGroup.position.set(0, 0.18, 0);
  scene.add(hoopGroup);

  // 1. Beveled Tempered Glass Backboard with Etched Frost Bank Center Frame
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const glassTex = createEtchedBackboardTexture(maxAniso);
  disposables.push(glassTex);

  const boardGeo = new THREE.BoxGeometry(3.85, 2.35, 0.12);
  const glassMat = new THREE.MeshStandardMaterial({
    map: glassTex,
    color: 0xe2e8f0,
    metalness: 0.18,
    roughness: 0.08,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const glassBoard = new THREE.Mesh(boardGeo, glassMat);
  glassBoard.position.set(0, 0.65, -0.55);
  glassBoard.renderOrder = 2;
  hoopGroup.add(glassBoard);

  // 2. Brushed Chrome Steel Outer Frame
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.15,
  });
  const topBarGeo = new THREE.BoxGeometry(3.96, 0.08, 0.16);
  const sideBarGeo = new THREE.BoxGeometry(0.08, 2.35, 0.16);
  const topRail = new THREE.Mesh(topBarGeo, frameMat);
  topRail.position.set(0, 0.65 + 1.18, -0.55);
  const botRail = new THREE.Mesh(topBarGeo, frameMat);
  botRail.position.set(0, 0.65 - 1.18, -0.55);
  const leftRail = new THREE.Mesh(sideBarGeo, frameMat);
  leftRail.position.set(-1.94, 0.65, -0.55);
  const rightRail = new THREE.Mesh(sideBarGeo, frameMat);
  rightRail.position.set(1.94, 0.65, -0.55);
  hoopGroup.add(topRail, botRail, leftRail, rightRail);

  // 3. Crisp Spurs Chrome-White Shooter's Square
  const targetSilverMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xc4ced4,
    emissiveIntensity: 0.55,
    metalness: 0.9,
    roughness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sqHorizGeo = new THREE.BoxGeometry(1.18, 0.065, 0.04);
  const sqVertGeo = new THREE.BoxGeometry(0.065, 0.88, 0.04);
  const sqTop = new THREE.Mesh(sqHorizGeo, targetSilverMat);
  sqTop.position.set(0, 0.88, -0.47);
  const sqBot = new THREE.Mesh(sqHorizGeo, targetSilverMat);
  sqBot.position.set(0, 0.06, -0.47);
  const sqLeft = new THREE.Mesh(sqVertGeo, targetSilverMat);
  sqLeft.position.set(-0.56, 0.47, -0.47);
  const sqRight = new THREE.Mesh(sqVertGeo, targetSilverMat);
  sqRight.position.set(0.56, 0.47, -0.47);
  hoopGroup.add(sqTop, sqBot, sqLeft, sqRight);

  // 4. Extruded Pro-Court Rim
  const rimPivot = new THREE.Group();
  rimPivot.position.set(0, -0.15, -0.46);
  hoopGroup.add(rimPivot);

  const bracketGeo = new THREE.BoxGeometry(0.52, 0.24, 0.18);
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0xc4ced4,
    metalness: 0.92,
    roughness: 0.2,
  });
  const bracket = new THREE.Mesh(bracketGeo, bracketMat);
  bracket.position.set(0, 0, 0.08);
  rimPivot.add(bracket);

  const rimGeo = new THREE.TorusGeometry(0.76, 0.068, 16, 36);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x9a3412,
    emissiveIntensity: 0.28,
    metalness: 0.88,
    roughness: 0.16,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.set(0, 0, 0.94);
  rimPivot.add(rimMesh);

  // 5. Reactive Physics Net
  const NET_RINGS = 5;
  const NET_RADIAL = 12;
  const netLines: number[] = [];
  const netRest: number[] = [];

  const getNetNode = (ringIdx: number, segIdx: number) => {
    const t = ringIdx / (NET_RINGS - 1);
    const radius = 0.72 * (1 - t * 0.42) + Math.sin(t * Math.PI) * 0.03;
    const angle = (segIdx / NET_RADIAL) * Math.PI * 2 + ringIdx * (Math.PI / NET_RADIAL);
    const y = -t * 0.92;
    return [Math.cos(angle) * radius, y, 0.94 + Math.sin(angle) * radius];
  };

  for (let r = 0; r < NET_RINGS - 1; r++) {
    for (let s = 0; s < NET_RADIAL; s++) {
      const p0 = getNetNode(r, s);
      const pLeft = getNetNode(r + 1, s);
      const pRight = getNetNode(r + 1, (s + 1) % NET_RADIAL);
      const pRingNext = getNetNode(r, (s + 1) % NET_RADIAL);

      netLines.push(...p0, ...pLeft);
      netLines.push(...p0, ...pRight);
      if (r > 0) netLines.push(...p0, ...pRingNext);
    }
  }
  netRest.push(...netLines);

  const netPosArr = new Float32Array(netLines);
  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute('position', new THREE.BufferAttribute(netPosArr, 3));
  const netMat = new THREE.LineBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.88,
  });
  const netMesh = new THREE.LineSegments(netGeo, netMat);
  rimPivot.add(netMesh);

  // 6. Sculpted 3D Spurs Silver & Black Basketball
  const ballTex = build3DBasketballTextures('SILVER_SPURS', maxAniso);
  const ballGeo = new THREE.SphereGeometry(0.45, 24, 18);
  const ballMat = new THREE.MeshStandardMaterial({
    map: ballTex.map,
    bumpMap: ballTex.bumpMap,
    bumpScale: 0.08,
    roughnessMap: ballTex.roughnessMap,
    metalness: 0.88,
    roughness: 0.18,
  });
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  const IDLE_POS = new THREE.Vector3(-1.85, -0.78, 1.35);
  ballMesh.position.copy(IDLE_POS);
  scene.add(ballMesh);

  // 7. 3D Burst Sparks + Spurs Fiesta/Silver Smoke Sprite Flash
  const BURST_COUNT = 44;
  const burstPositions = new Float32Array(BURST_COUNT * 3);
  const burstVelocities: Array<{ vx: number; vy: number; vz: number }> = Array.from(
    { length: BURST_COUNT },
    () => ({ vx: 0, vy: 0, vz: 0 })
  );
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
  const emberTex = createSoftRadialTexture([
    [0, 'rgba(255, 255, 255, 1)'],
    [0.3, 'rgba(196, 206, 212, 0.9)'],
    [0.7, 'rgba(0, 178, 169, 0.3)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
  const burstMat = new THREE.PointsMaterial({
    size: 0.28,
    color: 0x00b2a9,
    map: emberTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  });
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  scene.add(burstPoints);

  const swishSmokeMat = new THREE.SpriteMaterial({
    map: emberTex,
    color: 0xc4ced4,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  });
  const swishSmokeSprite = new THREE.Sprite(swishSmokeMat);
  swishSmokeSprite.position.set(0, -0.1, 0.48);
  scene.add(swishSmokeSprite);

  disposables.push(
    boardGeo,
    glassMat,
    frameMat,
    topBarGeo,
    sideBarGeo,
    targetSilverMat,
    sqHorizGeo,
    sqVertGeo,
    bracketGeo,
    bracketMat,
    rimGeo,
    rimMat,
    netGeo,
    netMat,
    ballTex.map,
    ballTex.bumpMap,
    ballTex.roughnessMap,
    ballGeo,
    ballMat,
    burstGeo,
    emberTex,
    burstMat,
    swishSmokeMat
  );

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let shotMode: 'idle' | 'swish' | 'brick' = 'idle';
  let shotTime = 0;
  let burstActive = false;
  let burstOpacity = 0;
  let smokeOpacity = 0;
  let netWave = 0;
  let rimRecoil = 0;

  const spawnBurst = (
    type: 'swish' | 'brick',
    originX: number,
    originY: number,
    originZ: number
  ) => {
    burstActive = true;
    burstOpacity = 1.0;
    smokeOpacity = type === 'swish' ? 0.55 : 0.22;
    swishSmokeSprite.position.set(originX, originY, originZ);
    swishSmokeSprite.scale.setScalar(1.2);
    swishSmokeMat.color.setHex(type === 'swish' ? 0xc4ced4 : 0xef426f);
    burstMat.color.setHex(type === 'swish' ? 0x00b2a9 : 0xef426f);
    const pos = burstGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < BURST_COUNT; i++) {
      pos.setXYZ(i, originX, originY, originZ);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 1.8 + Math.random() * 4.2;
      burstVelocities[i].vx = Math.cos(theta) * Math.sin(phi) * spd;
      burstVelocities[i].vy = Math.abs(Math.cos(phi)) * spd + (type === 'swish' ? 1.2 : 0.6);
      burstVelocities[i].vz = Math.sin(theta) * Math.sin(phi) * spd;
    }
    pos.needsUpdate = true;
  };

  const triggerShot = (type: 'swish' | 'brick') => {
    shotMode = type;
    shotTime = 0;
    burstActive = false;
    burstOpacity = 0;
    smokeOpacity = 0;
  };

  let isCancelled = false;
  let frameId = 0;
  let lastTs = performance.now();
  let lastDrawTs = 0;
  let elapsed = 0;

  const tick = (now: number) => {
    if (isCancelled) return;
    frameId = requestAnimationFrame(tick);
    if (isSoftwareGl && now - lastDrawTs < 48) return;
    lastDrawTs = now;
    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    elapsed += dt;

    if (shotMode === 'idle') {
      _vec3A.set(IDLE_POS.x, IDLE_POS.y + Math.sin(elapsed * 2.4) * 0.08, IDLE_POS.z);
      ballMesh.position.lerp(_vec3A, 1 - Math.exp(-8 * dt));
      ballMesh.scale.setScalar(1);
      ballMesh.rotation.y += dt * 1.4;
      ballMesh.rotation.x += dt * 0.5;
    } else if (shotMode === 'swish') {
      shotTime += dt;
      const dur = 0.85;
      const p = Math.min(1, shotTime / dur);

      if (p < 0.62) {
        const a = p / 0.62;
        _vec3A.set(-1.85, -0.78, 2.25);
        _vec3B.set(0, 0.25, 0.48);
        ballMesh.position.lerpVectors(_vec3A, _vec3B, a);
        ballMesh.position.y += Math.sin(a * Math.PI) * 1.65;
        ballMesh.rotation.x -= dt * 11;
        ballMesh.rotation.z += dt * 3;
      } else {
        const d = (p - 0.62) / 0.38;
        ballMesh.position.set(0, 0.25 - d * 1.65, 0.48);
        ballMesh.rotation.y += dt * 8;
        if (!burstActive) {
          netWave = 1.0;
          spawnBurst('swish', 0, -0.15, 0.48);
        }
      }

      if (p >= 1) shotMode = 'idle';
    } else if (shotMode === 'brick') {
      shotTime += dt;
      const dur = 0.82;
      const p = Math.min(1, shotTime / dur);

      if (p < 0.52) {
        const a = p / 0.52;
        _vec3A.set(-1.85, -0.78, 2.25);
        _vec3B.set(0.62, 0.14, 1.02);
        ballMesh.position.lerpVectors(_vec3A, _vec3B, a);
        ballMesh.position.y += Math.sin(a * Math.PI) * 1.2;
        ballMesh.rotation.x -= dt * 10;
      } else {
        const b = (p - 0.52) / 0.48;
        if (!burstActive) {
          rimRecoil = 1.0;
          netWave = 0.35;
          spawnBurst('brick', 0.62, 0.12, 1.02);
        }
        ballMesh.position.set(
          0.62 + b * 2.35,
          0.14 + Math.sin(b * Math.PI) * 0.85 - b * 1.65,
          1.02 + b * 1.6
        );
        ballMesh.rotation.z -= dt * 18;
        ballMesh.rotation.y += dt * 12;
      }

      if (p >= 1) shotMode = 'idle';
    }

    if (netWave > 0.002) {
      netWave *= Math.exp(-3.6 * dt);
      const pos = netGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const rx = netRest[i * 3];
        const ry = netRest[i * 3 + 1];
        const rz = netRest[i * 3 + 2];
        const depthNorm = Math.min(1, Math.abs(ry) / 0.92);
        const ripple = Math.sin(elapsed * 22 + depthNorm * 4) * netWave * depthNorm * 0.22;
        const flare = 1 + netWave * Math.sin(depthNorm * Math.PI) * 0.38;
        pos.setXYZ(
          i,
          rx * flare + ripple * 0.4,
          ry - netWave * depthNorm * 0.22,
          0.94 + (rz - 0.94) * flare + ripple * 0.4
        );
      }
      pos.needsUpdate = true;
    }

    if (rimRecoil > 0.002) {
      rimRecoil *= Math.exp(-7 * dt);
      rimPivot.rotation.x = Math.sin(elapsed * 42) * rimRecoil * 0.16;
      rimPivot.rotation.z = Math.cos(elapsed * 34) * rimRecoil * 0.08;
    } else {
      rimPivot.rotation.x = 0;
      rimPivot.rotation.z = 0;
    }

    if (burstOpacity > 0.01) {
      burstOpacity = Math.max(0, burstOpacity - dt * 1.35);
      burstMat.opacity = burstOpacity;
      const pos = burstGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < BURST_COUNT; i++) {
        burstVelocities[i].vy -= 6.5 * dt;
        pos.setXYZ(
          i,
          pos.getX(i) + burstVelocities[i].vx * dt,
          pos.getY(i) + burstVelocities[i].vy * dt,
          pos.getZ(i) + burstVelocities[i].vz * dt
        );
      }
      pos.needsUpdate = true;
    }

    if (smokeOpacity > 0.01) {
      smokeOpacity = Math.max(0, smokeOpacity - dt * 0.9);
      swishSmokeMat.opacity = smokeOpacity;
      swishSmokeSprite.position.y += dt * 0.9;
      swishSmokeSprite.scale.addScalar(dt * 2.1);
    }

    renderer.render(scene, camera);
  };

  frameId = requestAnimationFrame(tick);

  const onResize = () => {
    if (!container) return;
    const w = container.clientWidth || 180;
    const h = container.clientHeight || 112;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);
  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
  if (resizeObserver) {
    resizeObserver.observe(container);
  }

  const onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(frameId);
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  return {
    triggerShot,
    cleanup: () => {
      isCancelled = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
      if (resizeObserver) resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposables.forEach(d => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
