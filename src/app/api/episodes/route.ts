import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { query } from "@/lib/shared-db";

interface EpisodeRow {
  id: number;
  series_id: number;
  title: string;
  file_path: string;
  file_size: number | null;
  duration: number | null;
  subtitle_path: string | null;
  episode_num: number | null;
  position: number | null;
  watched_at: string | null;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const seriesId = parseInt(searchParams.get("seriesId") || "0");

  if (!seriesId) {
    return NextResponse.json({ error: "seriesId required" }, { status: 400 });
  }

  const userId = (session as { user?: { id?: number } }).user?.id;

  const episodes = await query<EpisodeRow>(
    `SELECT e.id, e.series_id, e.title, e.file_path, e.file_size,
            e.duration, e.subtitle_path, e.episode_num,
            wh.position, wh.watched_at
     FROM ott.episodes e
     LEFT JOIN ott.watch_history wh ON wh.episode_id = e.id AND wh.user_id = $2
     WHERE e.series_id = $1
     ORDER BY e.episode_num, e.title`,
    [seriesId, userId]
  );

  return NextResponse.json(episodes);
}
