import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { queryOne } from "@/lib/shared-db";
import { isValidMediaPath } from "@/lib/path-check";
import { statSync, createReadStream } from "fs";
import path from "path";

const MIME_TYPES: Record<string, string> = {
  // Video
  ".mp4": "video/mp4",
  ".mkv": "video/x-matroska",
  ".avi": "video/x-msvideo",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".wmv": "video/x-ms-wmv",
  ".flv": "video/x-flv",
  // Audio
  ".mp3": "audio/mpeg",
  ".flac": "audio/flac",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
};

const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB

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

  const episode = await queryOne<{ file_path: string }>(
    "SELECT file_path FROM ott.episodes WHERE id = $1",
    [id]
  );

  if (!episode) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!isValidMediaPath(episode.file_path)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  let stat;
  try {
    stat = statSync(episode.file_path);
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const fileSize = stat.size;
  const ext = path.extname(episode.file_path).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const range = req.headers.get("range");

  const start = range
    ? parseInt(range.replace(/bytes=/, "").split("-")[0], 10)
    : 0;
  const end = range && range.split("-")[1]
    ? parseInt(range.split("-")[1], 10)
    : Math.min(start + CHUNK_SIZE, fileSize - 1);
  const chunkSize = end - start + 1;

  const stream = createReadStream(episode.file_path, { start, end });
  const readable = new ReadableStream({
    start(controller) {
      stream.on("data", (chunk) => controller.enqueue(chunk));
      stream.on("end", () => controller.close());
      stream.on("error", (err) => controller.error(err));
    },
    cancel() {
      stream.destroy();
    },
  });

  return new NextResponse(readable, {
    status: range ? 206 : 200,
    headers: {
      ...(range && {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
      }),
      "Accept-Ranges": "bytes",
      "Content-Length": String(chunkSize),
      "Content-Type": contentType,
    },
  });
}
