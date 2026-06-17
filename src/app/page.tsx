import { JudgeConsole } from "@/components/judge-console";
import { Scale } from "lucide-react";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center gap-2.5 border-b border-border px-6 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius)] bg-primary/15 text-primary">
          <Scale className="h-4 w-4" />
        </div>
        <div>
          <h1 className="text-sm font-semibold">LLM-as-a-Judge</h1>
          <p className="text-xs text-muted">
            기준별 독립 채점 · 위치편향 제거 · 사람 평가 일치율
          </p>
        </div>
      </header>
      <div className="flex-1">
        <JudgeConsole />
      </div>
    </div>
  );
}
