import { execFile } from "child_process";
import { promisify } from "util";
import sharp from "sharp";
import fs from "fs/promises";
import path from "path";

const execFileAsync = promisify(execFile);

const CACHE_DIR = process.env.CACHE_DIR || "/app/cache/thumbs";
const THUMB_WIDTH = 400;
const THUMB_HEIGHT = 225;

/** Cache path for a series thumbnail */
export function getThumbCachePath(seriesId: number): string {
  return path.join(CACHE_DIR, `series_${seriesId}.webp`);
}

/** Generate a thumbnail by capturing a frame at the 30-second mark */
export async function generateSeriesThumbnail(
  videoPath: string,
  seriesId: number
): Promise<string | null> {
  const cachePath = getThumbCachePath(seriesId);

  // Return existing cache if present
  try {
    await fs.access(cachePath);
    return cachePath;
  } catch {
    // Cache miss -> generate
  }

  await fs.mkdir(path.dirname(cachePath), { recursive: true });

  const tempPath = cachePath + ".tmp.jpg";

  try {
    // Capture a frame at the 30-second mark with FFmpeg
    await execFileAsync("ffmpeg", [
      "-ss", "30",
      "-i", videoPath,
      "-vframes", "1",
      "-y",
      tempPath,
    ], { timeout: 30000 });

    // Resize and re-encode as WebP with Sharp
    await sharp(tempPath)
      .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: "cover" })
      .webp({ quality: 80 })
      .toFile(cachePath);

    await fs.unlink(tempPath).catch(() => {});

    return cachePath;
  } catch {
    await fs.unlink(tempPath).catch(() => {});
    return null;
  }
}

/** Use the first image of a comic folder as its thumbnail */
export async function generateComicThumbnail(
  folderPath: string,
  seriesId: number
): Promise<string | null> {
  const cachePath = getThumbCachePath(seriesId);

  try {
    await fs.access(cachePath);
    return cachePath;
  } catch {
    // Cache miss
  }

  await fs.mkdir(path.dirname(cachePath), { recursive: true });

  try {
    const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"]);
    const entries = await fs.readdir(folderPath);
    const images = entries
      .filter((f) => IMAGE_EXTS.has(path.extname(f).toLowerCase()))
      .sort();

    if (images.length === 0) return null;

    const firstImage = path.join(folderPath, images[0]);

    await sharp(firstImage)
      .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: "cover" })
      .webp({ quality: 80 })
      .toFile(cachePath);

    return cachePath;
  } catch {
    return null;
  }
}
