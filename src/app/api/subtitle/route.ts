import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { queryOne } from "@/lib/shared-db";
import { isValidMediaPath } from "@/lib/path-check";
import { loadSubtitleAsVtt } from "@/lib/subtitle";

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

  const episode = await queryOne<{ subtitle_path: string | null }>(
    "SELECT subtitle_path FROM ott.episodes WHERE id = $1",
    [id]
  );

  if (!episode?.subtitle_path) {
    return NextResponse.json({ error: "No subtitle" }, { status: 404 });
  }

  if (!isValidMediaPath(episode.subtitle_path)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  try {
    const vtt = await loadSubtitleAsVtt(episode.subtitle_path);
    return new NextResponse(vtt, {
      headers: {
        "Content-Type": "text/vtt; charset=utf-8",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to load subtitle" }, { status: 500 });
  }
}
