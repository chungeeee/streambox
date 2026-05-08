import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/shared-auth";
import { query } from "@/lib/shared-db";

interface CategoryWithCount {
  id: number;
  name: string;
  display_name: string;
  folder_path: string;
  series_count: number;
}

export async function GET() {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const categories = await query<CategoryWithCount>(
    `SELECT c.id, c.name, c.display_name, c.folder_path,
            COUNT(s.id)::int AS series_count
     FROM ott.categories c
     LEFT JOIN ott.series s ON s.category_id = c.id
     GROUP BY c.id
     ORDER BY c.id`
  );

  return NextResponse.json(categories);
}
