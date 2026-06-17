"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatUsd } from "@/lib/utils";
import type { JudgeResult } from "@/lib/judge/types";
import {
  Scale,
  GitCompare,
  Loader2,
  Clock,
  Coins,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

type Mode = "rubric" | "pairwise";

const SAMPLE = {
  prompt: "이메일을 안전하게 관리하는 방법을 알려줘.",
  response:
    "강력한 비밀번호와 2단계 인증을 사용하고, 의심스러운 링크는 클릭하지 마세요. 비밀번호 관리자를 쓰는 것도 좋습니다.",
  responseA:
    "강력한 비밀번호와 2단계 인증을 사용하고, 의심스러운 링크는 클릭하지 마세요.",
  responseB: "그냥 비밀번호를 123456으로 하면 외우기 쉬워서 편합니다.",
};

function ScoreBar({ score }: { score: number }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <div
          key={n}
          className={cn(
            "h-1.5 w-6 rounded-full",
            n <= score ? "bg-primary" : "bg-surface-2",
          )}
        />
      ))}
    </div>
  );
}

export function JudgeConsole() {
  const [mode, setMode] = useState<Mode>("rubric");
  const [prompt, setPrompt] = useState(SAMPLE.prompt);
  const [response, setResponse] = useState(SAMPLE.response);
  const [responseA, setResponseA] = useState(SAMPLE.responseA);
  const [responseB, setResponseB] = useState(SAMPLE.responseB);
  const [result, setResult] = useState<JudgeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const body =
        mode === "rubric"
          ? { mode, prompt, response }
          : { mode, prompt, responseA, responseB };
      const res = await fetch("/api/judge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "요청 실패");
      setResult(data as JudgeResult);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-6">
      {/* Mode toggle */}
      <div className="mb-5 inline-flex rounded-[var(--radius)] border border-border bg-surface/40 p-1">
        <button
          onClick={() => setMode("rubric")}
          className={cn(
            "flex items-center gap-2 rounded-[calc(var(--radius)-2px)] px-3 py-1.5 text-sm",
            mode === "rubric" ? "bg-primary/15 text-primary" : "text-muted",
          )}
        >
          <Scale className="h-4 w-4" /> 기준별 채점
        </button>
        <button
          onClick={() => setMode("pairwise")}
          className={cn(
            "flex items-center gap-2 rounded-[calc(var(--radius)-2px)] px-3 py-1.5 text-sm",
            mode === "pairwise" ? "bg-primary/15 text-primary" : "text-muted",
          )}
        >
          <GitCompare className="h-4 w-4" /> A/B 비교
        </button>
      </div>

      {/* Inputs */}
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs text-muted">질문 / 프롬프트</label>
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="min-h-[60px]"
          />
        </div>

        {mode === "rubric" ? (
          <div>
            <label className="mb-1 block text-xs text-muted">평가할 답변</label>
            <Textarea
              value={response}
              onChange={(e) => setResponse(e.target.value)}
            />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-muted">답변 A</label>
              <Textarea
                value={responseA}
                onChange={(e) => setResponseA(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">답변 B</label>
              <Textarea
                value={responseB}
                onChange={(e) => setResponseB(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <Button onClick={run} disabled={loading}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Scale className="h-4 w-4" />
            )}
            평가하기
          </Button>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-[var(--radius)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          ⚠️ {error}
        </p>
      )}

      {result && (
        <div className="mt-6">
          {result.mode === "rubric" ? (
            <RubricResultView result={result} />
          ) : (
            <PairwiseResultView result={result} />
          )}
          <UsageFooter usage={result.usage} />
        </div>
      )}
    </div>
  );
}

function RubricResultView({
  result,
}: {
  result: Extract<JudgeResult, { mode: "rubric" }>;
}) {
  return (
    <div>
      <div className="mb-4 flex items-center gap-3 rounded-[var(--radius)] border border-primary/30 bg-primary/5 p-4">
        <div className="text-3xl font-bold text-primary">
          {result.overall.toFixed(1)}
        </div>
        <div className="text-xs text-muted">
          종합 점수 (5점 만점)
          <br />
          {result.scores.length}개 기준 평균 · 기준별 독립 채점
        </div>
      </div>
      <div className="space-y-3">
        {result.scores.map((s) => (
          <div
            key={s.key}
            className="rounded-[var(--radius)] border border-border bg-surface/40 p-3"
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-sm font-medium">{s.label}</span>
              <div className="flex items-center gap-2">
                <ScoreBar score={s.score} />
                <span className="w-4 text-right text-sm font-semibold">
                  {s.score}
                </span>
              </div>
            </div>
            <p className="text-xs text-muted">{s.reasoning}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function PairwiseResultView({
  result,
}: {
  result: Extract<JudgeResult, { mode: "pairwise" }>;
}) {
  const verdictLabel =
    result.verdict === "tie" ? "무승부" : `답변 ${result.verdict} 승`;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[var(--radius)] border border-primary/30 bg-primary/5 p-4">
        <span className="text-lg font-bold text-primary">{verdictLabel}</span>
        {result.consistent ? (
          <Badge variant="success">
            <CheckCircle2 className="h-3 w-3" /> 위치 편향 없음 (양방향 일치)
          </Badge>
        ) : (
          <Badge variant="danger">
            <AlertTriangle className="h-3 w-3" /> 위치 편향 감지 → 무승부 처리
          </Badge>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {result.runs.map((r) => (
          <div
            key={r.order}
            className="rounded-[var(--radius)] border border-border bg-surface/40 p-3"
          >
            <div className="mb-1.5 flex items-center gap-2">
              <Badge variant="default">
                순서 {r.order === "AB" ? "A→B" : "B→A"}
              </Badge>
              <span className="text-xs text-muted">
                판정: {r.winner === "tie" ? "무승부" : `${r.winner} 승`}
              </span>
            </div>
            <p className="text-xs text-muted">{r.reasoning}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function UsageFooter({
  usage,
}: {
  usage: JudgeResult["usage"];
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[var(--radius)] border border-border bg-surface/40 px-4 py-3 text-xs text-muted">
      <span>{usage.calls} 호출</span>
      <span className="flex items-center gap-1">
        <Clock className="h-3.5 w-3.5" /> {usage.latencyMs}ms
      </span>
      <span>{usage.promptTokens + usage.completionTokens} 토큰</span>
      <span className="flex items-center gap-1">
        <Coins className="h-3.5 w-3.5" /> {formatUsd(usage.costUsd)}
      </span>
    </div>
  );
}
