import { NextResponse } from "next/server";
import { judgeRubric, judgePairwise } from "@/lib/judge/judge";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  let body: {
    mode?: "rubric" | "pairwise";
    prompt?: string;
    response?: string;
    responseA?: string;
    responseB?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { mode, prompt } = body;
  if (!prompt?.trim()) {
    return NextResponse.json({ error: "prompt is required" }, { status: 400 });
  }

  try {
    if (mode === "pairwise") {
      if (!body.responseA?.trim() || !body.responseB?.trim()) {
        return NextResponse.json(
          { error: "responseA and responseB are required" },
          { status: 400 },
        );
      }
      const result = await judgePairwise(
        prompt,
        body.responseA,
        body.responseB,
      );
      return NextResponse.json(result);
    }

    if (!body.response?.trim()) {
      return NextResponse.json(
        { error: "response is required" },
        { status: 400 },
      );
    }
    const result = await judgeRubric(prompt, body.response);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
