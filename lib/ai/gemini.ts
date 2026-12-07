import { GoogleGenAI } from "@google/genai";
import { isGeminiConfigured } from "@/lib/supabase/config";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { logSecureEvent } from "@/lib/security/logger";

export function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL || "gemini-2.5-flash";
}

export async function generateStructuredJson<T>(params: {
  userId: string;
  operation: string;
  prompt: string;
  inlineFile?: { mimeType: string; dataBase64: string };
  validate: (raw: unknown) => T;
}): Promise<T> {
  const rate = checkRateLimit(`${params.userId}:${params.operation}`, 20, 60_000);
  if (!rate.allowed) {
    throw new Error(
      `Rate limit exceeded for AI operation "${params.operation}". Please retry in ${rate.retryAfterSeconds}s.`
    );
  }

  const client = getGeminiClient();
  if (!client) {
    throw new Error("GEMINI_NOT_CONFIGURED");
  }

  const contents: Array<
    string | { inlineData: { mimeType: string; data: string } }
  > = [params.prompt];

  if (params.inlineFile) {
    contents.push({
      inlineData: {
        mimeType: params.inlineFile.mimeType,
        data: params.inlineFile.dataBase64,
      },
    });
  }

  logSecureEvent("info", "gemini_request_start", {
    operation: params.operation,
    model: getGeminiModelName(),
    hasInlineFile: Boolean(params.inlineFile),
  });

  const response = await client.models.generateContent({
    model: getGeminiModelName(),
    contents,
    config: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Gemini returned malformed JSON.");
  }

  return params.validate(parsed);
}
