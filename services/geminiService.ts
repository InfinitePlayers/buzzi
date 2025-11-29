import { GoogleGenAI, Type } from "@google/genai";
import { Question } from "../types";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateQuestion = async (topic: string, difficulty: 'easy' | 'medium' | 'hard' = 'medium'): Promise<Question | null> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Generate a single trivia question about "${topic}" with difficulty "${difficulty}". Include the answer.`,
      config: {
        systemInstruction: "You are a professional quiz master. Output only JSON.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            text: { type: Type.STRING, description: "The question text" },
            answer: { type: Type.STRING, description: "The correct answer" },
            category: { type: Type.STRING, description: "The category or genre" }
          },
          required: ["text", "answer", "category"]
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text) as Question;
    }
    return null;
  } catch (error) {
    console.error("Failed to generate question:", error);
    return null;
  }
};