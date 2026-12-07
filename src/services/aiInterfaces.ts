import type { AutoLayoutResult, AutoLayoutScheme } from '@/engine/layout';
import type { CompiledBoardPrompt } from '@/engine/promptBuilder';
import type { Board } from '@/schemas/board';
import type { Asset, Project, Theme } from '@/schemas/project';

export type AIServiceMode = 'local-simulation' | 'remote-api';

export interface RecommendedModulePlan {
  definitionId: string;
  name: string;
  category: string;
  reason: string;
  recommended: boolean;
  boardRole?: string;
}

export interface PlannedPaletteItem {
  hex: string;
  name: string;
  cmyk: string;
  usage: string;
  ratioPct: number;
}

export interface SeriesBoardPlanItem {
  title: string;
  role: string;
  scheme: AutoLayoutScheme;
  moduleIds: string[];
}

export interface ContentPlanResult {
  mode: AIServiceMode;
  providerLabel: string;
  topic: string;
  characterName: string;
  englishName: string;
  identity: string;
  storyText: string;
  designNoteText: string;
  conceptText: string;
  positioningSummary: string;
  suggestedPalette: PlannedPaletteItem[];
  recommendedModules: RecommendedModulePlan[];
  seriesPlan: SeriesBoardPlanItem[];
}

export interface StyleAnalysisResult {
  mode: AIServiceMode;
  providerLabel: string;
  dominantColor: string;
  backgroundColor: string;
  accentColor: string;
  secondaryColor: string;
  textColor: string;
  fontStyleSummary: string;
  titleStyleSummary: string;
  layoutSummary: string;
  imageRatioSummary: string;
  whitespaceRatio: number;
  decorationSummary: string;
  suggestedTheme: Theme;
}

export interface IAIPlannerService {
  readonly mode: AIServiceMode;
  readonly providerLabel: string;
  planFromTopic(topic: string): Promise<ContentPlanResult>;
}

export interface IAILayoutService {
  readonly mode: AIServiceMode;
  readonly providerLabel: string;
  generateLayout(
    board: Board,
    scheme: AutoLayoutScheme,
    focusModuleId?: string,
  ): Promise<AutoLayoutResult>;
}

export interface IAIStyleAnalyzerService {
  readonly mode: AIServiceMode;
  readonly providerLabel: string;
  analyzeReferenceBoard(imageDataUrl: string, fileName?: string): Promise<StyleAnalysisResult>;
}

export interface IAIPromptService {
  readonly mode: AIServiceMode;
  readonly providerLabel: string;
  compileBoardPrompt(project: Project, board: Board, assets?: Asset[]): CompiledBoardPrompt;
}
