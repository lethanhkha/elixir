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

  // Neutral tangent-space normal + slightly frosted mist roughness
  nCtx.fillStyle = "rgb(128, 128, 255)";
  nCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "rgb(72, 72, 72)"; // ~0.28 frosted mist
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal mist variation
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 14 + Math.random() * 28;
    const g = rCtx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, "rgba(105, 105, 105, 0.25)");
    g.addColorStop(1, "rgba(72, 72, 72, 0)");
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // ~220 convex water micro-droplets
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.6 + Math.pow(Math.random(), 2.2) * 5.2;

    const ng = nCtx.createRadialGradient(
      x - r * 0.22,
      y - r * 0.22,
      r * 0.1,
      x,
      y,
      r,
    );
    ng.addColorStop(0, "rgb(128, 128, 255)");
    ng.addColorStop(0.55, "rgb(185, 185, 232)");
    ng.addColorStop(0.85, "rgb(76, 98, 200)");
    ng.addColorStop(1, "rgb(128, 128, 255)");
    nCtx.fillStyle = ng;
    nCtx.beginPath();
    nCtx.arc(x, y, r, 0, Math.PI * 2);
    nCtx.fill();

    // Smooth wet droplet (roughness ~0.06)
    const rg = rCtx.createRadialGradient(x, y, 0, x, y, r * 1.15);
    rg.addColorStop(0, "rgb(14, 14, 14)");
    rg.addColorStop(0.75, "rgb(20, 20, 20)");
    rg.addColorStop(1, "rgba(72, 72, 72, 0)");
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

  // Subtle circular brand mark
  const cx = w / 2;
  const cy = h * 0.42;
  ctx.strokeStyle = "rgba(35, 39, 32, 0.82)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(35, 39, 32, 0.88)";
  ctx.font = '800 50px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("e", cx, cy + 2);

  // Brand wordmark + coral editorial dot
  ctx.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = "rgba(35, 39, 32, 0.82)";
  ctx.fillText("ELIXIR", cx - 5, cy + 68);
  ctx.fillStyle = "rgba(241, 109, 85, 0.95)";
  ctx.beginPath();
  ctx.arc(cx + 55, cy + 72, 5.2, 0, Math.PI * 2);
  ctx.fill();

  // Micro eyebrow caption
  ctx.font = '600 13px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = "rgba(35, 39, 32, 0.62)";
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
    size * 0.05,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, "rgba(35, 39, 32, 0.34)");
  grad.addColorStop(0.5, "rgba(35, 39, 32, 0.14)");
  grad.addColorStop(1, "rgba(35, 39, 32, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}
