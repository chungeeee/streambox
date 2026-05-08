"use client";

import { useEffect, useState, useCallback, useRef } from "react";

interface ComicViewerProps {
  episodeId: number;
  episodeTitle: string;
  onBack: () => void;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
}

export default function ComicViewer({
  episodeId,
  episodeTitle,
  onBack,
  onPrev,
  onNext,
}: ComicViewerProps) {
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout>>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchInfo = async () => {
      setLoading(true);
      const res = await fetch(`/api/comic-images?id=${episodeId}`);
      if (res.ok) {
        const data = await res.json();
        setTotalPages(data.totalPages);
      }
      setLoading(false);
    };
    fetchInfo();
  }, [episodeId]);

  // Reset scroll to top on episode change
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [episodeId]);

  const resetHideTimer = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setShowControls(false), 3000);
  }, []);

  // Keyboard
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onBack]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/20 border-t-[var(--accent)] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex flex-col"
      onClick={resetHideTimer}
    >
      {/* Top overlay */}
      <div
        className={`absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/80 to-transparent transition-opacity ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h3 className="text-sm font-medium truncate">{episodeTitle}</h3>
        </div>
      </div>

      {/* Image scroll area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto">
          {Array.from({ length: totalPages }, (_, i) => (
            <img
              key={i}
              src={`/api/comic-images?id=${episodeId}&page=${i}`}
              alt={`Page ${i + 1}`}
              className="w-full"
              loading="lazy"
            />
          ))}

          {/* End-of-volume navigation buttons */}
          <div className="flex justify-center gap-4 py-8">
            {onPrev && (
              <button
                onClick={onPrev}
                className="px-6 py-3 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
              >
                Previous Volume
              </button>
            )}
            {onNext && (
              <button
                onClick={onNext}
                className="px-6 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors"
              >
                Next Volume
              </button>
            )}
            {!onNext && (
              <button
                onClick={onBack}
                className="px-6 py-3 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
              >
                Back to list
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom prev/next floating buttons */}
      <div
        className={`absolute bottom-4 right-4 flex gap-2 transition-opacity ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {onPrev && (
          <button
            onClick={onPrev}
            className="px-3 py-1.5 text-sm bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
          >
            Previous Volume
          </button>
        )}
        {onNext && (
          <button
            onClick={onNext}
            className="px-3 py-1.5 text-sm bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
          >
            Next Volume
          </button>
        )}
      </div>
    </div>
  );
}
