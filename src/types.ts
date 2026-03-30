export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OracleScore {
  score: number;
  confidence: number;
  explanation: string;
}

export interface AnalysisResult {
  action: 'LONG' | 'SHORT' | 'HOLD';
  confidence: number;
  explanation: string;
  score: number;
  price: number;
  oracles: {
    technical: OracleScore;
    temporal: OracleScore;
    esoteric: OracleScore;
    macro: OracleScore;
    classical: OracleScore;
    equations: OracleScore;
    rlApprentice: OracleScore;
    sentiment?: OracleScore;
    macroCorrelation?: OracleScore;
  };
  stressTest?: {
    survivalProbability: number;
    maxDrawdownScenario: number;
    riskOfRuin: number;
  };
  tradePlan?: {
    entry: number;
    sl: number;
    tp1: number;
    tp2: number;
    positionSize?: number;
    riskAmount?: number;
    riskRewardRatio?: number;
  };
}

export interface GeminiAnalysis {
  text: string;
  sources?: { uri: string; title: string }[];
}

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  createdAt: any;
  subscriptionStatus?: 'free' | 'pro' | 'whale';
  isSubscribedToNewsletter?: boolean;
}

export interface WatchlistItem {
  uid: string;
  symbol: string;
  addedAt: any;
}
