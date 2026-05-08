"use client";

import { useRef, useEffect, useCallback, useState } from "react";

interface VideoPlayerProps {
  episodeId: number;
  episodeTitle: string;
  hasSubtitle: boolean;
  initialPosition: number;
  isMusic?: boolean;
  onBack: () => void;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
  onFirst: (() => void) | null; // jump to first track (used to loop music playlists)
}

export default function VideoPlayer({
  episodeId,
  episodeTitle,
  hasSubtitle,
  initialPosition,
  isMusic,
  onBack,
  onPrev,
  onNext,
  onFirst,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setInterval>>(null);
  const [showControls, setShowControls] = useState(true);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout>>(null);

  const savePosition = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.paused && video.currentTime === 0) return;

    await fetch("/api/watch-history", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        episodeId,
        position: video.currentTime,
      }),
    }).catch(() => {});
  }, [episodeId]);

  // Resume from saved position once metadata is loaded
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoaded = () => {
      if (initialPosition > 0 && initialPosition < video.duration - 30) {
        video.currentTime = initialPosition;
      }
    };

    video.addEventListener("loadedmetadata", handleLoaded);
    return () => video.removeEventListener("loadedmetadata", handleLoaded);
  }, [initialPosition]);

  // On end: video stops if there's no next episode, music loops back to first track
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleEnded = () => {
      savePosition();
      if (onNext) {
        onNext();
      } else if (isMusic && onFirst) {
        // Music: when the last track ends, loop back to the first track
        onFirst();
      }
      // Video: stop when there's no next episode
    };

    video.addEventListener("ended", handleEnded);
    return () => video.removeEventListener("ended", handleEnded);
  }, [onNext, onFirst, isMusic, savePosition]);

  // Save the current playback position every 10 seconds
  useEffect(() => {
    saveTimerRef.current = setInterval(savePosition, 10000);

    return () => {
      if (saveTimerRef.current) clearInterval(saveTimerRef.current);
      savePosition();
    };
  }, [savePosition]);

  // Save when the page becomes hidden
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) savePosition();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [savePosition]);

  // Auto-hide the on-screen controls
  const resetHideTimer = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setShowControls(false), 3000);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const video = videoRef.current;
      if (!video) return;

      switch (e.key) {
        case " ":
          e.preventDefault();
          video.paused ? video.play() : video.pause();
          break;
        case "ArrowLeft":
          video.currentTime = Math.max(0, video.currentTime - 10);
          break;
        case "ArrowRight":
          video.currentTime = Math.min(video.duration, video.currentTime + 10);
          break;
        case "f":
          document.fullscreenElement
            ? document.exitFullscreen()
            : video.requestFullscreen();
          break;
        case "Escape":
          if (!document.fullscreenElement) {
            savePosition();
            onBack();
          }
          break;
      }
      resetHideTimer();
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onBack, savePosition, resetHideTimer]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex items-center justify-center"
      onMouseMove={resetHideTimer}
      onClick={resetHideTimer}
    >
      <video
        ref={videoRef}
        src={`/api/stream?id=${episodeId}`}
        className="w-full h-full"
        autoPlay
        controls
        crossOrigin="anonymous"
      >
        {hasSubtitle && (
          <track
            src={`/api/subtitle?id=${episodeId}`}
            kind="subtitles"
            srcLang="en"
            label="Subtitles"
            default
          />
        )}
      </video>

      {/* Top overlay */}
      <div
        className={`absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/80 to-transparent transition-opacity ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              savePosition();
              onBack();
            }}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h3 className="text-sm font-medium truncate">{episodeTitle}</h3>
        </div>
      </div>

      {/* Previous / next episode buttons */}
      <div
        className={`absolute bottom-20 right-4 flex gap-2 transition-opacity ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {onPrev && (
          <button
            onClick={() => {
              savePosition();
              onPrev();
            }}
            className="px-3 py-1.5 text-sm bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
          >
            Previous
          </button>
        )}
        {onNext && (
          <button
            onClick={() => {
              savePosition();
              onNext();
            }}
            className="px-3 py-1.5 text-sm bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
          >
            Next
          </button>
        )}
      </div>
    </div>
  );
}
