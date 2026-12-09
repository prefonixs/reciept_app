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
