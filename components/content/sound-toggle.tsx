"use client";

import { Volume2, VolumeX } from "lucide-react";

export function SoundToggle({
  muted,
  onChange,
}: {
  muted: boolean;
  onChange: (muted: boolean) => void;
}) {
  const Icon = muted ? VolumeX : Volume2;
  return (
    <button
      type="button"
      aria-label="소리"
      aria-pressed={!muted}
      onClick={() => onChange(!muted)}
      className="flex size-11 items-center justify-center rounded-control hover:bg-white/10"
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}
