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
  buildBlockHashtag,
  buildSeriesHashtag,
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

  const previewBlockTag =
    buildBlockHashtag("Écarlate et Violet", settings.blockHashtagPrefix) ||
    "#ecarlateetviolet";
  const previewSeriesTag =
    buildSeriesHashtag("Flammes Obsidiennes", settings.seriesHashtagPrefix) ||
    "#flammesobsidiennes";

  const isDefault =
    settings.footerKeywords === DEFAULT_SETTINGS.footerKeywords &&
    settings.blockHashtagPrefix === DEFAULT_SETTINGS.blockHashtagPrefix &&
    settings.seriesHashtagPrefix === DEFAULT_SETTINGS.seriesHashtagPrefix;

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
              Bloc{" "}
              <span className="font-mono text-slate-300">
                #{settings.blockHashtagPrefix || "—"}
              </span>{" "}
              · Série{" "}
              <span className="font-mono text-slate-300">
                #{settings.seriesHashtagPrefix || "—"}
              </span>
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
            <div className="lg:col-span-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="block-hashtag-prefix-input"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Préfixe hashtag Bloc
                  </label>
                  <div className="relative">
                    <Hash className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input
                      id="block-hashtag-prefix-input"
                      type="text"
                      value={settings.blockHashtagPrefix}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          blockHashtagPrefix: e.target.value,
                        })
                      }
                      placeholder="kelian08"
                      autoComplete="off"
                      spellCheck={false}
                      className="pv-input w-full rounded-xl pl-9 pr-3 py-2.5 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="series-hashtag-prefix-input"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Préfixe hashtag Série
                  </label>
                  <div className="relative">
                    <Hash className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input
                      id="series-hashtag-prefix-input"
                      type="text"
                      value={settings.seriesHashtagPrefix}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          seriesHashtagPrefix: e.target.value,
                        })
                      }
                      placeholder="kelian02"
                      autoComplete="off"
                      spellCheck={false}
                      className="pv-input w-full rounded-xl pl-9 pr-3 py-2.5 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#0b0e14]/70 border border-white/[0.06] px-3 py-2 text-[11px] text-slate-400 space-y-0.5">
                <p className="text-slate-500">Aperçu tri bloc / série :</p>
                <p className="font-mono text-teal-300/90 break-words">
                  {previewBlockTag}
                </p>
                <p className="font-mono text-teal-300/90 break-words">
                  {previewSeriesTag}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-1.5">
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
                placeholder="Carte Pokémon officielle, envoi rapide et soigné..."
                className="pv-input w-full rounded-xl px-3.5 py-2.5 text-sm leading-relaxed resize-y"
              />
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Les abréviations du bloc détecté (ex.{" "}
                <span className="font-mono text-slate-300">#ev #sv</span>,{" "}
                <span className="font-mono text-slate-300">#eb #swsh</span>,{" "}
                <span className="font-mono text-slate-300">#nb #bw</span>) sont
                ajoutées automatiquement à la fin.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
