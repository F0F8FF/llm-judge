export const JUDGE_MODEL = process.env.JUDGE_MODEL ?? "gpt-4o-mini";

type Pricing = { input: number; output: number };

const PRICING_PER_1M: Record<string, Pricing> = {
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4o": { input: 2.5, output: 10 },
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
};

export function estimateCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number,
): number {
  const price = PRICING_PER_1M[model] ?? { input: 0, output: 0 };
  return (
    (promptTokens / 1_000_000) * price.input +
    (completionTokens / 1_000_000) * price.output
  );
}

export function isOpenAiConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}
