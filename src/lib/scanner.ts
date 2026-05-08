import fs from "fs/promises";
import path from "path";
import { query } from "./shared-db";
import { OttCategory } from "./shared-types";
import { getMediaRoot } from "./path-check";

const VIDEO_EXTS = new Set([".mp4", ".mkv", ".avi", ".webm", ".mov", ".wmv", ".flv"]);
const AUDIO_EXTS = new Set([".mp3", ".flac", ".aac", ".ogg", ".wav", ".m4a"]);
const SUBTITLE_EXTS = new Set([".srt", ".ass", ".ssa", ".vtt", ".smi"]);
const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"]);
const TEXT_EXTS = new Set([".txt"]);

/** Natural-order string comparison */
function naturalCompare(a: string, b: string): number {
  const regex = /(\d+)|(\D+)/g;
  const aParts = a.match(regex) || [];
  const bParts = b.match(regex) || [];

  for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
    const aVal = aParts[i] || "";
    const bVal = bParts[i] || "";

    const aNum = parseInt(aVal);
    const bNum = parseInt(bVal);

    if (!isNaN(aNum) && !isNaN(bNum)) {
      if (aNum !== bNum) return aNum - bNum;
    } else {
      const cmp = aVal.localeCompare(bVal);
      if (cmp !== 0) return cmp;
    }
  }
  return 0;
}

/** Find a matching subtitle file for the given base name */
function findSubtitle(baseName: string, allFiles: string[]): string | null {
  for (const f of allFiles) {
    const ext = path.extname(f).toLowerCase();
    if (!SUBTITLE_EXTS.has(ext)) continue;

    const subBase = path.basename(f, ext);
    // Exactly same base name, or "name.lang" pattern
    if (subBase === baseName || subBase.startsWith(baseName + ".")) {
      return f;
    }
  }
  return null;
}

/** Check whether a file is a media file for the given category */
function isMediaFile(name: string, category: string): boolean {
  const ext = path.extname(name).toLowerCase();
  if (category === "music") {
    return AUDIO_EXTS.has(ext) || VIDEO_EXTS.has(ext);
  }
  return VIDEO_EXTS.has(ext);
}

/** Get file size in bytes */
async function getFileSize(filePath: string): Promise<number> {
  try {
    const stat = await fs.stat(filePath);
    return stat.size;
  } catch {
    return 0;
  }
}

interface ScanResult {
  categoriesScanned: number;
  seriesFound: number;
  episodesFound: number;
  newEpisodes: number;
  deletedEpisodes: number;
  deletedSeries: number;
}

/** Scan the entire media root */
export async function scanMedia(deep = false): Promise<ScanResult> {
  const mediaRoot = getMediaRoot();
  const result: ScanResult = {
    categoriesScanned: 0,
    seriesFound: 0,
    episodesFound: 0,
    newEpisodes: 0,
    deletedEpisodes: 0,
    deletedSeries: 0,
  };

  // Load categories from DB
  const categories = await query<OttCategory>(
    "SELECT id, name, display_name, folder_path FROM ott.categories"
  );

  for (const category of categories) {
    const categoryPath = path.join(mediaRoot, category.folder_path);

    try {
      await fs.access(categoryPath);
    } catch {
      continue;
    }

    result.categoriesScanned++;

    if (category.name === "comic") {
      // Comic: series/volume(folder)/images
      const seriesDirs = await fs.readdir(categoryPath, { withFileTypes: true });
      for (const dir of seriesDirs.filter((e) => e.isDirectory())) {
        const seriesPath = path.join(categoryPath, dir.name);
        const seriesId = await upsertSeries(category.id, dir.name, seriesPath);
        const volumes = await fs.readdir(seriesPath, { withFileTypes: true });
        const volumeDirs = volumes.filter((e) => e.isDirectory());
        volumeDirs.sort((a, b) => naturalCompare(a.name, b.name));

        let total = 0;
        let newCount = 0;
        for (let i = 0; i < volumeDirs.length; i++) {
          const volPath = path.join(seriesPath, volumeDirs[i].name);
          const isNew = await upsertEpisode(
            seriesId, volumeDirs[i].name, volPath, 0, null, i + 1
          );
          total++;
          if (isNew) newCount++;
        }
        await updateEpisodeCount(seriesId);
        result.seriesFound++;
        result.episodesFound += total;
        result.newEpisodes += newCount;
      }
    } else if (category.name === "novel") {
      // Novel: series/file.txt
      const seriesDirs = await fs.readdir(categoryPath, { withFileTypes: true });
      for (const dir of seriesDirs.filter((e) => e.isDirectory())) {
        const seriesPath = path.join(categoryPath, dir.name);
        const seriesId = await upsertSeries(category.id, dir.name, seriesPath);
        const files = await fs.readdir(seriesPath, { withFileTypes: true });
        const txtFiles = files
          .filter((e) => e.isFile() && TEXT_EXTS.has(path.extname(e.name).toLowerCase()))
          .sort((a, b) => naturalCompare(a.name, b.name));

        let total = 0;
        let newCount = 0;
        for (let i = 0; i < txtFiles.length; i++) {
          const filePath = path.join(seriesPath, txtFiles[i].name);
          const title = path.basename(txtFiles[i].name, path.extname(txtFiles[i].name));
          const fileSize = await getFileSize(filePath);
          const isNew = await upsertEpisode(
            seriesId, title, filePath, fileSize, null, i + 1
          );
          total++;
          if (isNew) newCount++;
        }
        await updateEpisodeCount(seriesId);
        result.seriesFound++;
        result.episodesFound += total;
        result.newEpisodes += newCount;
      }
    } else {
      // Video / music
      const entries = await fs.readdir(categoryPath, { withFileTypes: true });

      const folders = entries.filter((e) => e.isDirectory());
      const files = entries.filter(
        (e) => e.isFile() && isMediaFile(e.name, category.name)
      );

      // 1) Folder-based series
      for (const folder of folders) {
        const seriesPath = path.join(categoryPath, folder.name);
        const seriesResult = await scanSeriesFolder(
          category.id,
          folder.name,
          seriesPath,
          category.name
        );
        result.seriesFound++;
        result.episodesFound += seriesResult.total;
        result.newEpisodes += seriesResult.newCount;
      }

      // 2) Root-level files = standalone single-episode series
      for (const file of files) {
        const filePath = path.join(categoryPath, file.name);
        const title = path.basename(file.name, path.extname(file.name));
        const allFiles = entries
          .filter((e) => e.isFile())
          .map((e) => e.name);

        const seriesId = await upsertSeries(category.id, title, filePath);
        const subtitle = findSubtitle(title, allFiles);
        const subtitlePath = subtitle
          ? path.join(categoryPath, subtitle)
          : null;
        const fileSize = await getFileSize(filePath);

        const isNew = await upsertEpisode(
          seriesId,
          title,
          filePath,
          fileSize,
          subtitlePath,
          1
        );

        await updateEpisodeCount(seriesId);

        result.seriesFound++;
        result.episodesFound++;
        if (isNew) result.newEpisodes++;
      }
    }
  }

  // Deep scan: clean up missing files/folders
  if (deep) {
    // 1) Delete episodes whose files no longer exist
    const allEpisodes = await query<{ id: number; file_path: string }>(
      "SELECT id, file_path FROM ott.episodes"
    );
    for (const ep of allEpisodes) {
      try {
        await fs.access(ep.file_path);
      } catch {
        await query("DELETE FROM ott.watch_history WHERE episode_id = $1", [ep.id]);
        await query("DELETE FROM ott.episodes WHERE id = $1", [ep.id]);
        result.deletedEpisodes++;
      }
    }

    // 2) Refresh episode counts and remove empty series
    const allSeries = await query<{ id: number }>(
      "SELECT id FROM ott.series"
    );
    for (const s of allSeries) {
      await updateEpisodeCount(s.id);
    }
    const deleted = await query<{ id: number }>(
      "DELETE FROM ott.series WHERE episode_count = 0 RETURNING id"
    );
    result.deletedSeries = deleted.length;
  }

  return result;
}

/** Scan a series folder, recursively flattening any sub-folders */
async function scanSeriesFolder(
  categoryId: number,
  title: string,
  folderPath: string,
  categoryName: string
): Promise<{ total: number; newCount: number }> {
  const seriesId = await upsertSeries(categoryId, title, folderPath);

  // Collect every media file in the folder (recursive, flattened)
  const mediaFiles = await collectMediaFiles(folderPath, categoryName);

  // Natural-order sort
  mediaFiles.sort((a, b) => naturalCompare(a.relativePath, b.relativePath));

  let total = 0;
  let newCount = 0;

  for (let i = 0; i < mediaFiles.length; i++) {
    const file = mediaFiles[i];
    const epTitle = path.basename(file.name, path.extname(file.name));
    const fileSize = await getFileSize(file.fullPath);

    // All file names in the same directory (for subtitle matching)
    const dirFiles = await getDirFileNames(path.dirname(file.fullPath));
    const baseName = path.basename(file.name, path.extname(file.name));
    const subtitle = findSubtitle(baseName, dirFiles);
    const subtitlePath = subtitle
      ? path.join(path.dirname(file.fullPath), subtitle)
      : null;

    const isNew = await upsertEpisode(
      seriesId,
      epTitle,
      file.fullPath,
      fileSize,
      subtitlePath,
      i + 1
    );

    total++;
    if (isNew) newCount++;
  }

  await updateEpisodeCount(seriesId);

  return { total, newCount };
}

interface MediaFile {
  name: string;
  fullPath: string;
  relativePath: string;
}

/** Recursively collect media files within a folder */
async function collectMediaFiles(
  dirPath: string,
  categoryName: string,
  basePath?: string
): Promise<MediaFile[]> {
  const base = basePath || dirPath;
  const results: MediaFile[] = [];

  const entries = await fs.readdir(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const sub = await collectMediaFiles(fullPath, categoryName, base);
      results.push(...sub);
    } else if (entry.isFile() && isMediaFile(entry.name, categoryName)) {
      results.push({
        name: entry.name,
        fullPath,
        relativePath: path.relative(base, fullPath),
      });
    }
  }

  return results;
}

/** List file names within a directory */
async function getDirFileNames(dirPath: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dirPath);
    return entries;
  } catch {
    return [];
  }
}

/** Upsert a series and return its id */
async function upsertSeries(
  categoryId: number,
  title: string,
  folderPath: string
): Promise<number> {
  const rows = await query<{ id: number }>(
    `INSERT INTO ott.series (category_id, title, folder_path)
     VALUES ($1, $2, $3)
     ON CONFLICT (folder_path) DO UPDATE SET title = $2
     RETURNING id`,
    [categoryId, title, folderPath]
  );
  return rows[0].id;
}

/** Upsert an episode; returns true when newly inserted */
async function upsertEpisode(
  seriesId: number,
  title: string,
  filePath: string,
  fileSize: number,
  subtitlePath: string | null,
  episodeNum: number
): Promise<boolean> {
  const rows = await query<{ is_new: boolean }>(
    `WITH ins AS (
      INSERT INTO ott.episodes (series_id, title, file_path, file_size, subtitle_path, episode_num)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (file_path) DO UPDATE SET
        title = $2, file_size = $4, subtitle_path = $5, episode_num = $6
      RETURNING (xmax = 0) AS is_new
    ) SELECT is_new FROM ins`,
    [seriesId, title, filePath, fileSize, subtitlePath, episodeNum]
  );
  return rows[0]?.is_new ?? false;
}

/** Refresh the episode_count column for a series */
async function updateEpisodeCount(seriesId: number): Promise<void> {
  await query(
    `UPDATE ott.series SET episode_count = (
      SELECT COUNT(*) FROM ott.episodes WHERE series_id = $1
    ) WHERE id = $1`,
    [seriesId]
  );
}
