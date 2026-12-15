"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Layers, Sparkles } from "lucide-react";
import { compressImageForAnalysis } from "@/lib/image-compression";
import {
  buildVintedDescription,
  buildVintedTitle,
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
} from "@/lib/listing-formatter";
import type {
  AnalyzeApiErrorResponse,
  AnalyzeApiSuccessResponse,
  CardItem,
  PokeVintedSettings,
} from "@/lib/types";
import { ImageLightbox } from "./ImageLightbox";
import { ListingCard } from "./ListingCard";
import { SettingsPanel } from "./SettingsPanel";
import { UploadZone } from "./UploadZone";

const MAX_CONCURRENT_REQUESTS = 1;

type FilterMode = "all" | "to_post" | "copied" | "errors";

const settingsListeners = new Set<() => void>();
let cachedRawSettings: string | null = null;
let cachedParsedSettings: PokeVintedSettings = DEFAULT_SETTINGS;

function subscribeSettings(listener: () => void): () => void {
  settingsListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === SETTINGS_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    settingsListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getSettingsSnapshot(): PokeVintedSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw === cachedRawSettings) {
      return cachedParsedSettings;
    }
    cachedRawSettings = raw;
    if (!raw) {
      cachedParsedSettings = DEFAULT_SETTINGS;
      return cachedParsedSettings;
    }
    const parsed = JSON.parse(raw) as Partial<PokeVintedSettings> & {
      hashtagPrefix?: string;
    };
    cachedParsedSettings = {
      footerKeywords:
        typeof parsed.footerKeywords === "string"
          ? parsed.footerKeywords
          : DEFAULT_SETTINGS.footerKeywords,
      blockHashtagPrefix:
        typeof parsed.blockHashtagPrefix === "string"
          ? parsed.blockHashtagPrefix
          : typeof parsed.hashtagPrefix === "string"
            ? parsed.hashtagPrefix
            : DEFAULT_SETTINGS.blockHashtagPrefix,
      seriesHashtagPrefix:
        typeof parsed.seriesHashtagPrefix === "string"
          ? parsed.seriesHashtagPrefix
          : DEFAULT_SETTINGS.seriesHashtagPrefix,
    };
    return cachedParsedSettings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function getServerSettingsSnapshot(): PokeVintedSettings {
  return DEFAULT_SETTINGS;
}

function persistSettings(next: PokeVintedSettings): void {
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, serialized);
    cachedRawSettings = serialized;
    cachedParsedSettings = next;
  } catch {
    cachedParsedSettings = next;
  }
  for (const listener of settingsListeners) {
    listener();
  }
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `card-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function PokeVintedApp() {
  const settings = useSyncExternalStore(
    subscribeSettings,
    getSettingsSnapshot,
    getServerSettingsSnapshot
  );
  const [cards, setCards] = useState<CardItem[]>([]);
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [zoomedCard, setZoomedCard] = useState<CardItem | null>(null);

  const settingsRef = useRef<PokeVintedSettings>(settings);
  const cardsRef = useRef<CardItem[]>(cards);
  const queueRef = useRef<string[]>([]);
  const activeWorkersRef = useRef(0);
  const runGenerationRef = useRef(0);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  // Cleanup preview object URLs on unmount
  useEffect(() => {
    return () => {
      for (const card of cardsRef.current) {
        URL.revokeObjectURL(card.previewUrl);
      }
    };
  }, []);

  const handleSettingsChange = useCallback((nextSettings: PokeVintedSettings) => {
    persistSettings(nextSettings);
    settingsRef.current = nextSettings;
    // Automatically propagate updated settings to analyzed cards not manually edited
    setCards((prev) =>
      prev.map((card) => {
        if (card.status !== "done" || !card.analysis || card.isDescriptionEdited) {
          return card;
        }
        return {
          ...card,
          description: buildVintedDescription(card.analysis, nextSettings),
        };
      })
    );
  }, []);

  const handleFilesSelected = useCallback((fileList: FileList | File[]) => {
    const incomingFiles = Array.from(fileList).filter((file) =>
      file.type.startsWith("image/")
    );
    if (incomingFiles.length === 0) return;

    const newCards: CardItem[] = incomingFiles.map((file) => ({
      id: generateId(),
      file,
      fileName: file.name,
      fileSizeBytes: file.size,
      previewUrl: URL.createObjectURL(file),
      status: "pending",
      title: "",
      description: "",
      isTitleEdited: false,
      isDescriptionEdited: false,
      titleCopied: false,
      descriptionCopied: false,
    }));

    setCards((prev) => [...prev, ...newCards]);
  }, []);

  const processSingleCard = useCallback(async (cardId: string, generation: number) => {
    const target = cardsRef.current.find((c) => c.id === cardId);
    if (!target) return;

    setCards((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? { ...c, status: "analyzing", errorMessage: undefined }
          : c
      )
    );

    try {
      const compressed = await compressImageForAnalysis(target.file);

      // Abort state update if user cleared all cards during compression
      if (runGenerationRef.current !== generation) return;

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.base64Data,
          mimeType: compressed.mimeType,
        }),
      });

      if (runGenerationRef.current !== generation) return;

      let payload: AnalyzeApiSuccessResponse | AnalyzeApiErrorResponse;
      try {
        payload = (await response.json()) as
          | AnalyzeApiSuccessResponse
          | AnalyzeApiErrorResponse;
      } catch {
        throw new Error(
          `Réponse serveur invalide (code ${response.status}). Veuillez réessayer.`
        );
      }

      if (!response.ok || "error" in payload) {
        const message =
          "error" in payload && payload.error
            ? payload.error
            : `Erreur serveur (${response.status}).`;
        throw new Error(message);
      }

      const currentSettings = settingsRef.current;
      const generatedTitle = buildVintedTitle(payload);
      const generatedDescription = buildVintedDescription(
        payload,
        currentSettings
      );

      setCards((prev) =>
        prev.map((c) =>
          c.id === cardId
            ? {
                ...c,
                status: "done",
                errorMessage: undefined,
                analysis: payload,
                title: generatedTitle,
                description: generatedDescription,
                isTitleEdited: false,
                isDescriptionEdited: false,
              }
            : c
        )
      );
    } catch (error: unknown) {
      if (runGenerationRef.current !== generation) return;
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Impossible d'analyser cette photo.";

      setCards((prev) =>
        prev.map((c) =>
          c.id === cardId
            ? {
                ...c,
                status: "error",
                errorMessage,
              }
            : c
        )
      );
    }
  }, []);

  const pumpQueue = useCallback(() => {
    const generation = runGenerationRef.current;

    const runWorker = async () => {
      while (runGenerationRef.current === generation) {
        const nextId = queueRef.current.shift();
        if (!nextId) break;
        await processSingleCard(nextId, generation);
      }
    };

    const workersToSpawn = Math.min(
      MAX_CONCURRENT_REQUESTS - activeWorkersRef.current,
      queueRef.current.length
    );

    for (let i = 0; i < workersToSpawn; i += 1) {
      activeWorkersRef.current += 1;
      void runWorker().finally(() => {
        activeWorkersRef.current = Math.max(0, activeWorkersRef.current - 1);
      });
    }
  }, [processSingleCard]);

  const enqueueCardIds = useCallback(
    (ids: string[]) => {
      const existingInQueue = new Set(queueRef.current);
      for (const id of ids) {
        if (!existingInQueue.has(id)) {
          queueRef.current.push(id);
          existingInQueue.add(id);
        }
      }
      pumpQueue();
    },
    [pumpQueue]
  );

  const handleStartBatch = useCallback(() => {
    const pendingIds = cardsRef.current
      .filter((card) => card.status === "pending")
      .map((card) => card.id);
    if (pendingIds.length === 0) return;
    enqueueCardIds(pendingIds);
  }, [enqueueCardIds]);

  const handleRetryCard = useCallback(
    (id: string) => {
      setCards((prev) =>
        prev.map((card) =>
          card.id === id
            ? { ...card, status: "pending", errorMessage: undefined }
            : card
        )
      );
      enqueueCardIds([id]);
    },
    [enqueueCardIds]
  );

  const handleRetryAllErrors = useCallback(() => {
    const errorIds = cardsRef.current
      .filter((card) => card.status === "error")
      .map((card) => card.id);
    if (errorIds.length === 0) return;

    const errorIdSet = new Set(errorIds);
    setCards((prev) =>
      prev.map((card) =>
        errorIdSet.has(card.id)
          ? { ...card, status: "pending", errorMessage: undefined }
          : card
      )
    );
    enqueueCardIds(errorIds);
  }, [enqueueCardIds]);

  const handleRemoveCard = useCallback((id: string) => {
    queueRef.current = queueRef.current.filter((queuedId) => queuedId !== id);
    setCards((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((c) => c.id !== id);
    });
    setZoomedCard((prev) => (prev?.id === id ? null : prev));
  }, []);

  const handleClearAll = useCallback(() => {
    runGenerationRef.current += 1;
    queueRef.current = [];
    activeWorkersRef.current = 0;

    setCards((prev) => {
      for (const card of prev) {
        URL.revokeObjectURL(card.previewUrl);
      }
      return [];
    });
    setZoomedCard(null);
    setFilterMode("all");
  }, []);

  const handleResetTemplate = useCallback((id: string) => {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== id || !card.analysis) return card;
        return {
          ...card,
          title: buildVintedTitle(card.analysis),
          description: buildVintedDescription(card.analysis, settingsRef.current),
          isTitleEdited: false,
          isDescriptionEdited: false,
        };
      })
    );
  }, []);

  const handleUpdateTitle = useCallback((id: string, value: string) => {
    setCards((prev) =>
      prev.map((card) =>
        card.id === id ? { ...card, title: value, isTitleEdited: true } : card
      )
    );
  }, []);

  const handleUpdateDescription = useCallback((id: string, value: string) => {
    setCards((prev) =>
      prev.map((card) =>
        card.id === id
          ? { ...card, description: value, isDescriptionEdited: true }
          : card
      )
    );
  }, []);

  const handleMarkTitleCopied = useCallback((id: string) => {
    setCards((prev) =>
      prev.map((card) =>
        card.id === id ? { ...card, titleCopied: true } : card
      )
    );
  }, []);

  const handleMarkDescriptionCopied = useCallback((id: string) => {
    setCards((prev) =>
      prev.map((card) =>
        card.id === id ? { ...card, descriptionCopied: true } : card
      )
    );
  }, []);

  const stats = useMemo(() => {
    let analyzed = 0;
    let pending = 0;
    let analyzing = 0;
    let errors = 0;
    let copiedComplete = 0;
    let toPost = 0;

    for (const card of cards) {
      if (card.status === "done") {
        analyzed += 1;
        if (card.titleCopied && card.descriptionCopied) {
          copiedComplete += 1;
        } else {
          toPost += 1;
        }
      } else if (card.status === "pending") {
        pending += 1;
      } else if (card.status === "analyzing") {
        analyzing += 1;
      } else if (card.status === "error") {
        errors += 1;
      }
    }

    return {
      total: cards.length,
      analyzed,
      pending,
      analyzing,
      errors,
      copiedComplete,
      toPost,
      isBatchRunning: analyzing > 0,
    };
  }, [cards]);

  const filteredCards = useMemo(() => {
    switch (filterMode) {
      case "to_post":
        return cards.filter(
          (c) =>
            c.status !== "done" || !(c.titleCopied && c.descriptionCopied)
        );
      case "copied":
        return cards.filter(
          (c) => c.status === "done" && c.titleCopied && c.descriptionCopied
        );
      case "errors":
        return cards.filter((c) => c.status === "error");
      default:
        return cards;
    }
  }, [cards, filterMode]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Compact sticky top header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#090b0f]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 border border-teal-400/25 text-teal-300">
              <Layers className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-50 leading-tight">
                PokéVinted
              </h1>
              <p className="text-xs text-slate-400 truncate">
                Générateur d&apos;annonces Pokémon par lot
                <span className="hidden sm:inline"> · Gemini Flash</span>
              </p>
            </div>
          </div>

          {stats.total > 0 && (
            <div className="hidden sm:flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/[0.07] px-3 py-1.5 text-xs font-mono text-slate-300">
              <span className="text-teal-300 font-semibold">
                {stats.copiedComplete}
              </span>
              <span className="text-slate-500">/</span>
              <span>{stats.total}</span>
              <span className="font-sans text-slate-400 ml-0.5">copiées</span>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6 sm:py-7 space-y-5">
        <SettingsPanel
          settings={settings}
          onChange={handleSettingsChange}
        />

        <UploadZone
          totalCount={stats.total}
          analyzedCount={stats.analyzed}
          pendingCount={stats.pending}
          analyzingCount={stats.analyzing}
          errorCount={stats.errors}
          copiedCompleteCount={stats.copiedComplete}
          isBatchRunning={stats.isBatchRunning}
          onFilesSelected={handleFilesSelected}
          onStartBatch={handleStartBatch}
          onRetryAllErrors={handleRetryAllErrors}
          onClearAll={handleClearAll}
        />

        {/* Listings section */}
        {stats.total > 0 ? (
          <section aria-label="Annonces générées" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <span>Fiches annonces</span>
                <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-xs text-slate-300">
                  {filteredCards.length}
                </span>
              </h2>

              <div
                role="tablist"
                aria-label="Filtrer les fiches"
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                <FilterChip
                  active={filterMode === "all"}
                  onClick={() => setFilterMode("all")}
                  label="Toutes"
                  count={stats.total}
                />
                <FilterChip
                  active={filterMode === "to_post"}
                  onClick={() => setFilterMode("to_post")}
                  label="À poster"
                  count={stats.total - stats.copiedComplete}
                />
                <FilterChip
                  active={filterMode === "copied"}
                  onClick={() => setFilterMode("copied")}
                  label="Copiées"
                  count={stats.copiedComplete}
                />
                {stats.errors > 0 && (
                  <FilterChip
                    active={filterMode === "errors"}
                    onClick={() => setFilterMode("errors")}
                    label="Erreurs"
                    count={stats.errors}
                  />
                )}
              </div>
            </div>

            {filteredCards.length > 0 ? (
              <div className="space-y-4">
                {filteredCards.map((card) => {
                  const originalIndex = cards.findIndex((c) => c.id === card.id);
                  return (
                    <ListingCard
                      key={card.id}
                      card={card}
                      index={originalIndex}
                      onZoom={setZoomedCard}
                      onRetry={handleRetryCard}
                      onRemove={handleRemoveCard}
                      onResetTemplate={handleResetTemplate}
                      onUpdateTitle={handleUpdateTitle}
                      onUpdateDescription={handleUpdateDescription}
                      onMarkTitleCopied={handleMarkTitleCopied}
                      onMarkDescriptionCopied={handleMarkDescriptionCopied}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="pv-surface rounded-2xl px-6 py-10 text-center">
                <p className="text-sm text-slate-400">
                  Aucune carte dans ce filtre.
                </p>
              </div>
            )}
          </section>
        ) : (
          <section
            aria-label="Guide rapide"
            className="rounded-2xl border border-white/[0.06] bg-white/[0.015] px-5 py-6 text-center"
          >
            <div className="mx-auto max-w-lg space-y-2">
              <Sparkles className="mx-auto h-5 w-5 text-amber-400/80" />
              <p className="text-sm font-medium text-slate-200">
                Prêt pour votre prochain lot Vinted
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Importez vos photos ci-dessus, lancez l&apos;analyse automatique (une
                carte à la fois pour préserver vos quotas), puis enchaînez « Copier
                le titre » et « Copier la description » grâce aux badges « Déjà
                copié ».
              </p>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-white/[0.05] py-5 text-center text-xs text-slate-500">
        PokéVinted · Analyse côté serveur sécurisée via Gemini Flash (sélection automatique)
      </footer>

      <ImageLightbox
        imageUrl={zoomedCard?.previewUrl ?? null}
        caption={zoomedCard?.title || zoomedCard?.fileName}
        subcaption={
          zoomedCard?.analysis ? `Bloc : ${zoomedCard.analysis.block}` : undefined
        }
        onClose={() => setZoomedCard(null)}
      />
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
        active
          ? "bg-teal-500/15 text-teal-200 border border-teal-500/30"
          : "bg-white/[0.04] text-slate-400 hover:bg-white/[0.08] hover:text-slate-200 border border-white/[0.06]"
      }`}
    >
      <span>{label}</span>
      <span className="font-mono text-[11px] opacity-80">{count}</span>
    </button>
  );
}
