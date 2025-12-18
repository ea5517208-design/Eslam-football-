
import { GoogleGenAI } from "@google/genai";

// Fix: Use gemini-3-flash-preview for simple text tasks like commentary
export const getMatchCommentary = async (
  homeScore: number, 
  awayScore: number, 
  event: string, 
  timeLeft: number
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `You are a professional, enthusiastic football commentator like Peter Drury.
      Match Context: 
      Home Team (Gemini FC): ${homeScore}
      Away Team (Neural United): ${awayScore}
      Current Event: ${event}
      Time Left: ${Math.floor(timeLeft / 60)}:${(timeLeft % 60).toString().padStart(2, '0')}
      
      Give a very short, punchy, one-sentence commentary for this moment. Use poetic and dramatic language.`,
      config: {
        temperature: 1,
      }
    });

    return response.text || "The drama continues!";
  } catch (error) {
    console.error("Gemini Commentary Error:", error);
    return "The atmosphere is electric!";
  }
};

export const getTacticalAdvice = async (
  homeScore: number,
  awayScore: number,
  timeLeft: number
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Provide deep tactical analysis for a manager. 
      Score: ${homeScore}-${awayScore}. 
      Clock: ${Math.floor(timeLeft / 60)} minutes left.
      Suggest a strategy to win.`,
      config: {
        thinkingConfig: { thinkingBudget: 32768 },
      }
    });
    return response.text || "Keep the pressure up!";
  } catch (error) {
    return "Stick to the basics.";
  }
};

// Fix: Ensure errors propagate to the UI so the mandatory API key reset flow can be triggered
export const generateTeamPoster = async (prompt: string, aspectRatio: string): Promise<string | null> => {
  // Always create a new GoogleGenAI instance right before making an API call to use the most up-to-date key
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: { parts: [{ text: prompt }] },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio as any,
          imageSize: "1K"
        }
      },
    });

    for (const part of response.candidates?.[0].content.parts || []) {
      // Find the image part as per guidelines
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Image Gen Error:", error);
    // Propagate error to handle 'Requested entity was not found' case in UI
    throw error;
  }
};
