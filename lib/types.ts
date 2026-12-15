export type CardStatus = "pending" | "analyzing" | "done" | "error";

export type AnalysisConfidence = "high" | "medium" | "low";

export interface AnalyzedCardData {
  cardName: string;
  originalCardName: string;
  cardNumber: string;
  series: string;
  originalSeries: string;
  block: string;
  language: string;
  confidence: AnalysisConfidence;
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

export interface AnalyzeApiSuccessResponse {
  cardName: string;
  originalCardName: string;
  cardNumber: string;
  series: string;
  originalSeries: string;
  block: string;
  language: string;
  confidence: AnalysisConfidence;
}

export interface AnalyzeApiErrorResponse {
  error: string;
}
