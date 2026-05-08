"use client";

import { useEffect, useState, useRef } from "react";

interface NovelViewerProps {
  episodeId: number;
  episodeTitle: string;
  onBack: () => void;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
}

export default function NovelViewer({
  episodeId,
  episodeTitle,
  onBack,
  onPrev,
  onNext,
}: NovelViewerProps) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [fontSize, setFontSize] = useState(18);
  const [showControls, setShowControls] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchText = async () => {
      setLoading(true);
      const res = await fetch(`/api/novel-text?id=${episodeId}`);
      if (res.ok) {
        const data = await res.json();
        setText(data.text);
      }
      setLoading(false);
    };
    fetchText();
  }, [episodeId]);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [episodeId]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
      if (e.key === "+" || e.key === "=") setFontSize((s) => Math.min(s + 2, 32));
      if (e.key === "-") setFontSize((s) => Math.max(s - 2, 12));
      if (e.key === "ArrowLeft" && onPrev) onPrev();
      if (e.key === "ArrowRight" && onNext) onNext();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onBack, onPrev, onNext]);

  // Toggle controls with a single tap/click
  const handleToggle = () => {
    setShowControls((prev) => !prev);
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-[var(--bg-primary)] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/20 border-t-[var(--accent)] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg-primary)] flex flex-col">
      {/* Top bar */}
      <div
        className={`absolute top-0 left-0 right-0 z-20 p-4 bg-gradient-to-b from-[var(--bg-primary)] via-[var(--bg-primary)]/80 to-transparent transition-opacity duration-300 ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <button
              onClick={onBack}
              className="p-2 hover:bg-white/10 rounded-full transition-colors flex-shrink-0"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h3 className="text-sm font-medium truncate">{episodeTitle}</h3>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => setFontSize((s) => Math.max(s - 2, 12))}
              className="w-8 h-8 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-lg text-sm transition-colors"
            >
              A-
            </button>
            <span className="text-xs text-[var(--text-secondary)] w-8 text-center">{fontSize}</span>
            <button
              onClick={() => setFontSize((s) => Math.min(s + 2, 32))}
              className="w-8 h-8 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-lg text-sm transition-colors"
            >
              A+
            </button>
          </div>
        </div>
      </div>

      {/* Text area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto pt-4 pb-4"
        onClick={handleToggle}
      >
        <div className="max-w-2xl mx-auto px-6">
          <pre
            className="whitespace-pre-wrap font-sans leading-relaxed text-[var(--text-primary)]"
            style={{ fontSize: `${fontSize}px`, lineHeight: 1.8 }}
          >
            {text}
          </pre>

          {/* End-of-volume previous/next buttons */}
          {(onPrev || onNext) && (
            <div
              className="flex justify-center gap-4 py-8 mt-8 border-t border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
