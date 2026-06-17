export interface Usage {
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
  latencyMs: number;
  calls: number;
}

export interface CriterionScore {
  key: string;
  label: string;
  score: number; // 1..5
  reasoning: string;
}

export interface RubricResult {
  mode: "rubric";
  scores: CriterionScore[];
  overall: number; // average
  usage: Usage;
}

export type Verdict = "A" | "B" | "tie";

export interface PairwiseSingle {
  order: "AB" | "BA";
  winner: Verdict; // normalized back to real A/B
  reasoning: string;
}

export interface PairwiseResult {
  mode: "pairwise";
  /** Final verdict after position-bias mitigation. */
  verdict: Verdict;
  /** True if both orderings agreed (no position bias detected). */
  consistent: boolean;
  runs: PairwiseSingle[];
  usage: Usage;
}

export type JudgeResult = RubricResult | PairwiseResult;
