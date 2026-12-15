export interface CompressedImageResult {
  base64Data: string;
  mimeType: "image/jpeg";
  compressedBytes: number;
  width: number;
  height: number;
}

const MAX_DIMENSION = 1600;
const INITIAL_QUALITY = 0.88;
const MIN_QUALITY = 0.6;
// Stay well below Vercel's 4.5 MB serverless body limit (base64 adds ~33% overhead)
const TARGET_MAX_BYTES = 1_500_000;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Impossible de lire le fichier image."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Échec de la compression de l'image."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Échec de la conversion de l'image."));
        return;
      }
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Erreur lors de la lecture de l'image."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Compresses and resizes an image client-side via Canvas before sending it to the API.
 * Keeps Pokémon card text, set symbols, and card numbers sharp while staying well under Vercel's 4.5 MB limit.
 */
export async function compressImageForAnalysis(
  file: File
): Promise<CompressedImageResult> {
  let sourceWidth: number;
  let sourceHeight: number;
  let drawSource: CanvasImageSource;
  let cleanup: (() => void) | undefined;

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawSource = bitmap;
      cleanup = () => bitmap.close();
    } catch {
      const img = await loadImageElement(file);
      sourceWidth = img.naturalWidth || img.width;
      sourceHeight = img.naturalHeight || img.height;
      drawSource = img;
    }
  } else {
    const img = await loadImageElement(file);
    sourceWidth = img.naturalWidth || img.width;
    sourceHeight = img.naturalHeight || img.height;
    drawSource = img;
  }

  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(sourceWidth, sourceHeight));
    const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
    const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Contexte canvas indisponible dans ce navigateur.");
    }

    // Fill dark/white neutral background in case source has transparency (PNG/WebP)
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);

    let quality = INITIAL_QUALITY;
    let blob = await canvasToBlob(canvas, quality);

    while (blob.size > TARGET_MAX_BYTES && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, Number((quality - 0.1).toFixed(2)));
      blob = await canvasToBlob(canvas, quality);
    }

    const base64Data = await blobToBase64(blob);

    return {
      base64Data,
      mimeType: "image/jpeg",
      compressedBytes: blob.size,
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    cleanup?.();
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}
