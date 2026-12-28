import * as THREE from "three";

export interface CondensationMaps {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates seamless procedural normal + roughness maps mimicking
 * cold condensation mist and convex water droplets on a chilled glass cup.
 */
export function createCondensationMaps(): CondensationMaps {
  const size = 256;

  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  nCtx.fillStyle = "rgb(128, 128, 255)";
  nCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "rgb(64, 64, 64)"; // slightly frosted mist
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 75; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 12 + Math.random() * 28;
    const g = rCtx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, "rgba(110, 110, 110, 0.28)");
    g.addColorStop(1, "rgba(64, 64, 64, 0)");
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.4 + Math.pow(Math.random(), 2.2) * 5.0;

    const ng = nCtx.createRadialGradient(
      x - r * 0.22,
      y - r * 0.22,
      r * 0.1,
      x,
      y,
      r,
    );
    ng.addColorStop(0, "rgb(128, 128, 255)");
    ng.addColorStop(0.55, "rgb(188, 188, 236)");
    ng.addColorStop(0.85, "rgb(72, 96, 200)");
    ng.addColorStop(1, "rgb(128, 128, 255)");
    nCtx.fillStyle = ng;
    nCtx.beginPath();
    nCtx.arc(x, y, r, 0, Math.PI * 2);
    nCtx.fill();

    const rg = rCtx.createRadialGradient(x, y, 0, x, y, r * 1.15);
    rg.addColorStop(0, "rgb(12, 12, 12)");
    rg.addColorStop(0.75, "rgb(18, 18, 18)");
    rg.addColorStop(1, "rgba(64, 64, 64, 0)");
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(x, y, r * 1.15, 0, Math.PI * 2);
    rCtx.fill();
  }

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2, 1.5);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 1.5);

  return {
    normalMap,
    roughnessMap,
    dispose: () => {
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates a marbled 2-layer liquid texture with organic swirling ribbons
 * and a creamy micro-foam top collar matching real craft beverages.
 */
export function createLiquidSwirlTexture(
  baseHex: string,
  secondaryHex: string,
  foamHex: string,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // Base vertical Beer-Lambert depth gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, foamHex);
  grad.addColorStop(0.08, baseHex);
  grad.addColorStop(0.55, baseHex);
  grad.addColorStop(1, secondaryHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Seamless marbled ribbons cascading vertically
  ctx.save();
  ctx.globalAlpha = 0.42;
  for (let i = 0; i < 14; i++) {
    const startX = (i / 14) * w;
    const width = 18 + (i % 4) * 14;
    const waveGrad = ctx.createLinearGradient(startX, h * 0.1, startX, h);
    waveGrad.addColorStop(0, foamHex);
    waveGrad.addColorStop(0.45, secondaryHex);
    waveGrad.addColorStop(1, secondaryHex);
    ctx.strokeStyle = waveGrad;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(startX, h * 0.12);
    for (let y = h * 0.15; y <= h; y += 36) {
      const x =
        startX +
        Math.sin((y / h) * Math.PI * 3 + i * 0.9) * (24 + (i % 3) * 10);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Subtle cream micro-foam wisps near top rim
  ctx.save();
  for (let i = 0; i < 40; i++) {
    const x = (i / 40) * w + Math.sin(i * 2.1) * 8;
    const y = h * 0.04 + Math.cos(i * 1.7) * 10;
    const r = 6 + (i % 5) * 4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255, 250, 240, 0.55)");
    g.addColorStop(1, "rgba(255, 250, 240, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Generates a realistic translucent citrus/orange wheel texture.
 */
export function createCitrusWheelTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;

  // Outer bright orange rind
  ctx.fillStyle = "#e87e22";
  ctx.beginPath();
  ctx.arc(c, c, c - 2, 0, Math.PI * 2);
  ctx.fill();

  // Crisp white pith
  ctx.fillStyle = "#fff6e5";
  ctx.beginPath();
  ctx.arc(c, c, c - 14, 0, Math.PI * 2);
  ctx.fill();

  // 10 translucent citrus pulp segments
  const segments = 10;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2 + 0.06;
    const a1 = ((i + 1) / segments) * Math.PI * 2 - 0.06;
    const segGrad = ctx.createRadialGradient(c, c, 12, c, c, c - 22);
    segGrad.addColorStop(0, "#ffd479");
    segGrad.addColorStop(0.55, "#f59d31");
    segGrad.addColorStop(1, "#e26a19");
    ctx.fillStyle = segGrad;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos((a0 + a1) / 2) * 10, c + Math.sin((a0 + a1) / 2) * 10);
    ctx.arc(c, c, c - 22, a0, a1);
    ctx.closePath();
    ctx.fill();
  }

  // Soft center pith dot
  ctx.fillStyle = "#fff4df";
  ctx.beginPath();
  ctx.arc(c, c, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a realistic botanical mint leaf texture with central midrib and veins.
 */
export function createMintLeafTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, "#5d8e4b");
  g.addColorStop(0.5, "#3f6f34");
  g.addColorStop(1, "#2d5225");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Midrib & delicate lateral veins
  ctx.strokeStyle = "rgba(182, 224, 152, 0.52)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.05);
  ctx.lineTo(size * 0.5, size * 0.95);
  ctx.stroke();

  ctx.lineWidth = 2;
  for (let i = 1; i <= 6; i++) {
    const y = size * (0.14 + i * 0.12);
    ctx.beginPath();
    ctx.moveTo(size * 0.5, y);
    ctx.quadraticCurveTo(size * 0.28, y - 16, size * 0.08, y - 6);
    ctx.moveTo(size * 0.5, y);
    ctx.quadraticCurveTo(size * 0.72, y - 16, size * 0.92, y - 6);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a transparent silkscreen brand decal texture wrapped across
 * the front face of the chilled glass cup ("e · ELIXIR · FLAVOR LAB").
 */
export function createElixirSilkscreenTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.42;
  ctx.strokeStyle = "rgba(35, 39, 32, 0.84)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(35, 39, 32, 0.9)";
  ctx.font = '800 50px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("e", cx, cy + 2);

  ctx.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = "rgba(35, 39, 32, 0.84)";
  ctx.fillText("ELIXIR", cx - 5, cy + 68);
  ctx.fillStyle = "rgba(241, 109, 85, 0.96)";
  ctx.beginPath();
  ctx.arc(cx + 55, cy + 72, 5.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '600 13px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = "rgba(35, 39, 32, 0.64)";
  ctx.fillText("FLAVOR LAB · CRAFTED DAILY", cx, cy + 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a soft elliptical radial shadow texture placed under the cup on the Hero stage.
 */
export function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, "rgba(35, 39, 32, 0.36)");
  grad.addColorStop(0.5, "rgba(35, 39, 32, 0.14)");
  grad.addColorStop(1, "rgba(35, 39, 32, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}
