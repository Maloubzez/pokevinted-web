export type CardStatus = "pending" | "analyzing" | "done" | "error";

export interface AnalyzedCardData {
  title: string;
  bloc_fr: string;
  serie_fr: string;
  rarete_fr: string;
  version_fr: string;
  foreign_sentence: string;
}

export interface CardItem {
  id: string;
  file: File;
  fileName: string;
  fileSizeBytes: number;
  previewUrl: string;
  status: CardStatus;
  errorMessage?: string;
  analysis?: AnalyzedCardData;
  title: string;
  description: string;
  titleCopied: boolean;
  descriptionCopied: boolean;
}

export type AnalyzeApiSuccessResponse = AnalyzedCardData;

export interface AnalyzeApiErrorResponse {
  error: string;
}
