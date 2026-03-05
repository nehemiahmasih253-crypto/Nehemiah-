import { GoogleGenAI } from "@google/genai";
import { ModelType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function runPrompt(
  model: ModelType,
  systemInstruction: string,
  userPrompt: string,
  variables: Record<string, string>
) {
  // Replace variables in prompt
  let finalPrompt = userPrompt;
  Object.entries(variables).forEach(([key, value]) => {
    finalPrompt = finalPrompt.replace(new RegExp(`{{${key}}}`, 'g'), value);
  });

  const response = await ai.models.generateContent({
    model,
    contents: finalPrompt,
    config: {
      systemInstruction,
    },
  });

  return response.text || "No response generated.";
}
