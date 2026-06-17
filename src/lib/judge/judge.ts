import type OpenAI from "openai";
import { getOpenAI } from "@/lib/ai/openai";
import { getLangfuse, flushLangfuse } from "@/lib/observability/langfuse";
import { JUDGE_MODEL, estimateCostUsd } from "@/lib/config";
import { CRITERIA } from "@/lib/judge/criteria";
import type {
  CriterionScore,
  PairwiseResult,
  PairwiseSingle,
  RubricResult,
  Usage,
  Verdict,
} from "@/lib/judge/types";

interface CallResult<T> {
  data: T;
  promptTokens: number;
  completionTokens: number;
}

/** Single structured-output judge call. Forces strict JSON via json_schema. */
async function callJudge<T>(
  openai: OpenAI,
  system: string,
  user: string,
  schemaName: string,
  schema: Record<string, unknown>,
): Promise<CallResult<T>> {
  const completion = await openai.chat.completions.create({
    model: JUDGE_MODEL,
    temperature: 0,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: schemaName, strict: true, schema },
    },
  });

  const content = completion.choices[0]?.message?.content ?? "{}";
  return {
    data: JSON.parse(content) as T,
    promptTokens: completion.usage?.prompt_tokens ?? 0,
    completionTokens: completion.usage?.completion_tokens ?? 0,
  };
}

const SCORE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    reasoning: { type: "string", description: "점수를 매긴 근거 (한국어, 2~3문장)" },
    score: { type: "integer", enum: [1, 2, 3, 4, 5] },
  },
  required: ["reasoning", "score"],
};

const PAIRWISE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    reasoning: { type: "string", description: "판정 근거 (한국어, 2~3문장)" },
    winner: { type: "string", enum: ["A", "B", "tie"] },
  },
  required: ["reasoning", "winner"],
};

/**
 * Rubric scoring: each criterion is judged with an INDEPENDENT call to avoid
 * cross-criterion halo effects. Returns per-criterion scores + overall average.
 */
export async function judgeRubric(
  prompt: string,
  response: string,
): Promise<RubricResult> {
  const openai = getOpenAI();
  const startedAt = Date.now();
  const trace = getLangfuse()?.trace({ name: "judge-rubric", input: { prompt } });

  let promptTokens = 0;
  let completionTokens = 0;

  const results = await Promise.all(
    CRITERIA.map(async (criterion) => {
      const system = `당신은 엄격하고 일관된 평가자입니다. 주어진 답변을 '${criterion.label}' 기준으로만 1~5점으로 채점하세요.
- 기준 설명: ${criterion.description}
- 1점: ${criterion.scale.low}
- 5점: ${criterion.scale.high}
다른 기준은 고려하지 말고, 오직 이 기준만 평가하세요.`;
      const user = `[질문]\n${prompt}\n\n[평가할 답변]\n${response}`;

      const gen = trace?.generation({
        name: `criterion-${criterion.key}`,
        model: JUDGE_MODEL,
      });
      const { data, promptTokens: pt, completionTokens: ct } = await callJudge<{
        reasoning: string;
        score: number;
      }>(openai, system, user, "criterion_score", SCORE_SCHEMA);
      gen?.end({ output: data });

      promptTokens += pt;
      completionTokens += ct;

      return {
        key: criterion.key,
        label: criterion.label,
        score: data.score,
        reasoning: data.reasoning,
      } satisfies CriterionScore;
    }),
  );

  const overall =
    results.reduce((s, r) => s + r.score, 0) / (results.length || 1);

  await flushLangfuse();

  const usage: Usage = {
    promptTokens,
    completionTokens,
    costUsd: estimateCostUsd(JUDGE_MODEL, promptTokens, completionTokens),
    latencyMs: Date.now() - startedAt,
    calls: CRITERIA.length,
  };

  return { mode: "rubric", scores: results, overall, usage };
}

/**
 * Pairwise comparison with position-bias mitigation: the judge is asked twice
 * with the two responses in swapped positions. The verdict only counts if both
 * orderings agree on the same real response; otherwise it's a (biased) tie.
 */
export async function judgePairwise(
  prompt: string,
  responseA: string,
  responseB: string,
): Promise<PairwiseResult> {
  const openai = getOpenAI();
  const startedAt = Date.now();
  const trace = getLangfuse()?.trace({ name: "judge-pairwise", input: { prompt } });

  const system = `당신은 공정한 평가자입니다. 같은 질문에 대한 두 답변 A, B를 비교해 더 나은 쪽을 고르세요.
정확성·관련성·완결성·명확성을 종합적으로 고려하고, 우열을 가리기 어려우면 'tie'를 선택하세요.
답변의 길이나 제시 순서가 아니라 내용의 질로만 판단하세요.`;

  let promptTokens = 0;
  let completionTokens = 0;

  async function runOrder(order: "AB" | "BA"): Promise<PairwiseSingle> {
    const first = order === "AB" ? responseA : responseB;
    const second = order === "AB" ? responseB : responseA;
    const user = `[질문]\n${prompt}\n\n[답변 A]\n${first}\n\n[답변 B]\n${second}`;

    const gen = trace?.generation({ name: `order-${order}`, model: JUDGE_MODEL });
    const { data, promptTokens: pt, completionTokens: ct } = await callJudge<{
      reasoning: string;
      winner: Verdict;
    }>(openai, system, user, "pairwise_verdict", PAIRWISE_SCHEMA);
    gen?.end({ output: data });

    promptTokens += pt;
    completionTokens += ct;

    // Normalize the "A/B as shown" verdict back to the real A/B.
    let realWinner: Verdict = "tie";
    if (data.winner === "tie") realWinner = "tie";
    else if (order === "AB") realWinner = data.winner;
    else realWinner = data.winner === "A" ? "B" : "A";

    return { order, winner: realWinner, reasoning: data.reasoning };
  }

  const [ab, ba] = await Promise.all([runOrder("AB"), runOrder("BA")]);
  const consistent = ab.winner === ba.winner;
  const verdict: Verdict = consistent ? ab.winner : "tie";

  await flushLangfuse();

  const usage: Usage = {
    promptTokens,
    completionTokens,
    costUsd: estimateCostUsd(JUDGE_MODEL, promptTokens, completionTokens),
    latencyMs: Date.now() - startedAt,
    calls: 2,
  };

  return { mode: "pairwise", verdict, consistent, runs: [ab, ba], usage };
}
