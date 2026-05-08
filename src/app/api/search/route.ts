import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { query } from "@/lib/shared-db";

interface SeriesResult {
  id: number;
  title: string;
  episode_count: number;
  category_name: string;
  display_name: string;
}

interface EpisodeResult {
  id: number;
  title: string;
  series_id: number;
  series_title: string;
  category_name: string;
  display_name: string;
  episode_num: number | null;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();

  if (!q || q.length < 1) {
    return NextResponse.json({ series: [], episodes: [] });
  }

  const pattern = `%${q}%`;

  const series = await query<SeriesResult>(
    `SELECT s.id, s.title, s.episode_count, c.name AS category_name, c.display_name
     FROM ott.series s
     JOIN ott.categories c ON c.id = s.category_id
     WHERE s.title ILIKE $1
     ORDER BY s.title
     LIMIT 30`,
    [pattern]
  );

  const episodes = await query<EpisodeResult>(
    `SELECT e.id, e.title, e.series_id, s.title AS series_title,
            c.name AS category_name, c.display_name, e.episode_num
     FROM ott.episodes e
     JOIN ott.series s ON s.id = e.series_id
     JOIN ott.categories c ON c.id = s.category_id
     WHERE e.title ILIKE $1
     ORDER BY s.title, e.episode_num
     LIMIT 50`,
    [pattern]
  );

  return NextResponse.json({ series, episodes });
}
