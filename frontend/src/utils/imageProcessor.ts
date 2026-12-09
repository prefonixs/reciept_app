export interface CroppedRow {
  id: string;
  yStart: number; // normalized 0..1
  yEnd: number;   // normalized 0..1
  itemDataUrl: string;
  qtyDataUrl: string;
}

/**
 * Loads an image file, respects EXIF orientation, and resizes to maxWidth (default 1600px).
 */
export async function loadAndCompressImage(file: File, maxWidth = 1600): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas;
}

/**
 * Rotates a canvas by 90 degrees clockwise (or counter-clockwise if clockwise=false).
 */
export function rotateCanvas(source: HTMLCanvasElement, clockwise = true): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = source.height;
  canvas.height = source.width;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((clockwise ? 90 : -90) * (Math.PI / 180));
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

/**
 * Detects horizontal row boundaries (normalized 0..1) using ink-density projection.
 * Returns an array of sorted split positions between 0 and 1 (always starting with 0 and ending with 1).
 */
export function detectHorizontalRows(canvas: HTMLCanvasElement): number[] {
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height).data;

  // Compute average darkness per pixel row
  const rowDarkness = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    let darkCount = 0;
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x += 2) {
      const idx = rowOffset + x * 4;
      const lum = 0.299 * imageData[idx] + 0.587 * imageData[idx + 1] + 0.114 * imageData[idx + 2];
      if (lum < 170) darkCount++;
    }
    rowDarkness[y] = darkCount / (width / 2);
  }

  // Find bands of ink separated by low-ink gaps
  const inkThreshold = 0.015;
  const minRowHeight = Math.max(18, Math.floor(height * 0.025));
  const splits: number[] = [0];
  let inText = false;
  let textStart = 0;

  for (let y = 0; y < height; y++) {
    if (!inText && rowDarkness[y] > inkThreshold) {
      inText = true;
      textStart = y;
    } else if (inText && rowDarkness[y] <= inkThreshold) {
      // Check if gap is sustained for at least 6px
      let gap = 0;
      while (y + gap < height && rowDarkness[y + gap] <= inkThreshold && gap < 8) {
        gap++;
      }
      if (gap >= 6 && y - textStart >= minRowHeight) {
        splits.push(Number(((y + gap / 2) / height).toFixed(4)));
        inText = false;
        y += gap;
      }
    }
  }

  if (splits[splits.length - 1] < 0.95) {
    splits.push(1);
  } else {
    splits[splits.length - 1] = 1;
  }

  // Fallback if no rows detected: 5 equal rows
  if (splits.length <= 2) {
    return [0, 0.2, 0.4, 0.6, 0.8, 1];
  }

  return splits;
}

/**
 * Slices the canvas into Item (left of verticalSplit) and Qty (right of verticalSplit) data URLs.
 */
export function cropRows(
  canvas: HTMLCanvasElement,
  horizontalSplits: number[],
  verticalSplit: number
): CroppedRow[] {
  const { width, height } = canvas;
  const splitX = Math.round(width * verticalSplit);
  const rows: CroppedRow[] = [];

  for (let i = 0; i < horizontalSplits.length - 1; i++) {
    const yStart = horizontalSplits[i];
    const yEnd = horizontalSplits[i + 1];
    const pyStart = Math.round(yStart * height);
    const pyHeight = Math.max(1, Math.round((yEnd - yStart) * height));

    const itemCanvas = document.createElement('canvas');
    itemCanvas.width = Math.max(1, splitX);
    itemCanvas.height = pyHeight;
    itemCanvas.getContext('2d')!.drawImage(canvas, 0, pyStart, splitX, pyHeight, 0, 0, splitX, pyHeight);

    const qtyWidth = Math.max(1, width - splitX);
    const qtyCanvas = document.createElement('canvas');
    qtyCanvas.width = qtyWidth;
    qtyCanvas.height = pyHeight;
    qtyCanvas.getContext('2d')!.drawImage(canvas, splitX, pyStart, qtyWidth, pyHeight, 0, 0, qtyWidth, pyHeight);

    rows.push({
      id: `row-${i}-${Date.now()}`,
      yStart,
      yEnd,
      itemDataUrl: itemCanvas.toDataURL('image/jpeg', 0.85),
      qtyDataUrl: qtyCanvas.toDataURL('image/jpeg', 0.85),
    });
  }

  return rows;
}

/**
 * Stacks multiple canvases vertically into a single canvas, scaling each to match the widest canvas.
 */
export function stackCanvasesVertically(canvases: HTMLCanvasElement[]): HTMLCanvasElement {
  if (canvases.length === 1) return canvases[0];

  const targetWidth = Math.max(...canvases.map((c) => c.width));
  const scaledHeights = canvases.map((c) => Math.round((c.height * targetWidth) / c.width));
  const totalHeight = scaledHeights.reduce((sum, h) => sum + h, 0);

  const combined = document.createElement('canvas');
  combined.width = targetWidth;
  combined.height = totalHeight;
  const ctx = combined.getContext('2d')!;

  let yOffset = 0;
  canvases.forEach((c, idx) => {
    const h = scaledHeights[idx];
    ctx.drawImage(c, 0, yOffset, targetWidth, h);
    yOffset += h;
  });

  return combined;
}

export interface Point {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

/**
 * Solves an 8x8 linear system Ax = b via Gaussian elimination.
 */
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    [b[i], b[maxRow]] = [b[maxRow], b[i]];

    const pivot = A[i][i] || 1e-10;
    for (let k = i + 1; k < n; k++) {
      const factor = A[k][i] / pivot;
      for (let j = i; j < n; j++) A[k][j] -= factor * A[i][j];
      b[k] -= factor * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = b[i];
    for (let j = i + 1; j < n; j++) sum -= A[i][j] * x[j];
    x[i] = sum / (A[i][i] || 1e-10);
  }
  return x;
}

/**
 * Performs a 4-corner perspective warp (flattening) from [TL, TR, BR, BL] normalized corners.
 */
export function perspectiveCrop(
  source: HTMLCanvasElement,
  corners: [Point, Point, Point, Point]
): HTMLCanvasElement {
  const sw = source.width;
  const sh = source.height;
  const srcPts = corners.map((c) => ({ x: c.x * sw, y: c.y * sh }));

  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  const outW = Math.max(50, Math.round(Math.max(dist(srcPts[0], srcPts[1]), dist(srcPts[3], srcPts[2]))));
  const outH = Math.max(50, Math.round(Math.max(dist(srcPts[0], srcPts[3]), dist(srcPts[1], srcPts[2]))));

  const dstPts = [
    { x: 0, y: 0 },
    { x: outW, y: 0 },
    { x: outW, y: outH },
    { x: 0, y: outH },
  ];

  // Compute homography mapping dst -> src
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const dx = dstPts[i].x;
    const dy = dstPts[i].y;
    const sx = srcPts[i].x;
    const sy = srcPts[i].y;
    A.push([dx, dy, 1, 0, 0, 0, -sx * dx, -sx * dy]);
    b.push(sx);
    A.push([0, 0, 0, dx, dy, 1, -sy * dx, -sy * dy]);
    b.push(sy);
  }
  const h = solveLinearSystem(A, b);

  const srcData = source.getContext('2d')!.getImageData(0, 0, sw, sh).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(outW, outH);
  const dstData = outImg.data;

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const w = h[6] * x + h[7] * y + 1;
      const sx = Math.round((h[0] * x + h[1] * y + h[2]) / w);
      const sy = Math.round((h[3] * x + h[4] * y + h[5]) / w);
      const dstIdx = (y * outW + x) * 4;
      if (sx >= 0 && sx < sw && sy >= 0 && sy < sh) {
        const srcIdx = (sy * sw + sx) * 4;
        dstData[dstIdx] = srcData[srcIdx];
        dstData[dstIdx + 1] = srcData[srcIdx + 1];
        dstData[dstIdx + 2] = srcData[srcIdx + 2];
        dstData[dstIdx + 3] = 255;
      } else {
        dstData[dstIdx] = 255;
        dstData[dstIdx + 1] = 255;
        dstData[dstIdx + 2] = 255;
        dstData[dstIdx + 3] = 255;
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}
