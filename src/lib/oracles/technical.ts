import { Candle, OracleScore } from '../../types';
import { RSI, EMA } from 'technicalindicators';

export class TechnicalOracle {
  static analyze(data: Candle[]): OracleScore {
    const closes = data.map(d => d.close);
    const rsiValues = RSI.calculate({ values: closes, period: 14 });
    const lastRSI = rsiValues[rsiValues.length - 1];
    const ema50Values = EMA.calculate({ values: closes, period: 50 });
    const lastEMA50 = ema50Values[ema50Values.length - 1];

    const recentData = data.slice(-100);
    const recentHigh = Math.max(...recentData.map(d => d.high));
    const recentLow = Math.min(...recentData.map(d => d.low));
    const diff = recentHigh - recentLow;
    const fib618 = recentLow + diff * 0.618;
    const lastClose = closes[closes.length - 1];

    let score = 0;
    let explanation = "";

    if (lastClose > lastEMA50) {
      score += 0.3;
      explanation += "Above EMA50. ";
    }
    if (lastRSI < 30) {
      score += 0.4;
      explanation += "Oversold RSI. ";
    } else if (lastRSI > 70) {
      score -= 0.4;
      explanation += "Overbought RSI. ";
    }

    if (Math.abs(lastClose - fib618) < (lastClose * 0.005)) {
      score += 0.3;
      explanation += "Near 0.618 Fib level. ";
    }

    return {
      score: Math.max(-1, Math.min(1, score)),
      confidence: 0.75,
      explanation: explanation || "Neutral technicals."
    };
  }
}
