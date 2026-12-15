"use client";

import { useRef, useState } from "react";
import {
  ImagePlus,
  Loader2,
  Play,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";

interface UploadZoneProps {
  totalCount: number;
  analyzedCount: number;
  pendingCount: number;
  analyzingCount: number;
  errorCount: number;
  copiedCompleteCount: number;
  isBatchRunning: boolean;
  onFilesSelected: (files: FileList | File[]) => void;
  onStartBatch: () => void;
  onRetryAllErrors: () => void;
  onClearAll: () => void;
}

export function UploadZone({
  totalCount,
  analyzedCount,
  pendingCount,
  analyzingCount,
  errorCount,
  copiedCompleteCount,
  isBatchRunning,
  onFilesSelected,
  onStartBatch,
  onRetryAllErrors,
  onClearAll,
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleOpenPicker = () => {
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = "";
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFiles = Array.from(e.dataTransfer.files).filter((file) =>
      file.type.startsWith("image/")
    );
    if (droppedFiles.length > 0) {
      onFilesSelected(droppedFiles);
    }
  };

  const progressPercent =
    totalCount > 0 ? Math.round((analyzedCount / totalCount) * 100) : 0;

  return (
    <section aria-label="Importation par lot" className="pv-surface rounded-2xl p-4 sm:p-5 space-y-4">
      <input
        ref={inputRef}
        id="batch-photo-input"
        type="file"
        multiple
        accept="image/*"
        onChange={handleInputChange}
        className="sr-only"
      />

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed transition-colors px-4 py-6 sm:px-6 sm:py-7 text-center ${
          isDragging
            ? "border-teal-400/70 bg-teal-500/[0.08]"
            : "border-white/[0.14] bg-[#0b0e14]/70 hover:border-white/[0.22]"
        }`}
      >
        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.05] text-teal-400">
            {isDragging ? (
              <Upload className="h-6 w-6" />
            ) : (
              <ImagePlus className="h-6 w-6" />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-sm sm:text-base font-semibold text-slate-100">
              {isDragging
                ? "Déposez vos photos de cartes ici"
                : "Importez plusieurs cartes Pokémon d'un coup"}
            </p>
            <p className="text-xs sm:text-sm text-slate-400">
              Glissez-déposez 10 à 30 photos ou sélectionnez depuis votre galerie.
              Compression auto avant envoi.
            </p>
          </div>

          <button
            type="button"
            id="select-photos-btn"
            onClick={handleOpenPicker}
            className="mt-1 inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.13] active:scale-[0.99] border border-white/[0.1] px-5 py-3 text-sm font-semibold text-slate-100 transition-all cursor-pointer"
          >
            <ImagePlus className="h-4 w-4 text-teal-400" />
            Sélectionner des photos (lot multiple)
          </button>
        </div>
      </div>

      {/* Action toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            id="start-batch-btn"
            onClick={onStartBatch}
            disabled={pendingCount === 0 || isBatchRunning}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:bg-white/[0.06] disabled:text-slate-500 disabled:cursor-not-allowed px-5 py-3 text-sm font-semibold text-white transition-all cursor-pointer shadow-sm"
          >
            {isBatchRunning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyse en cours ({analyzingCount})…
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                Lancer l&apos;analyse du lot
                {pendingCount > 0 && (
                  <span className="rounded-md bg-black/25 px-1.5 py-0.5 font-mono text-xs">
                    {pendingCount}
                  </span>
                )}
              </>
            )}
          </button>

          {errorCount > 0 && !isBatchRunning && (
            <button
              type="button"
              id="retry-errors-btn"
              onClick={onRetryAllErrors}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/25 px-4 py-3 text-sm font-medium text-amber-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Réessayer les erreurs ({errorCount})
            </button>
          )}
        </div>

        <button
          type="button"
          id="clear-all-btn"
          onClick={onClearAll}
          disabled={totalCount === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/[0.04] hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-40 disabled:hover:bg-white/[0.04] disabled:hover:text-slate-400 disabled:cursor-not-allowed border border-white/[0.08] px-4 py-3 text-sm font-medium text-slate-300 transition-colors cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
          Tout effacer
        </button>
      </div>

      {/* Global batch progress bar */}
      {totalCount > 0 && (
        <div
          id="batch-progress-bar"
          className="rounded-xl bg-[#0b0e14] border border-white/[0.07] px-4 py-3 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-100 font-mono">
              {analyzedCount} / {totalCount}{" "}
              {totalCount > 1 ? "cartes analysées" : "carte analysée"}
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400">
              {pendingCount > 0 && (
                <span>
                  En attente :{" "}
                  <strong className="font-mono text-slate-200">
                    {pendingCount}
                  </strong>
                </span>
              )}
              {analyzingCount > 0 && (
                <span className="text-amber-300">
                  En cours :{" "}
                  <strong className="font-mono">{analyzingCount}</strong>
                </span>
              )}
              {errorCount > 0 && (
                <span className="text-rose-400">
                  Erreurs :{" "}
                  <strong className="font-mono">{errorCount}</strong>
                </span>
              )}
              {analyzedCount > 0 && (
                <span className="text-teal-300">
                  Copiées :{" "}
                  <strong className="font-mono">
                    {copiedCompleteCount}/{analyzedCount}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-teal-500 transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
