import OpenAI from "openai";

// Any OpenAI-compatible provider works. Defaults to Google Gemini.
if (!process.env.AI_API_KEY) {
  throw new Error("AI_API_KEY must be set");
}

export const openai = new OpenAI({
  apiKey: process.env.AI_API_KEY,
  baseURL: process.env.AI_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta/openai/",
});
