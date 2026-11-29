/* Shared image decoding (pure JS, so it runs on Cloudflare too) with a size cap. On Cloudflare a
   Durable Object has 128 MB of memory; a 12 MP photo needs roughly 85 MB to decode, so anything
   bigger is skipped (the original is still stored and shown; it just gets no web copy or colour tags).
   The portal shrinks photos in the browser before uploading, so this is only a safety net. */
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';

export const MAX_DECODE_MP = 12;
const MAX_PIXELS = MAX_DECODE_MP * 1024 * 1024;

const isJpeg = (buf) => buf[0] === 0xff && buf[1] === 0xd8;
const isPng = (buf) => buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG';

/** RGBA pixels { width, height, data } or null (unsupported format, too large, or corrupt). Never throws. */
export function decodeImage(buf) {
  try {
    if (!buf || buf.length < 24) return null;
    if (isJpeg(buf)) return jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 100, maxResolutionInMP: MAX_DECODE_MP });
    if (isPng(buf)) {
      if (buf.readUInt32BE(16) * buf.readUInt32BE(20) > MAX_PIXELS) return null; // IHDR width × height
      return PNG.sync.read(buf);
    }
  } catch { /* too large or corrupt: treated as "can't analyse" */ }
  return null; // WebP etc: skipped (staff can still tag colours by name)
}
