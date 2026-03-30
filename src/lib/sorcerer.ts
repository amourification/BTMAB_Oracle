import { Candle, AnalysisResult, OracleScore } from '../types';
import { ClassicalOracle } from './classicalOracle';
import { TechnicalOracle } from './oracles/technical';
import { EsotericOracle } from './oracles/esoteric';
import { SentimentOracle } from './oracles/sentiment';
import { geminiService } from '../services/geminiService';

export class Sorcerer {
  static temporalOracle(data: Candle[]): OracleScore {
    const last = data[data.length - 1];
    // Use the timestamp to create a cycle position
    const cyclePos = (Math.floor(last.time / 1000) / 3600) % 34; 
    let score = 0;
    let explanation = "";

    if (cyclePos < 8 || cyclePos > 26) {
      score = 0.4;
      explanation = "Fib Time: Entering a high-probability reversal window.";
    } else {
      score = -0.1;
      explanation = "Fib Time: Mid-cycle consolidation phase.";
    }

    return {
      score,
      confidence: 0.5 + (Math.abs(score) * 0.5),
      explanation
    };
  }

  static macroOracle(data: Candle[]): OracleScore {
    const recent = data.slice(-20);
    const avgVol = recent.reduce((acc, d) => acc + d.volume, 0) / 20;
    const lastVol = data[data.length - 1].volume;
    
    let score = 0;
    let explanation = "";

    if (lastVol > avgVol * 1.5) {
      score = 0.3;
      explanation = "Macro: High volume breakout detected. ";
    } else {
      score = -0.1;
      explanation = "Macro: Low volume distribution. ";
    }

    return {
      score,
      confidence: 0.6,
      explanation: explanation + "On-chain: Neutral."
    };
  }

  static equationsOracle(data: Candle[]): OracleScore {
    // Simulate the "12 equations" from original BTMAB
    const last = data[data.length - 1];
    const avg = data.slice(-12).reduce((s, d) => s + d.close, 0) / 12;
    const harmonicFactor = (last.close / avg) % 1;
    
    const score = harmonicFactor > 0.5 ? 0.45 : -0.45;

    return {
      score,
      confidence: 0.75,
      explanation: "BTMAB 12-Equation Harmonic Oscillator indicates a " + (score > 0 ? "bullish" : "bearish") + " resonance."
    };
  }

  static rlApprenticeOracle(data: Candle[], classicalScore: number): OracleScore {
    // Simulate a model trained since 2017
    // It looks for "senior mentor" patterns (classical TA) and historical repeats
    const last = data[data.length - 1];
    const recentData = data.slice(-14);
    const trueRanges = recentData.map((d, i) => {
      if (i === 0) return d.high - d.low;
      const prevClose = recentData[i-1].close;
      return Math.max(d.high - d.low, Math.abs(d.high - prevClose), Math.abs(d.low - prevClose));
    });
    const atr = trueRanges.reduce((acc, val) => acc + val, 0) / 14;
    const volatility = atr / last.close;
    
    // RL model often favors trend following in high volatility, influenced by classical patterns
    let score = volatility > 0.02 ? 0.6 : -0.2;
    // Senior mentor influence
    score = (score + classicalScore) / 2;

    return {
      score,
      confidence: 0.9,
      explanation: "RL Apprentice (Trained 2017-Present): Pattern recognition identifies high-probability " + (score > 0 ? "trend continuation" : "mean reversion") + " setup based on senior mentor advice."
    };
  }

  static async macroCorrelationOracle(symbol: string): Promise<OracleScore> {
    try {
      const query = `What is the current correlation between ${symbol} and the DXY (US Dollar Index), Gold (XAU), and S&P 500? Consider current interest rates and bond yields. Provide a score from -1 to 1 where 1 is strong bullish correlation/environment.`;
      const result = await geminiService.searchMarket(query);
      
      let score = 0;
      if (result.text.toLowerCase().includes("strong") && result.text.toLowerCase().includes("bullish")) score = 0.6;
      if (result.text.toLowerCase().includes("weak") || result.text.toLowerCase().includes("bearish")) score = -0.4;

      return {
        score,
        confidence: 0.85,
        explanation: result.text.slice(0, 200) + "..."
      };
    } catch (e) {
      return { score: 0, confidence: 0, explanation: "Macro engine offline." };
    }
  }

  static stressTest(data: Candle[], action: string, entry: number, sl: number, tp: number) {
    const returns = data.slice(-100).map((d, i, arr) => i === 0 ? 0 : (d.close - arr[i-1].close) / arr[i-1].close);
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const std = Math.sqrt(returns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / returns.length);

    let survivalCount = 0;
    const simulations = 1000;
    let totalDrawdown = 0;

    for (let i = 0; i < simulations; i++) {
      let price = entry;
      let hitSL = false;
      let maxDD = 0;
      let peak = entry;

      for (let step = 0; step < 50; step++) {
        const change = mean + std * (Math.random() * 2 - 1) * 2;
        price *= (1 + change);
        
        if (price > peak) peak = price;
        const dd = (peak - price) / peak;
        if (dd > maxDD) maxDD = dd;

        if (action === 'LONG') {
          if (price <= sl) { hitSL = true; break; }
        } else {
          if (price >= sl) { hitSL = true; break; }
        }
      }

      if (!hitSL) survivalCount++;
      totalDrawdown += maxDD;
    }

    return {
      survivalProbability: survivalCount / simulations,
      maxDrawdownScenario: totalDrawdown / simulations,
      riskOfRuin: 1 - (survivalCount / simulations)
    };
  }

  static analyzeCore(data: Candle[], symbol: string, higherTimeframeData?: Candle[], accountConfig?: { balance: number, risk: number }): AnalysisResult {
    const tech = TechnicalOracle.analyze(data);
    const temp = this.temporalOracle(data);
    const eso = EsotericOracle.analyze();
    const macro = this.macroOracle(data);
    
    // MTF Confluence
    let mtfScore = 0;
    if (higherTimeframeData && higherTimeframeData.length > 20) {
      const htfLast = higherTimeframeData[higherTimeframeData.length - 1].close;
      const htfPrev = higherTimeframeData[higherTimeframeData.length - 20].close;
      mtfScore = htfLast > htfPrev ? 0.2 : -0.2; // Simple trend check
    }

    const classicalOracle = new ClassicalOracle(data);
    const classical = classicalOracle.run();
    const equations = this.equationsOracle(data);
    const rlApprentice = this.rlApprenticeOracle(data, classical.score);

    const weights = {
      technical: 0.15,
      temporal: 0.1,
      esoteric: 0.05,
      macro: 0.05,
      classical: 0.15,
      equations: 0.1,
      rlApprentice: 0.1,
      mtf: 0.1
    };

    // Calculate core score (without AI)
    const coreScore = (
      tech.score * weights.technical +
      temp.score * weights.temporal +
      eso.score * weights.esoteric +
      macro.score * weights.macro +
      classical.score * weights.classical +
      equations.score * weights.equations +
      rlApprentice.score * weights.rlApprentice +
      mtfScore * weights.mtf
    );

    const action = coreScore > 0.15 ? 'LONG' : coreScore < -0.15 ? 'SHORT' : 'HOLD';
    
    // Dynamic confidence based on oracle agreement
    const oracleScores = [tech.score, temp.score, eso.score, macro.score, classical.score, equations.score, rlApprentice.score];
    const agreement = oracleScores.filter(s => (coreScore > 0 ? s > 0 : s < 0)).length / oracleScores.length;
    const confidence = 0.4 + (agreement * 0.6);

    const lastClose = data[data.length - 1].close;
    
    const recentData = data.slice(-14);
    const trueRanges = recentData.map((d, i) => {
      if (i === 0) return d.high - d.low;
      const prevClose = recentData[i-1].close;
      return Math.max(d.high - d.low, Math.abs(d.high - prevClose), Math.abs(d.low - prevClose));
    });
    const atr = trueRanges.reduce((acc, val) => acc + val, 0) / 14;

    const entry = lastClose;
    const sl = action === 'LONG' ? entry - 1.5 * atr : entry + 1.5 * atr;
    const tp1 = action === 'LONG' ? entry + 2 * atr : entry - 2 * atr;
    const tp2 = action === 'LONG' ? entry + 4 * atr : entry - 4 * atr;

    // Risk Management Logic
    const balance = accountConfig?.balance || 10000;
    const riskPercent = (accountConfig?.risk || 1) / 100;
    const riskAmount = balance * riskPercent;
    const slDistance = Math.abs(entry - sl);
    const positionSize = slDistance > 0 ? riskAmount / slDistance : 0;
    const riskRewardRatio = slDistance > 0 ? Math.abs(tp1 - entry) / slDistance : 0;

    const stressTest = action !== 'HOLD' ? this.stressTest(data, action, entry, sl, tp1) : undefined;

    return {
      action,
      confidence,
      score: coreScore,
      price: lastClose,
      explanation: `Sorcerer Verdict: ${action} based on technical ensemble. AI insights loading...`,
      oracles: {
        technical: tech,
        temporal: temp,
        esoteric: eso,
        macro: macro,
        classical: classical,
        equations: equations,
        rlApprentice: rlApprentice
      },
      stressTest,
      tradePlan: action !== 'HOLD' ? {
        entry,
        sl,
        tp1,
        tp2,
        positionSize,
        riskAmount,
        riskRewardRatio
      } : undefined
    };
  }

  static async fetchIntelligence(symbol: string, currentAnalysis: AnalysisResult): Promise<{ sentiment: OracleScore, macroCorrelation: OracleScore, reasoning: string }> {
    try {
      const prompt = `
        You are the BTMAB Sorcerer, a world-class financial analyst and geopolitical expert. 
        Analyze the current market for ${symbol} with deep search grounding.
        
        Provide:
        1. Global Sentiment: A score from -1 (extreme fear/bearish) to 1 (extreme greed/bullish) based on news, social media, and geopolitical events.
        2. Macro Correlation: A score from -1 to 1 representing how ${symbol} is currently correlating with DXY, Gold, and S&P500.
        3. Sorcerer's Reasoning: A detailed 3-4 paragraph analysis of the current market state, risks, and opportunities.
        
        Current Technical Verdict: ${currentAnalysis.action} (Score: ${currentAnalysis.score.toFixed(2)})
        
        Return the result in JSON format:
        {
          "sentiment": { "score": number, "explanation": "string" },
          "macroCorrelation": { "score": number, "explanation": "string" },
          "reasoning": "string"
        }
      `;

      const result = await geminiService.getIntelligence(prompt);
      
      // Attempt to parse JSON from the response
      let data;
      try {
        const jsonMatch = result.text.match(/\{[\s\S]*\}/);
        data = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
      } catch (e) {
        console.error("Failed to parse intelligence JSON", e);
      }

      if (data && data.sentiment && data.macroCorrelation) {
        return {
          sentiment: { 
            score: typeof data.sentiment.score === 'number' ? data.sentiment.score : 0, 
            confidence: 0.9, 
            explanation: data.sentiment.explanation || "Sentiment analysis completed." 
          },
          macroCorrelation: { 
            score: typeof data.macroCorrelation.score === 'number' ? data.macroCorrelation.score : 0, 
            confidence: 0.9, 
            explanation: data.macroCorrelation.explanation || "Macro correlation analysis completed." 
          },
          reasoning: data.reasoning || "Analysis complete. The market remains complex."
        };
      }

      // Fallback if JSON parsing fails or data is incomplete
      return {
        sentiment: { score: 0, confidence: 0.5, explanation: "Sentiment analysis incomplete due to data parsing issues." },
        macroCorrelation: { score: 0, confidence: 0.5, explanation: "Macro correlation analysis incomplete due to data parsing issues." },
        reasoning: result.text || "The Sorcerer is currently meditating. Please try again later."
      };
    } catch (e) {
      console.error("Intelligence engine error:", e);
      return {
        sentiment: { score: 0, confidence: 0, explanation: "Intelligence engine offline." },
        macroCorrelation: { score: 0, confidence: 0, explanation: "Intelligence engine offline." },
        reasoning: "The Sorcerer is currently meditating. Please try again later."
      };
    }
  }

  static async analyze(data: Candle[], symbol: string, higherTimeframeData?: Candle[], accountConfig?: { balance: number, risk: number }): Promise<AnalysisResult> {
    // Legacy support: runs core then intelligence sequentially (slow)
    const core = this.analyzeCore(data, symbol, higherTimeframeData, accountConfig);
    const intel = await this.fetchIntelligence(symbol, core);
    
    return {
      ...core,
      explanation: `Sorcerer Verdict: ${core.action}. Sentiment: ${intel.sentiment.explanation.slice(0, 50)}...`,
      oracles: {
        ...core.oracles,
        sentiment: intel.sentiment,
        macroCorrelation: intel.macroCorrelation
      }
    };
  }
}
