import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { query } from "@/lib/shared-db";

interface SeriesRow {
  id: number;
  category_id: number;
  title: string;
  folder_path: string;
  thumb_path: string | null;
  episode_count: number;
  created_at: string;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const categoryId = parseInt(searchParams.get("categoryId") || "0");

  if (!categoryId) {
    return NextResponse.json({ error: "categoryId required" }, { status: 400 });
  }

  const series = await query<SeriesRow>(
    `SELECT id, category_id, title, folder_path, thumb_path, episode_count, created_at
     FROM ott.series
     WHERE category_id = $1
     ORDER BY title`,
    [categoryId]
  );

  return NextResponse.json(series);
}
