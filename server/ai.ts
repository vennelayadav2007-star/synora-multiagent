import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;

export function isGeminiConfigured(): boolean {
  return Boolean(apiKey && apiKey.trim().length > 5 && apiKey !== 'MY_GEMINI_API_KEY');
}

const ai = new GoogleGenAI({
  apiKey: apiKey || '',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

export const PRIMARY_GEMINI_MODEL = 'gemini-helium';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_GEMINI_MODEL = PRIMARY_GEMINI_MODEL;

const MODEL_CHAIN = [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL];
// Track temporary cooldowns so subsequent agents skip rate-limited models immediately.
const modelCooldownUntil = new Map<string, number>();

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isDailyQuotaError(msg: string): boolean {
  return /per day|daily|limit:\s*0\b/i.test(msg);
}

function isRateLimitError(msg: string): boolean {
  return /RESOURCE_EXHAUSTED|\b429\b|rate limit|quota/i.test(msg);
}

function isAuthError(msg: string): boolean {
  return /API_KEY_INVALID|PERMISSION_DENIED|\b401\b|\b403\b/i.test(msg);
}

function extractJsonObject(raw: string): string {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  if (cleaned.startsWith('{') || cleaned.startsWith('[')) {
    return cleaned;
  }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

export interface JsonSchemaSpec {
  type: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean';
  properties?: Record<string, unknown>;
  required?: string[];
  items?: unknown;
  description?: string;
}

export async function runStructuredAgentCall<T>(params: {
  systemInstruction: string;
  prompt: string;
  schema: JsonSchemaSpec;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<{ data: T; providerUsed: string }> {
  if (!isGeminiConfigured()) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Open Settings > Secrets in AI Studio to attach your API key so the AI research team can run.'
    );
  }

  const now = Date.now();
  const orderedModels = [
    ...MODEL_CHAIN.filter((m) => (modelCooldownUntil.get(m) ?? 0) <= now),
    ...MODEL_CHAIN.filter((m) => (modelCooldownUntil.get(m) ?? 0) > now),
  ];

  // If every model is currently in a known daily cooldown, skip only if all are cooling down.
  const activeModels = orderedModels.filter((m) => (modelCooldownUntil.get(m) ?? 0) <= now);
  const modelsToTry = activeModels.length > 0 ? activeModels : [FALLBACK_GEMINI_MODEL];

  let lastError: unknown;
  let allRateLimited = true;

  for (const model of modelsToTry) {
    const thinkingLevel =
      model === FALLBACK_GEMINI_MODEL
        ? params.thinkingLevel === 'medium' || params.thinkingLevel === 'high'
          ? 'low'
          : 'minimal'
        : params.thinkingLevel ?? 'low';

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const interaction = await ai.interactions.create({
          model,
          system_instruction: params.systemInstruction,
          input: params.prompt,
          generation_config: {
            thinking_level: thinkingLevel,
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: params.schema,
          },
          store: false,
        });

        const raw = interaction.output_text?.trim();
        if (!raw) {
          throw new Error('The AI model returned an empty response.');
        }

        const parsed = JSON.parse(extractJsonObject(raw)) as T;
        return { data: parsed, providerUsed: model };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);

        // Fail immediately on auth/key errors
        if (isAuthError(msg)) {
          throw new Error(
            'Your Gemini API key could not be verified. Please check your key in Settings > Secrets and try again.'
          );
        }

        if (isRateLimitError(msg)) {
          if (isDailyQuotaError(msg)) {
            // Put model on 1-hour cooldown and immediately switch to next model (no futile sleep).
            modelCooldownUntil.set(model, Date.now() + 60 * 60 * 1000);
            break;
          }
          // Per-minute limit: one short retry, then cool down briefly and fall back.
          if (attempt === 1) {
            await sleep(1200);
            continue;
          }
          modelCooldownUntil.set(model, Date.now() + 45 * 1000);
          break;
        }

        allRateLimited = false;
        if (attempt < 2) {
          await sleep(700);
        }
      }
    }
  }

  const finalMsg = lastError instanceof Error ? lastError.message : 'Unknown AI provider error.';
  if (allRateLimited && isRateLimitError(finalMsg)) {
    throw new Error(
      'Your Gemini API free-tier quota has been reached for now. Please wait a bit or select a billing-enabled API key in Settings > Secrets.'
    );
  }
  throw new Error(`AI agent request failed: ${finalMsg}`);
}

