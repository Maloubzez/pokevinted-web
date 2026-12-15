"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Hash,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import {
  buildCustomHashtags,
  DEFAULT_SETTINGS,
} from "@/lib/listing-formatter";
import type { PokeVintedSettings } from "@/lib/types";

interface SettingsPanelProps {
  settings: PokeVintedSettings;
  onChange: (next: PokeVintedSettings) => void;
}

export function SettingsPanel({
  settings,
  onChange,
}: SettingsPanelProps) {
  const [isOpen, setIsOpen] = useState(true);

  const previewHashtags = buildCustomHashtags(
    "Coffre des Dragons",
    "Noir & Blanc",
    settings.hashtagPrefix
  );

  const isDefault =
    settings.footerKeywords === DEFAULT_SETTINGS.footerKeywords &&
    settings.hashtagPrefix === DEFAULT_SETTINGS.hashtagPrefix;

  return (
    <section
      aria-label="Configuration rapide des annonces"
      className="pv-surface rounded-2xl overflow-hidden"
    >
      <button
        type="button"
        id="settings-toggle-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-teal-400">
            <SlidersHorizontal className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-slate-100">
                Configuration rapide
              </h2>
              <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/10 px-2 py-0.5 text-[11px] font-medium text-teal-300">
                <Check className="h-3 w-3" />
                Sauvegardé automatiquement
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              Préfixe{" "}
              <span className="font-mono text-slate-300">
                #{settings.hashtagPrefix || "—"}
              </span>{" "}
              · Appliqué en direct
            </p>
          </div>
        </div>

        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-slate-200">
          {isOpen ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-white/[0.06] px-4 py-4 sm:px-5 sm:py-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 space-y-1.5">
              <label
                htmlFor="hashtag-prefix-input"
                className="block text-xs font-medium text-slate-300"
              >
                Préfixe hashtag
              </label>
              <div className="relative">
                <Hash className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                  id="hashtag-prefix-input"
                  type="text"
                  value={settings.hashtagPrefix}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      hashtagPrefix: e.target.value,
                    })
                  }
                  placeholder="kelian08"
                  autoComplete="off"
                  spellCheck={false}
                  className="pv-input w-full rounded-xl pl-9 pr-3 py-2.5 text-sm font-mono"
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400 leading-relaxed">
                <span>Aperçu :</span>
                {(previewHashtags || "#coffredesdragons #noiretblanc")
                  .split(" ")
                  .map((tag) => (
                    <span
                      key={tag}
                      className="font-mono text-teal-300/90 whitespace-nowrap"
                    >
                      {tag}
                    </span>
                  ))}
              </div>
            </div>

            <div className="lg:col-span-8 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="footer-keywords-input"
                  className="block text-xs font-medium text-slate-300"
                >
                  Phrase / mots-clés de fin d&apos;annonce (identique partout)
                </label>
                {!isDefault && (
                  <button
                    type="button"
                    id="settings-reset-btn"
                    onClick={() => onChange(DEFAULT_SETTINGS)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Réinitialiser
                  </button>
                )}
              </div>
              <textarea
                id="footer-keywords-input"
                rows={4}
                value={settings.footerKeywords}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    footerKeywords: e.target.value,
                  })
                }
                placeholder="Carte Pokémon officielle française, envoi rapide et soigné..."
                className="pv-input w-full rounded-xl px-3.5 py-2.5 text-sm leading-relaxed resize-y"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
