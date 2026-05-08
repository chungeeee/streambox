"use client";

import { useRef } from "react";
import SeriesCard from "./SeriesCard";

interface Series {
  id: number;
  title: string;
  episode_count: number;
}

interface CategoryRowProps {
  title: string;
  series: Series[];
  contentType?: "video" | "music" | "comic" | "novel";
  onSeriesClick: (seriesId: number) => void;
  onSeriesRemove?: (seriesId: number) => void;
}

export default function CategoryRow({
  title,
  series,
  contentType,
  onSeriesClick,
  onSeriesRemove,
}: CategoryRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (series.length === 0) return null;

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = scrollRef.current.clientWidth * 0.8;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold mb-3 px-4">{title}</h2>
      <div className="relative group/row">
        {/* Left scroll button */}
        <button
          onClick={() => scroll("left")}
          className="absolute left-0 top-0 bottom-6 w-10 z-10 bg-gradient-to-r from-[var(--bg-primary)] to-transparent opacity-0 group-hover/row:opacity-100 transition-opacity flex items-center justify-center"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        {/* Series card list */}
        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto px-4 pb-2 scrollbar-hide"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {series.map((s) => (
            <SeriesCard
              key={s.id}
              id={s.id}
              title={s.title}
              episodeCount={s.episode_count}
              contentType={contentType}
              onRemove={onSeriesRemove ? () => onSeriesRemove(s.id) : undefined}
              onClick={() => onSeriesClick(s.id)}
            />
          ))}
        </div>

        {/* Right scroll button */}
        <button
          onClick={() => scroll("right")}
          className="absolute right-0 top-0 bottom-6 w-10 z-10 bg-gradient-to-l from-[var(--bg-primary)] to-transparent opacity-0 group-hover/row:opacity-100 transition-opacity flex items-center justify-center"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </section>
  );
}
