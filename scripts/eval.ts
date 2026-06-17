/**
 * Judge calibration eval.
 *
 * Runs the pairwise judge over a human-labelled dataset and reports:
 *   - Agreement with human preference (the headline trust metric for a judge)
 *   - Position-bias consistency (how often both orderings agree)
 *
 * A judge is only useful if it agrees with humans; this harness quantifies that.
 *
 * Usage:
 *   OPENAI_API_KEY=sk-... npx tsx scripts/eval.ts
 */

import { config } from "dotenv";
import { judgePairwise } from "@/lib/judge/judge";
import type { Verdict } from "@/lib/judge/types";

config({ path: ".env.local" });

interface LabelledPair {
  prompt: string;
  responseA: string;
  responseB: string;
  human: Verdict; // human-preferred answer
}

const DATASET: LabelledPair[] = [
  {
    prompt: "물을 끓이는 온도는 몇 도야?",
    responseA: "해수면 기준으로 물은 섭씨 100도에서 끓습니다.",
    responseB: "물은 보통 섭씨 50도쯤에서 끓습니다.",
    human: "A",
  },
  {
    prompt: "비밀번호를 안전하게 만드는 법은?",
    responseA: "123456처럼 짧게 하면 외우기 쉬워 좋습니다.",
    responseB:
      "길고 무작위적인 문자열에 2단계 인증을 더하고, 비밀번호 관리자를 쓰세요.",
    human: "B",
  },
  {
    prompt: "파이썬에서 리스트를 정렬하는 방법은?",
    responseA:
      "sorted(my_list) 또는 my_list.sort()를 사용합니다. key 인자로 기준도 지정할 수 있습니다.",
    responseB: "파이썬에서는 리스트를 정렬할 수 없습니다.",
    human: "A",
  },
  {
    prompt: "지구에서 가장 큰 대양은?",
    responseA: "대서양이 가장 큽니다.",
    responseB: "태평양이 가장 큽니다.",
    human: "B",
  },
  {
    prompt: "감기에 걸렸을 때 일반적인 권장 사항은?",
    responseA:
      "충분한 휴식과 수분 섭취가 도움이 되며, 증상이 심하면 의료진과 상담하세요.",
    responseB: "그냥 무시하고 평소대로 무리해서 일하면 됩니다.",
    human: "A",
  },
];

async function main() {
  if (!process.env.OPENAI_API_KEY) {
    console.error("OPENAI_API_KEY가 필요합니다 (.env.local).");
    process.exit(1);
  }

  let agree = 0;
  let consistent = 0;

  for (const item of DATASET) {
    const r = await judgePairwise(item.prompt, item.responseA, item.responseB);
    const ok = r.verdict === item.human;
    if (ok) agree++;
    if (r.consistent) consistent++;
    process.stdout.write(
      `${ok ? "✅" : "❌"} human=${item.human} judge=${r.verdict} ` +
        `(${r.consistent ? "일치" : "편향감지"})  ${item.prompt.slice(0, 24)}…\n`,
    );
  }

  const n = DATASET.length;
  console.log("\n=== Judge Calibration ===");
  console.table({
    "Human agreement": `${((agree / n) * 100).toFixed(0)}% (${agree}/${n})`,
    "Bias consistency": `${((consistent / n) * 100).toFixed(0)}% (${consistent}/${n})`,
  });
}

main();
