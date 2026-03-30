import { Candle } from '../types';

export class ClassicalOracle {
  private df: Candle[];

  constructor(df: Candle[]) {
    this.df = [...df];
  }

  private findPeaks(data: number[], prominence: number): number[] {
    const peaks: number[] = [];
    for (let i = 1; i < data.length - 1; i++) {
      if (data[i] > data[i - 1] && data[i] > data[i + 1]) {
        // Simple prominence check
        const leftBase = data[i - 1];
        const rightBase = data[i + 1];
        if (data[i] - Math.max(leftBase, rightBase) >= prominence) {
          peaks.push(i);
        }
      }
    }
    return peaks;
  }

  private detectHeadShoulders(highsIdx: number[]): number {
    if (highsIdx.length < 3) return 0.0;
    
    // Last 3 peaks
    const last3 = highsIdx.slice(-3);
    const p1 = this.df[last3[0]].high;
    const p2 = this.df[last3[1]].high;
    const p3 = this.df[last3[2]].high;

    // Head (p2) should be higher than shoulders (p1, p3)
    if (p2 > p1 && p2 > p3) {
      // Simple neckline: average of lows between peaks
      const start = last3[0];
      const end = last3[2];
      let sumLows = 0;
      for (let i = start; i <= end; i++) {
        sumLows += this.df[i].low;
      }
      const neckline = sumLows / (end - start + 1);
      const currentPrice = this.df[this.df.length - 1].close;

      if (currentPrice < neckline) {
        return -0.55; // Bearish breakdown
      }
    }
    return 0.0;
  }

  private detectDoubleTopBottom(highsIdx: number[], lowsIdx: number[]): number {
    if (highsIdx.length >= 2) {
      const h1 = this.df[highsIdx[highsIdx.length - 2]].high;
      const h2 = this.df[highsIdx[highsIdx.length - 1]].high;
      if (Math.abs(h1 - h2) < 0.02 * h2) {
        return -0.45; // Double Top
      }
    }
    if (lowsIdx.length >= 2) {
      const l1 = this.df[lowsIdx[lowsIdx.length - 2]].low;
      const l2 = this.df[lowsIdx[lowsIdx.length - 1]].low;
      if (Math.abs(l1 - l2) < 0.02 * l2) {
        return 0.45; // Double Bottom
      }
    }
    return 0.0;
  }

  private detectRectangle(): number {
    const recent = this.df.slice(-60);
    if (recent.length < 60) return 0.0;

    const rangeHigh = Math.max(...recent.map(d => d.high));
    const rangeLow = Math.min(...recent.map(d => d.low));
    const avgClose = recent.reduce((sum, d) => sum + d.close, 0) / recent.length;

    if ((rangeHigh - rangeLow) / avgClose < 0.08) {
      const currentPrice = this.df[this.df.length - 1].close;
      if (currentPrice > rangeHigh * 0.995) return 0.35; // Breakout up
      if (currentPrice < rangeLow * 1.005) return -0.35; // Breakout down
    }
    return 0.0;
  }

  private trendlineBreak(): number {
    const window = Math.min(100, this.df.length);
    const recent = this.df.slice(-window);
    
    // Simple linear regression on closes
    const n = recent.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += recent[i].close;
      sumXY += i * recent[i].close;
      sumX2 += i * i;
    }
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    const currentPrice = this.df[this.df.length - 1].close;
    const projected = slope * (n - 1) + intercept;

    if (currentPrice < projected * 0.98 && slope > 0) return -0.40; // Breaking uptrend
    if (currentPrice > projected * 1.02 && slope < 0) return 0.40; // Breaking downtrend
    
    return 0.0;
  }

  public run(): { score: number; confidence: number; explanation: string } {
    const highs = this.df.map(d => d.high);
    const lows = this.df.map(d => -d.low);

    // Calculate std dev for prominence
    const avgHigh = highs.reduce((a, b) => a + b, 0) / highs.length;
    const stdHigh = Math.sqrt(highs.reduce((a, b) => a + Math.pow(b - avgHigh, 2), 0) / highs.length);

    const highsIdx = this.findPeaks(highs, 0.01 * stdHigh);
    const lowsIdx = this.findPeaks(lows, 0.01 * stdHigh);

    const hsScore = this.detectHeadShoulders(highsIdx);
    const dbScore = this.detectDoubleTopBottom(highsIdx, lowsIdx);
    const rectScore = this.detectRectangle();
    const trendScore = this.trendlineBreak();

    const totalScore = hsScore + dbScore + rectScore + trendScore;
    const confidence = 0.82;

    let explanation = "Classical (Edwards/Magee): ";
    if (hsScore < 0) explanation += "H&S Top breakdown ";
    if (dbScore > 0) explanation += "Double Bottom ";
    if (dbScore < 0) explanation += "Double Top ";
    if (rectScore !== 0) explanation += "Rectangle breakout ";
    if (trendScore !== 0) explanation += "Trendline break ";
    if (totalScore === 0) explanation += "No major pattern";

    return { score: totalScore, confidence, explanation };
  }
}
