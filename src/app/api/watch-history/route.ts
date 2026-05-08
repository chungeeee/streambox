import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { query } from "@/lib/shared-db";

interface WatchHistoryRow {
  id: number;
  episode_id: number;
  episode_title: string;
  episode_num: number | null;
  series_id: number;
  series_title: string;
  position: number;
  duration: number | null;
  watched_at: string;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = (session as { user?: { id?: number } }).user?.id;

  const history = await query<WatchHistoryRow>(
    `SELECT DISTINCT ON (s.id)
            wh.id, wh.episode_id, e.title AS episode_title, e.episode_num,
            s.id AS series_id, s.title AS series_title,
            wh.position, e.duration, wh.watched_at
     FROM ott.watch_history wh
     JOIN ott.episodes e ON e.id = wh.episode_id
     JOIN ott.series s ON s.id = e.series_id
     WHERE wh.user_id = $1 AND wh.position > 0
     ORDER BY s.id, wh.watched_at DESC`,
    [userId]
  );

  // Sort by watched_at, most recent first
  history.sort((a, b) => new Date(b.watched_at).getTime() - new Date(a.watched_at).getTime());
  history.splice(20);

  return NextResponse.json(history);
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { episodeId, position } = await req.json();
  const userId = (session as { user?: { id?: number } }).user?.id;

  if (!episodeId || position === undefined) {
    return NextResponse.json({ error: "episodeId and position required" }, { status: 400 });
  }

  await query(
    `INSERT INTO ott.watch_history (user_id, episode_id, position)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, episode_id)
     DO UPDATE SET position = $3, watched_at = NOW()`,
    [userId, episodeId, Math.floor(position)]
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { seriesId } = await req.json();
  const userId = (session as { user?: { id?: number } }).user?.id;

  if (!seriesId) {
    return NextResponse.json({ error: "seriesId required" }, { status: 400 });
  }

  // Delete all watch history for this series
  await query(
    `DELETE FROM ott.watch_history
     WHERE user_id = $1 AND episode_id IN (
       SELECT id FROM ott.episodes WHERE series_id = $2
     )`,
    [userId, seriesId]
  );

  return NextResponse.json({ ok: true });
}
