import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { queryOne, query } from "@/lib/shared-db";
import { generateSeriesThumbnail, generateComicThumbnail, getThumbCachePath } from "@/lib/thumbnail";
import fs from "fs/promises";
import path from "path";

const AUDIO_EXTS = new Set([".mp3", ".flac", ".aac", ".ogg", ".wav", ".m4a"]);

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = parseInt(searchParams.get("id") || "0");

  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  // Check cache
  const cachePath = getThumbCachePath(id);
  try {
    const data = await fs.readFile(cachePath);
    return new NextResponse(data, {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    // Cache miss -> attempt to generate
  }

  // Fetch the first episode of the series
  const episode = await queryOne<{ file_path: string }>(
    `SELECT file_path FROM ott.episodes
     WHERE series_id = $1
     ORDER BY episode_num, id
     LIMIT 1`,
    [id]
  );

  if (!episode) {
    return NextResponse.json({ error: "No episodes" }, { status: 404 });
  }

  // Audio and novel files have no thumbnail
  const ext = path.extname(episode.file_path).toLowerCase();
  if (AUDIO_EXTS.has(ext) || ext === ".txt") {
    return NextResponse.json({ error: "No thumbnail" }, { status: 404 });
  }

  // Check if this is a comic (folder of images)
  const isDir = await fs.stat(episode.file_path).then((s) => s.isDirectory()).catch(() => false);
  const thumbPath = isDir
    ? await generateComicThumbnail(episode.file_path, id)
    : await generateSeriesThumbnail(episode.file_path, id);

  if (!thumbPath) {
    return NextResponse.json({ error: "Failed to generate thumbnail" }, { status: 500 });
  }

  // Save thumb_path to DB
  await query(
    "UPDATE ott.series SET thumb_path = $1 WHERE id = $2",
    [thumbPath, id]
  );

  const data = await fs.readFile(thumbPath);
  return new NextResponse(data, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
