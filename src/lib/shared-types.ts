export interface User {
  id: number;
  nickname: string;
  is_approved: "Y" | "N";
  login_failures: number;
  created_at: string;
  updated_at: string;
}

export interface OttCategory {
  id: number;
  name: string;
  display_name: string;
  folder_path: string;
}

export interface OttSeries {
  id: number;
  category_id: number;
  title: string;
  folder_path: string;
  thumb_path: string | null;
  episode_count: number;
}

export interface OttEpisode {
  id: number;
  series_id: number;
  title: string;
  file_path: string;
  file_size: number;
  duration: number | null;
  subtitle_path: string | null;
  episode_num: number | null;
}

export interface WatchHistory {
  id: number;
  user_id: number;
  episode_id: number;
  position: number;
  watched_at: string;
}
