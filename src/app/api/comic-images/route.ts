import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { queryOne } from "@/lib/shared-db";
import { isValidMediaPath } from "@/lib/path-check";
import fs from "fs/promises";
import { createReadStream } from "fs";
import path from "path";

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"]);

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
};

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = parseInt(searchParams.get("id") || "0");
  const page = searchParams.get("page"); // request a specific page image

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

  // List images in the folder
  const entries = await fs.readdir(episode.file_path);
  const images = entries
    .filter((f) => IMAGE_EXTS.has(path.extname(f).toLowerCase()))
    .sort();

  if (page !== null && page !== undefined) {
    // Return a specific page image
    const pageNum = parseInt(page);
    if (pageNum < 0 || pageNum >= images.length) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const imgPath = path.join(episode.file_path, images[pageNum]);
    const ext = path.extname(imgPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    const stat = await fs.stat(imgPath);
    const stream = createReadStream(imgPath);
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
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(stat.size),
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  // Return page count
  return NextResponse.json({ totalPages: images.length });
}
