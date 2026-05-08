"use client";

import { useState } from "react";

type ContentType = "video" | "music" | "comic" | "novel";

interface SeriesCardProps {
  id: number;
  title: string;
  episodeCount: number;
  contentType?: ContentType;
  onRemove?: () => void;
  onClick: () => void;
}

const UNIT_MAP: Record<ContentType, string> = {
  video: "episodes",
  music: "tracks",
  comic: "volumes",
  novel: "volumes",
};

export default function SeriesCard({
  id,
  title,
  episodeCount,
  contentType = "video",
  onRemove,
  onClick,
}: SeriesCardProps) {
  const [imgError, setImgError] = useState(false);
  const noThumb = contentType === "music" || contentType === "novel";

  const icon = (
    <div className="w-full h-full flex items-center justify-center text-[var(--text-secondary)]">
      {contentType === "music" ? (
        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
        </svg>
      ) : contentType === "novel" ? (
        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ) : (
        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
        </svg>
      )}
    </div>
  );

  return (
    <button
      onClick={onClick}
      className="flex-shrink-0 w-[180px] group cursor-pointer text-left"
    >
      <div className="aspect-video bg-[var(--bg-card)] rounded-lg overflow-hidden mb-2 transition-transform group-hover:scale-105 relative">
        {onRemove && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            className="absolute top-1 right-1 z-10 w-6 h-6 flex items-center justify-center rounded-full bg-black/60 hover:bg-red-500/80 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="white" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        )}
        {noThumb ? icon : (!imgError && episodeCount > 0) ? (
          <img
            src={`/api/thumbnail?id=${id}`}
            alt={title}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
            loading="lazy"
          />
        ) : icon}
      </div>
      <p className="text-sm font-medium truncate">{title}</p>
      <p className="text-xs text-[var(--text-secondary)]">
        {episodeCount} {UNIT_MAP[contentType]}
      </p>
    </button>
  );
}
