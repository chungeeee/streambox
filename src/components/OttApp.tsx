"use client";

import { useState, useEffect, useCallback } from "react";
import Header from "./Header";
import CategoryRow from "./CategoryRow";
import VideoPlayer from "./VideoPlayer";
import ComicViewer from "./ComicViewer";
import NovelViewer from "./NovelViewer";
import ScrollToTop from "./ScrollToTop";

type ContentType = "video" | "music" | "comic" | "novel";

interface Category {
  id: number;
  name: string;
  display_name: string;
  series_count: number;
}

interface Series {
  id: number;
  title: string;
  episode_count: number;
}

interface Episode {
  id: number;
  title: string;
  subtitle_path: string | null;
  position: number | null;
  episode_num: number | null;
}

interface WatchHistoryItem {
  episode_id: number;
  episode_title: string;
  series_id: number;
  series_title: string;
  position: number;
}

interface SearchSeriesResult {
  id: number;
  title: string;
  episode_count: number;
  category_name: string;
  display_name: string;
}

interface SearchEpisodeResult {
  id: number;
  title: string;
  series_id: number;
  series_title: string;
  category_name: string;
  display_name: string;
  episode_num: number | null;
}

interface SearchResults {
  series: SearchSeriesResult[];
  episodes: SearchEpisodeResult[];
}

function categoryToContentType(name: string): ContentType {
  if (name === "music") return "music";
  if (name === "comic") return "comic";
  if (name === "novel") return "novel";
  return "video";
}

type View =
  | { type: "home" }
  | { type: "detail"; seriesId: number; seriesTitle: string; contentType: ContentType }
  | { type: "player"; episodeId: number; contentType: ContentType };

export default function OttApp({ nickname }: { nickname: string }) {
  const [view, setView] = useState<View>({ type: "home" });
  const [viewStack, setViewStack] = useState<View[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [seriesMap, setSeriesMap] = useState<Record<number, Series[]>>({});
  const [continueWatching, setContinueWatching] = useState<WatchHistoryItem[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);

  const loadHome = useCallback(async () => {
    const catRes = await fetch("/api/categories");
    if (!catRes.ok) return;
    const cats: Category[] = await catRes.json();
    setCategories(cats);

    const entries = await Promise.all(
      cats.map(async (cat) => {
        const res = await fetch(`/api/series?categoryId=${cat.id}`);
        const data: Series[] = res.ok ? await res.json() : [];
        return [cat.id, data] as [number, Series[]];
      })
    );
    setSeriesMap(Object.fromEntries(entries));

    const histRes = await fetch("/api/watch-history");
    if (histRes.ok) {
      setContinueWatching(await histRes.json());
    }
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome, refreshKey]);

  const currentEpisode =
    view.type === "player"
      ? episodes.find((ep) => ep.id === view.episodeId)
      : undefined;

  const currentIndex =
    view.type === "player"
      ? episodes.findIndex((ep) => ep.id === view.episodeId)
      : -1;

  const navigateTo = (newView: View) => {
    setViewStack((stack) => [...stack, view]);
    setView(newView);
  };

  const navigateBack = () => {
    setViewStack((stack) => {
      const newStack = [...stack];
      const prev = newStack.pop();
      if (prev) {
        setView(prev);
        if (prev.type === "home") {
          setRefreshKey((k) => k + 1);
        }
      }
      return newStack;
    });
  };

  // Look up content type by category
  const getCatContentType = (seriesId: number): ContentType => {
    for (const cat of categories) {
      const list = seriesMap[cat.id] || [];
      if (list.some((s) => s.id === seriesId)) {
        return categoryToContentType(cat.name);
      }
    }
    return "video";
  };

  const handleSearch = async (q: string) => {
    if (!q.trim()) {
      setSearchResults(null);
      return;
    }
    setSearchLoading(true);
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      setSearchResults(await res.json());
    }
    setSearchLoading(false);
  };

  // Home view
  if (view.type === "home") {
    return (
      <div>
        <Header
          nickname={nickname}
          onScanComplete={() => setRefreshKey((k) => k + 1)}
          onSearch={handleSearch}
        />

        <div className="max-w-7xl mx-auto py-6">
          {/* Search results */}
          {searchResults !== null ? (
            <div className="px-4">
              {searchLoading ? (
                <div className="flex justify-center py-12">
                  <div className="w-8 h-8 border-2 border-white/20 border-t-[var(--accent)] rounded-full animate-spin" />
                </div>
              ) : searchResults.series.length === 0 && searchResults.episodes.length === 0 ? (
                <p className="text-center text-[var(--text-secondary)] py-12">
                  No search results.
                </p>
              ) : (
                <>
                  {/* Series (folder) results */}
                  {searchResults.series.length > 0 && (
                    <div className="mb-8">
                      <h2 className="text-lg font-semibold mb-4">
                        Series ({searchResults.series.length})
                      </h2>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                        {searchResults.series.map((r) => {
                          const ct = categoryToContentType(r.category_name);
                          return (
                            <button
                              key={r.id}
                              onClick={() => {
                                setSearchResults(null);
                                navigateTo({
                                  type: "detail",
                                  seriesId: r.id,
                                  seriesTitle: r.title,
                                  contentType: ct,
                                });
                              }}
                              className="text-left group"
                            >
                              <div className="aspect-video bg-[var(--bg-card)] rounded-lg overflow-hidden mb-2 transition-transform group-hover:scale-105 flex items-center justify-center">
                                {ct === "music" || ct === "novel" ? (
                                  <span className="text-[var(--text-secondary)] text-2xl">
                                    {ct === "music" ? "♪" : "📖"}
                                  </span>
                                ) : (
                                  <img
                                    src={`/api/thumbnail?id=${r.id}`}
                                    alt={r.title}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).style.display = "none";
                                    }}
                                  />
                                )}
                              </div>
                              <p className="text-sm font-medium truncate">{r.title}</p>
                              <p className="text-xs text-[var(--text-secondary)]">
                                {r.display_name} · {r.episode_count}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Episode (file) results */}
                  {searchResults.episodes.length > 0 && (
                    <div>
                      <h2 className="text-lg font-semibold mb-4">
                        Episodes ({searchResults.episodes.length})
                      </h2>
                      <div className="space-y-1">
                        {searchResults.episodes.map((ep) => {
                          const ct = categoryToContentType(ep.category_name);
                          return (
                            <button
                              key={ep.id}
                              onClick={() => {
                                setSearchResults(null);
                                navigateTo({
                                  type: "detail",
                                  seriesId: ep.series_id,
                                  seriesTitle: ep.series_title,
                                  contentType: ct,
                                });
                              }}
                              className="w-full text-left px-4 py-3 rounded-lg hover:bg-[var(--bg-card)] transition-colors flex items-center gap-4"
                            >
                              <span className="text-[var(--text-secondary)] text-sm w-8 text-center flex-shrink-0">
                                {ep.episode_num || "-"}
                              </span>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{ep.title}</p>
                                <p className="text-xs text-[var(--text-secondary)]">
                                  {ep.series_title} · {ep.display_name}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : <>

          {continueWatching.length > 0 && (
            <CategoryRow
              title="Continue Watching"
              series={continueWatching.map((item) => ({
                id: item.series_id,
                title: `${item.series_title} - ${item.episode_title}`,
                episode_count: 0,
              }))}
              onSeriesClick={(seriesId) => {
                const item = continueWatching.find((w) => w.series_id === seriesId);
                if (item) {
                  navigateTo({
                    type: "detail",
                    seriesId,
                    seriesTitle: item.series_title,
                    contentType: getCatContentType(seriesId),
                  });
                }
              }}
              onSeriesRemove={async (seriesId) => {
                await fetch("/api/watch-history", {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ seriesId }),
                });
                setContinueWatching((prev) => prev.filter((w) => w.series_id !== seriesId));
              }}
            />
          )}

          {categories.map((cat) => {
            const ct = categoryToContentType(cat.name);
            return (
              <CategoryRow
                key={cat.id}
                title={cat.display_name}
                series={seriesMap[cat.id] || []}
                contentType={ct}
                onSeriesClick={(seriesId) => {
                  const s = (seriesMap[cat.id] || []).find((x) => x.id === seriesId);
                  navigateTo({
                    type: "detail",
                    seriesId,
                    seriesTitle: s?.title || "",
                    contentType: ct,
                  });
                }}
              />
            );
          })}

          {categories.length === 0 && (
            <div className="text-center py-20 text-[var(--text-secondary)]">
              <p className="mb-2">No media found.</p>
              <p className="text-sm">Click the Scan button above to register media.</p>
            </div>
          )}

          </>}
        </div>
        <ScrollToTop />
      </div>
    );
  }

  // Series detail view
  if (view.type === "detail") {
    return (
      <SeriesDetailView
        seriesId={view.seriesId}
        seriesTitle={view.seriesTitle}
        contentType={view.contentType}
        onBack={navigateBack}
        onPlay={(episodeId) =>
          navigateTo({ type: "player", episodeId, contentType: view.contentType })
        }
        episodes={episodes}
        setEpisodes={setEpisodes}
      />
    );
  }

  // Player / viewer
  if (view.type === "player" && currentEpisode) {
    const prevFn =
      currentIndex > 0
        ? () => navigateTo({ type: "player", episodeId: episodes[currentIndex - 1].id, contentType: view.contentType })
        : null;
    const nextFn =
      currentIndex < episodes.length - 1
        ? () => navigateTo({ type: "player", episodeId: episodes[currentIndex + 1].id, contentType: view.contentType })
        : null;

    if (view.contentType === "comic") {
      return (
        <ComicViewer
          episodeId={currentEpisode.id}
          episodeTitle={currentEpisode.title}
          onBack={navigateBack}
          onPrev={prevFn}
          onNext={nextFn}
        />
      );
    }

    if (view.contentType === "novel") {
      return (
        <NovelViewer
          episodeId={currentEpisode.id}
          episodeTitle={currentEpisode.title}
          onBack={navigateBack}
          onPrev={prevFn}
          onNext={nextFn}
        />
      );
    }

    // video / music
    const isMusic = view.contentType === "music";
    const firstFn =
      isMusic && episodes.length > 0
        ? () => navigateTo({ type: "player", episodeId: episodes[0].id, contentType: view.contentType })
        : null;

    return (
      <VideoPlayer
        episodeId={currentEpisode.id}
        episodeTitle={currentEpisode.title}
        hasSubtitle={!!currentEpisode.subtitle_path}
        initialPosition={currentEpisode.position || 0}
        isMusic={isMusic}
        onBack={navigateBack}
        onPrev={prevFn}
        onNext={nextFn}
        onFirst={firstFn}
      />
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-white/20 border-t-[var(--accent)] rounded-full animate-spin" />
    </div>
  );
}

// Series detail view component
function SeriesDetailView({
  seriesId,
  seriesTitle,
  contentType,
  onBack,
  onPlay,
  episodes,
  setEpisodes,
}: {
  seriesId: number;
  seriesTitle: string;
  contentType: ContentType;
  onBack: () => void;
  onPlay: (episodeId: number) => void;
  episodes: Episode[];
  setEpisodes: (eps: Episode[]) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [imgError, setImgError] = useState(false);

  const UNIT_MAP: Record<ContentType, string> = {
    video: "episodes",
    music: "tracks",
    comic: "volumes",
    novel: "volumes",
  };

  useEffect(() => {
    const fetchEpisodes = async () => {
      setLoading(true);
      const res = await fetch(`/api/episodes?seriesId=${seriesId}`);
      if (res.ok) {
        setEpisodes(await res.json());
      }
      setLoading(false);
    };
    fetchEpisodes();
  }, [seriesId, setEpisodes]);

  const noThumb = contentType === "music" || contentType === "novel";

  return (
    <div className="min-h-screen">
      {/* Banner */}
      <div className="relative h-[300px] bg-[var(--bg-secondary)]">
        {!noThumb && !imgError ? (
          <img
            src={`/api/thumbnail?id=${seriesId}`}
            alt=""
            className="w-full h-full object-cover opacity-60"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-b from-[var(--bg-card)] to-[var(--bg-primary)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-primary)] to-transparent" />

        <button
          onClick={onBack}
          className="absolute top-4 left-4 p-2 bg-black/50 rounded-full hover:bg-black/70 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div className="absolute bottom-6 left-6 right-6">
          <h2 className="text-2xl font-bold mb-1">{seriesTitle}</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {episodes.length} {UNIT_MAP[contentType]}
          </p>
        </div>
      </div>

      {/* Episode list */}
      <div className="max-w-3xl mx-auto px-4 py-6">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-white/20 border-t-[var(--accent)] rounded-full animate-spin" />
          </div>
        ) : episodes.length === 0 ? (
          <p className="text-center text-[var(--text-secondary)] py-12">
            No content available.
          </p>
        ) : (
          <div className="space-y-1">
            {episodes.map((ep) => {
              const isResuming = ep.position && ep.position > 0;

              return (
                <button
                  key={ep.id}
                  onClick={() => onPlay(ep.id)}
                  className="w-full text-left px-4 py-3 rounded-lg hover:bg-[var(--bg-card)] transition-colors flex items-center gap-4"
                >
                  <span className="text-[var(--text-secondary)] text-sm w-8 text-center flex-shrink-0">
                    {ep.episode_num || "-"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium truncate">{ep.title}</p>
                      {isResuming && (
                        <span className="text-xs bg-[var(--accent)]/20 text-[var(--accent)] px-1.5 py-0.5 rounded flex-shrink-0">
                          Resume
                        </span>
                      )}
                      {ep.subtitle_path && (
                        <span className="text-xs bg-white/10 text-[var(--text-secondary)] px-1.5 py-0.5 rounded flex-shrink-0">
                          Subtitles
                        </span>
                      )}
                    </div>
                  </div>
                  <svg
                    className="w-5 h-5 text-[var(--text-secondary)] flex-shrink-0"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    {contentType === "comic" ? (
                      <path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1z" />
                    ) : contentType === "novel" ? (
                      <path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1z" />
                    ) : (
                      <path d="M8 5v14l11-7z" />
                    )}
                  </svg>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <ScrollToTop />
    </div>
  );
}
