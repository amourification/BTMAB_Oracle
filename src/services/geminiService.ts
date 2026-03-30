import { GoogleGenAI, ThinkingLevel, Type, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export const geminiService = {
  // Complex analysis with thinking mode
  async analyzeComplex(prompt: string) {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH }
      }
    });
    return { text: response.text };
  },

  // Search grounded analysis
  async searchMarket(query: string) {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: query,
      config: {
        tools: [{ googleSearch: {} }]
      }
    });
    
    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map(chunk => ({
      uri: chunk.web?.uri || '',
      title: chunk.web?.title || ''
    })).filter(s => s.uri) || [];

    return { text: response.text, sources };
  },

  // High-fidelity intelligence with search grounding
  async getIntelligence(prompt: string) {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json"
      }
    });
    return { text: response.text };
  },

  // Image analysis
  async analyzeImage(imageBuffer: string, prompt: string) {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: {
        parts: [
          { inlineData: { data: imageBuffer.split(',')[1], mimeType: "image/png" } },
          { text: prompt }
        ]
      }
    });
    return { text: response.text };
  },

  // Simple text generation
  async generateText(prompt: string) {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt
    });
    return { text: response.text };
  }
};
