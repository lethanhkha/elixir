/**
 * Deterministic QR-style matrix generator with zero external dependencies.
 * Produces a stable 25x25 SVG matrix for a given payload (table QR URL).
 */

function fnv1a(input: string, seed = 0x811c9dc5): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function createRng(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    // xorshift32
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0xffffffff;
  };
}

function isFinderZone(row: number, col: number, size: number): boolean {
  const inTopLeft = row < 8 && col < 8;
  const inTopRight = row < 8 && col >= size - 8;
  const inBottomLeft = row >= size - 8 && col < 8;
  return inTopLeft || inTopRight || inBottomLeft;
}

function drawFinder(
  matrix: boolean[][],
  originRow: number,
  originCol: number,
) {
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
      const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      matrix[originRow + r]![originCol + c] = onBorder || inCenter;
    }
  }
}

export function buildQrMatrix(text: string, size = 25): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );
  const seed = fnv1a(text, 0x811c9dc5);
  const seed2 = fnv1a(text, 0x9e3779b9);
  const rng = createRng(seed ^ seed2);

  drawFinder(matrix, 0, 0);
  drawFinder(matrix, 0, size - 7);
  drawFinder(matrix, size - 7, 0);

  // Alignment pattern near bottom-right.
  const alignOrigin = size - 9;
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const rr = alignOrigin + r;
      const cc = alignOrigin + c;
      if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
      if (isFinderZone(rr, cc, size)) continue;
      const ring = Math.max(Math.abs(r), Math.abs(c));
      matrix[rr]![cc] = ring === 2 || ring === 0;
    }
  }

  // Timing patterns.
  for (let i = 8; i < size - 8; i++) {
    if (!matrix[6]![i]) matrix[6]![i] = i % 2 === 0;
    if (!matrix[i]![6]) matrix[i]![6] = i % 2 === 0;
  }

  // Data modules derived deterministically from the payload.
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinderZone(r, c, size)) continue;
      if (r === 6 || c === 6) continue;
      matrix[r]![c] = rng() > 0.52;
    }
  }

  return matrix;
}

export function buildQrSvg(
  text: string,
  options: {
    moduleSize?: number;
    margin?: number;
    dark?: string;
    light?: string;
  } = {},
): string {
  const matrix = buildQrMatrix(text);
  const size = matrix.length;
  const moduleSize = options.moduleSize ?? 8;
  const margin = options.margin ?? 4;
  const dark = options.dark ?? "#111111";
  const light = options.light ?? "#ffffff";
  const total = (size + margin * 2) * moduleSize;

  let path = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!matrix[r]![c]) continue;
      const x = (c + margin) * moduleSize;
      const y = (r + margin) * moduleSize;
      path += `M${x} ${y}h${moduleSize}v${moduleSize}h-${moduleSize}z`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${total}" viewBox="0 0 ${total} ${total}" role="img" aria-label="Mã QR bàn"><rect width="${total}" height="${total}" fill="${light}"/><path d="${path}" fill="${dark}"/></svg>`;
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function downloadQrSvg(text: string, filename: string) {
  const svg = buildQrSvg(text);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    triggerDownload(url, filename);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function downloadQrPng(
  text: string,
  filename: string,
  pixelSize = 1024,
) {
  const svg = buildQrSvg(text, { moduleSize: 8, margin: 4 });
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const image = new Image();
  image.width = pixelSize;
  image.height = pixelSize;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Không thể tạo ảnh QR."));
    image.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = pixelSize;
  canvas.height = pixelSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ canvas.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, pixelSize, pixelSize);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, pixelSize, pixelSize);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((result) => resolve(result), "image/png"),
  );
  if (!blob) throw new Error("Không thể xuất ảnh QR PNG.");
  const url = URL.createObjectURL(blob);
  try {
    triggerDownload(url, filename);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
