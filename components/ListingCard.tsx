"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Clock,
  Copy,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  ZoomIn,
} from "lucide-react";
import { formatFileSize } from "@/lib/image-compression";
import type { CardItem } from "@/lib/types";

interface ListingCardProps {
  card: CardItem;
  index: number;
  onZoom: (card: CardItem) => void;
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
  onResetTemplate: (id: string) => void;
  onUpdateTitle: (id: string, value: string) => void;
  onUpdateDescription: (id: string, value: string) => void;
  onMarkTitleCopied: (id: string) => void;
  onMarkDescriptionCopied: (id: string) => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ListingCard({
  card,
  index,
  onZoom,
  onRetry,
  onRemove,
  onResetTemplate,
  onUpdateTitle,
  onUpdateDescription,
  onMarkTitleCopied,
  onMarkDescriptionCopied,
}: ListingCardProps) {
  const [titleJustCopied, setTitleJustCopied] = useState(false);
  const [descJustCopied, setDescJustCopied] = useState(false);
  const titleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const descTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
      if (descTimerRef.current) clearTimeout(descTimerRef.current);
    };
  }, []);

  const handleCopyTitle = async () => {
    if (!card.title.trim()) return;
    const ok = await copyTextToClipboard(card.title);
    if (!ok) return;
    onMarkTitleCopied(card.id);
    setTitleJustCopied(true);
    if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
    titleTimerRef.current = setTimeout(() => setTitleJustCopied(false), 1800);
  };

  const handleCopyDescription = async () => {
    if (!card.description.trim()) return;
    const ok = await copyTextToClipboard(card.description);
    if (!ok) return;
    onMarkDescriptionCopied(card.id);
    setDescJustCopied(true);
    if (descTimerRef.current) clearTimeout(descTimerRef.current);
    descTimerRef.current = setTimeout(() => setDescJustCopied(false), 1800);
  };

  const isFullyCopied =
    card.status === "done" && card.titleCopied && card.descriptionCopied;

  const formattedIndex = String(index + 1).padStart(2, "0");

  return (
    <article
      id={`listing-card-${card.id}`}
      className={`pv-surface rounded-2xl p-4 sm:p-5 transition-opacity ${
        isFullyCopied ? "opacity-75 hover:opacity-100" : ""
      }`}
    >
      <div className="flex flex-col md:flex-row gap-4 sm:gap-5">
        {/* Left column: clickable thumbnail + file metadata */}
        <div className="flex flex-row md:flex-col items-start gap-3.5 md:w-44 lg:w-48 shrink-0">
          <button
            type="button"
            onClick={() => onZoom(card)}
            aria-label={`Agrandir la photo ${card.fileName}`}
            className="group relative w-24 sm:w-28 md:w-full aspect-[3/4] shrink-0 overflow-hidden rounded-xl bg-[#0b0e14] border border-white/[0.1] cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-teal-500/70"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={card.previewUrl}
              alt={card.title || card.fileName}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-gradient-to-t from-black/80 via-black/40 to-transparent py-2 text-[11px] font-medium text-white opacity-90 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
              <ZoomIn className="h-3.5 w-3.5" />
              Zoomer
            </span>
          </button>

          <div className="flex-1 min-w-0 md:w-full space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-slate-400">
                #{formattedIndex}
              </span>
              <StatusBadge status={card.status} />
            </div>

            <p
              title={card.fileName}
              className="text-xs text-slate-300 truncate font-medium"
            >
              {card.fileName}
            </p>
            <p className="text-[11px] font-mono text-slate-500">
              {formatFileSize(card.fileSizeBytes)}
            </p>

            {isFullyCopied && (
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/12 border border-teal-500/20 px-2.5 py-1 text-[11px] font-semibold text-teal-300">
                <CheckCheck className="h-3.5 w-3.5" />
                Annonce copiée (2/2)
              </div>
            )}

            {card.status === "done" && card.analysis?.confidence === "low" && (
              <div className="inline-flex items-start gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 text-[11px] text-amber-300 leading-snug">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>Photo peu nette : vérifiez le nom et la série.</span>
              </div>
            )}
          </div>
        </div>

        {/* Right column: listing editor or status state */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
          {/* Card top utility bar */}
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
            <div className="min-w-0">
              {card.analysis ? (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                  <span className="inline-flex items-center rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-200">
                    {card.analysis.language || "FR"}
                  </span>
                  {card.analysis.cardNumber && (
                    <span className="font-mono text-slate-300">
                      {card.analysis.cardNumber}
                    </span>
                  )}
                  <span className="truncate">
                    Bloc{" "}
                    <span className="font-medium text-slate-200">
                      {card.analysis.block}
                    </span>
                  </span>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  {card.status === "pending" && "En attente dans la file"}
                  {card.status === "analyzing" &&
                    "Compression et analyse Gemini en cours…"}
                  {card.status === "error" && "Analyse interrompue"}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {card.status === "done" &&
                (card.isTitleEdited || card.isDescriptionEdited) && (
                  <button
                    type="button"
                    onClick={() => onResetTemplate(card.id)}
                    title="Réappliquer le format automatique"
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Modèle auto</span>
                  </button>
                )}

              {card.status === "done" && (
                <button
                  type="button"
                  onClick={() => onRetry(card.id)}
                  title="Réanalyser cette photo"
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Réanalyser</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onRemove(card.id)}
                disabled={card.status === "analyzing"}
                title="Retirer cette carte"
                aria-label={`Retirer ${card.fileName}`}
                className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Pending state */}
          {card.status === "pending" && (
            <div className="flex flex-1 flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#0b0e14]/80 border border-white/[0.06] px-4 py-5">
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-200">
                  Prête pour l&apos;analyse
                </p>
                <p className="text-xs text-slate-400">
                  Cliquez sur « Lancer l&apos;analyse du lot » ci-dessus ou lancez
                  uniquement cette carte.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRetry(card.id)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current text-teal-400" />
                Analyser cette carte
              </button>
            </div>
          )}

          {/* Analyzing state */}
          {card.status === "analyzing" && (
            <div className="flex-1 space-y-3 py-1">
              <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                Identification de la carte, série et bloc en cours…
              </div>
              <div className="space-y-2.5 animate-pulse">
                <div className="h-10 w-full rounded-xl bg-white/[0.05]" />
                <div className="h-36 w-full rounded-xl bg-white/[0.04]" />
              </div>
            </div>
          )}

          {/* Error state */}
          {card.status === "error" && (
            <div className="flex flex-1 flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-rose-500/[0.08] border border-rose-500/20 px-4 py-4">
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-semibold text-rose-200">
                  Échec de l&apos;analyse
                </p>
                <p className="text-xs text-rose-300/90 leading-relaxed break-words">
                  {card.errorMessage ||
                    "Une erreur est survenue lors de l'analyse de cette image."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRetry(card.id)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 px-4 py-2.5 text-xs font-semibold text-rose-100 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Réessayer
              </button>
            </div>
          )}

          {/* Done state: editable Title + Description + Copy buttons */}
          {card.status === "done" && (
            <div className="space-y-4">
              {/* Title block */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`title-input-${card.id}`}
                      className="text-xs font-semibold uppercase tracking-wider text-slate-400"
                    >
                      Titre Vinted
                    </label>
                    {card.titleCopied && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-0.5 text-[11px] font-semibold text-teal-300">
                        <Check className="h-3 w-3" />
                        Déjà copié
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyTitle}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      titleJustCopied
                        ? "bg-teal-500 text-slate-950"
                        : card.titleCopied
                          ? "bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 border border-white/[0.08]"
                          : "bg-teal-600 hover:bg-teal-500 text-white"
                    }`}
                  >
                    {titleJustCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copié !
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copier le titre
                      </>
                    )}
                  </button>
                </div>

                <input
                  id={`title-input-${card.id}`}
                  type="text"
                  value={card.title}
                  onChange={(e) => onUpdateTitle(card.id, e.target.value)}
                  className="pv-input w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-100"
                />
              </div>

              {/* Description block */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`desc-input-${card.id}`}
                      className="text-xs font-semibold uppercase tracking-wider text-slate-400"
                    >
                      Description complète
                    </label>
                    {card.descriptionCopied && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-0.5 text-[11px] font-semibold text-teal-300">
                        <Check className="h-3 w-3" />
                        Déjà copié
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyDescription}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      descJustCopied
                        ? "bg-teal-500 text-slate-950"
                        : card.descriptionCopied
                          ? "bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 border border-white/[0.08]"
                          : "bg-teal-600 hover:bg-teal-500 text-white"
                    }`}
                  >
                    {descJustCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copié !
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copier la description
                      </>
                    )}
                  </button>
                </div>

                <textarea
                  id={`desc-input-${card.id}`}
                  rows={9}
                  value={card.description}
                  onChange={(e) => onUpdateDescription(card.id, e.target.value)}
                  className="pv-input w-full rounded-xl px-3.5 py-3 text-sm leading-relaxed text-slate-200 resize-y"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function StatusBadge({ status }: { status: CardItem["status"] }) {
  switch (status) {
    case "pending":
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-slate-300">
          <Clock className="h-3 w-3 text-slate-400" />
          En attente
        </span>
      );
    case "analyzing":
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
          <Loader2 className="h-3 w-3 animate-spin" />
          Analyse en cours
        </span>
      );
    case "done":
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-0.5 text-[11px] font-medium text-teal-300">
          <Check className="h-3 w-3" />
          Terminé
        </span>
      );
    case "error":
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300">
          <AlertTriangle className="h-3 w-3" />
          Erreur
        </span>
      );
  }
}
