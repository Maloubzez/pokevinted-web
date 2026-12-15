"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

interface ImageLightboxProps {
  imageUrl: string | null;
  caption?: string;
  subcaption?: string;
  onClose: () => void;
}

export function ImageLightbox({
  imageUrl,
  caption,
  subcaption,
  onClose,
}: ImageLightboxProps) {
  useEffect(() => {
    if (!imageUrl) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [imageUrl, onClose]);

  if (!imageUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={caption || "Aperçu agrandi de la carte Pokémon"}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col items-center max-w-3xl w-full max-h-[92vh]"
      >
        <button
          type="button"
          id="lightbox-close-btn"
          onClick={onClose}
          aria-label="Fermer l'aperçu"
          className="absolute -top-2 -right-2 sm:top-2 sm:right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#11151d]/95 border border-white/15 text-slate-200 hover:bg-white/15 transition-colors cursor-pointer shadow-lg"
        >
          <X className="h-5 w-5" />
        </button>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={caption || "Photo de carte Pokémon agrandie"}
          className="max-h-[80vh] w-auto max-w-full rounded-2xl object-contain border border-white/10 shadow-2xl bg-[#0b0e14]"
        />

        {(caption || subcaption) && (
          <div className="mt-3 text-center px-3">
            {caption && (
              <p className="text-sm font-semibold text-slate-100">{caption}</p>
            )}
            {subcaption && (
              <p className="text-xs text-slate-400 mt-0.5">{subcaption}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
