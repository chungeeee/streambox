"use client";

export default function LoadingOverlay({ message }: { message: string }) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center">
      <div className="bg-[var(--bg-secondary)] rounded-xl p-6 flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-white/20 border-t-[var(--accent)] rounded-full animate-spin" />
        <p className="text-sm">{message}</p>
      </div>
    </div>
  );
}
