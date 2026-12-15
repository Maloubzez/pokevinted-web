export type CardStatus = "pending" | "analyzing" | "done" | "error";

export type AnalysisConfidence = "high" | "medium" | "low";

export interface AnalyzedCardData {
  cardName: string;
  series: string;
  block: string;
  confidence: AnalysisConfidence;
}

export interface PokeVintedSettings {
  footerKeywords: string;
  hashtagPrefix: string;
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
  isTitleEdited: boolean;
  isDescriptionEdited: boolean;
  titleCopied: boolean;
  descriptionCopied: boolean;
}

export interface AnalyzeApiSuccessResponse {
  cardName: string;
  series: string;
  block: string;
  confidence: AnalysisConfidence;
}

export interface AnalyzeApiErrorResponse {
  error: string;
}
