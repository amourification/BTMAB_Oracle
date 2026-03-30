import { Candle, OracleScore } from '../../types';
import { geminiService } from '../../services/geminiService';

export class SentimentOracle {
  static async analyze(symbol: string): Promise<OracleScore> {
    try {
      const query = `Analyze the current global geopolitical sentiment and market news for ${symbol}. Consider wars, elections, and major economic shifts. Provide a sentiment score from -1 to 1 and a brief explanation.`;
      const result = await geminiService.searchMarket(query);
      
      let score = 0;
      if (result.text.toLowerCase().includes("bullish") || result.text.toLowerCase().includes("positive")) score = 0.5;
      if (result.text.toLowerCase().includes("bearish") || result.text.toLowerCase().includes("negative")) score = -0.5;
      if (result.text.toLowerCase().includes("volatile") || result.text.toLowerCase().includes("uncertain")) score *= 0.5;

      return {
        score,
        confidence: 0.8,
        explanation: result.text.slice(0, 200) + "..."
      };
    } catch (e) {
      return { score: 0, confidence: 0, explanation: "Sentiment engine offline." };
    }
  }
}
