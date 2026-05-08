"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";
import LoadingOverlay from "./LoadingOverlay";

interface HeaderProps {
  nickname: string;
  onScanComplete: () => void;
  onSearch: (query: string) => void;
}

export default function Header({ nickname, onScanComplete, onSearch }: HeaderProps) {
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState("Scanning media...");
  const [searchQuery, setSearchQuery] = useState("");

  const handleScan = async (deep: boolean) => {
    setScanning(true);
    setScanMessage(deep ? "Deep scan in progress... (this may take a while)" : "Quick scan in progress...");
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deep }),
      });
      if (res.ok) {
        const data = await res.json();
        let msg = `Scan complete\nCategories: ${data.categoriesScanned}\nSeries: ${data.seriesFound}\nEpisodes: ${data.episodesFound}\nNew: ${data.newEpisodes}`;
        if (deep) {
          msg += `\nDeleted episodes: ${data.deletedEpisodes}\nDeleted series: ${data.deletedSeries}`;
        }
        alert(msg);
        onScanComplete();
      }
    } catch {
      alert("An error occurred during the scan.");
    } finally {
      setScanning(false);
    }
  };

  return (
    <>
      {scanning && <LoadingOverlay message={scanMessage} />}
      <header className="sticky top-0 z-50 bg-[var(--bg-secondary)] border-b border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <h1 className="text-xl font-bold flex-shrink-0">OTT Cloud</h1>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearch(searchQuery);
            }}
            className="flex-1 max-w-md mx-4"
          >
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value === "") onSearch("");
                }}
                placeholder="Search..."
                className="w-full px-3 py-1.5 pl-9 text-sm bg-[var(--bg-card)] rounded-lg border border-white/10 focus:border-[var(--accent)] focus:outline-none transition-colors"
              />
              <svg
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </form>

          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              onClick={() => handleScan(false)}
              disabled={scanning}
              className="px-3 py-1.5 text-sm bg-[var(--bg-card)] hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
            >
              Scan
            </button>
            <button
              onClick={() => handleScan(true)}
              disabled={scanning}
              className="px-3 py-1.5 text-sm bg-[var(--bg-card)] hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
            >
              Deep Scan
            </button>
            <span className="text-sm text-[var(--text-secondary)]">
              {nickname}
            </span>
            <button
              onClick={() => signOut()}
              className="px-3 py-1.5 text-sm bg-[var(--bg-card)] hover:bg-white/10 rounded-lg transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
