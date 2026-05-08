import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { queryOne } from "@/lib/shared-db";
import { isValidMediaPath } from "@/lib/path-check";
import fs from "fs/promises";

function isValidUtf8(buf: Buffer): boolean {
  // Detect UTF-8 by counting replacement characters in the decoded text
  const text = buf.toString("utf-8");
  const replaced = (text.match(/\uFFFD/g) || []).length;
  return replaced < text.length * 0.01; // less than 1% replacement => UTF-8
}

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

  try {
    const buf = await fs.readFile(episode.file_path);

    // Check BOM, then validate UTF-8, falling back to EUC-KR (CP949)
    let text: string;
    if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
      // UTF-8 BOM
      text = buf.toString("utf-8");
    } else if (isValidUtf8(buf)) {
      text = buf.toString("utf-8");
    } else {
      // Fall back to EUC-KR (CP949) for legacy Korean text files
      const decoder = new TextDecoder("euc-kr");
      text = decoder.decode(buf);
    }

    return NextResponse.json({ text });
  } catch {
    return NextResponse.json({ error: "Failed to read file" }, { status: 500 });
  }
}
