import { createWorker } from 'tesseract.js';

/**
 * Runs OCR on an array of Qty image data URLs and extracts numeric quantities.
 */
export async function recognizeQuantities(qtyDataUrls: string[]): Promise<string[]> {
  const worker = await createWorker('eng');
  try {
    await worker.setParameters({
      tessedit_char_whitelist: '0123456789.',
    });

    const results: string[] = [];
    for (const url of qtyDataUrls) {
      const { data } = await worker.recognize(url);
      const match = data.text.replace(/[^0-9.]/g, '').match(/^\d+(\.\d+)?/);
      results.push(match ? match[0] : '1');
    }
    return results;
  } finally {
    await worker.terminate();
  }
}
