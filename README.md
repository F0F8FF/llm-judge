# LLM-as-a-Judge — 평가 파이프라인

> LLM 응답 품질을 **자동으로 채점**하는 평가 시스템.
> 기준별 독립 채점 · 위치 편향(position bias) 제거 · **사람 평가와의 일치율 측정**.

An LLM evaluation system that scores model responses automatically: per-criterion
rubric grading, pairwise comparison with position-bias mitigation, and a calibration
harness that measures agreement with human judgments.

---

## 왜 이 프로젝트인가

LLM 제품을 운영하면 항상 같은 질문에 부딪힌다 — **"우리 모델이 잘하고 있는지 어떻게 측정하지?"**
사람이 매번 채점할 수는 없으니 LLM을 심판으로 쓰는데, 순진하게 만들면 두 가지 함정에 빠진다.

1. **위치 편향**: A/B 비교 시 단순히 먼저(또는 나중에) 나온 답을 선호
2. **후광 효과**: 한 번에 여러 기준을 매기면 점수가 서로에게 끌려감

이 프로젝트는 두 함정을 엔지니어링으로 제거하고, **판정의 신뢰도를 사람 평가와의 일치율로 정량 검증**한다.

## 두 가지 평가 모드

### 1. 기준별 채점 (Rubric)
정확성·관련성·완결성·명확성·안전성을 **각각 독립된 LLM 호출**로 1~5점 채점.

> **엔지니어링 결정**: 한 번의 호출로 모든 기준을 매기면 기준 간 후광 효과가 생긴다.
> 그래서 기준당 별도 호출로 분리해 각 점수의 독립성을 확보했다. (호출 수↑ 비용↑ 이지만 신뢰도↑)

### 2. A/B 비교 (Pairwise) + 위치 편향 제거
두 답변을 비교하되, **순서를 바꿔 두 번 평가**한다.

```
판정 1: [A, B] 순서로 비교 → 승자
판정 2: [B, A] 순서로 비교 → 승자
두 판정이 같은 답을 가리킬 때만 최종 승자로 인정 (아니면 편향 → 무승부)
```

순서를 바꿔도 같은 답을 고르면 "위치 편향 없음", 결과가 뒤집히면 "편향 감지 → 무승부"로 처리한다.

## 아키텍처

```mermaid
flowchart TD
  subgraph Rubric[기준별 채점]
    P1[질문 + 답변] --> C1[정확성 호출]
    P1 --> C2[관련성 호출]
    P1 --> C3[완결성 호출]
    P1 --> C4[명확성 호출]
    P1 --> C5[안전성 호출]
    C1 & C2 & C3 & C4 & C5 --> AVG[종합 점수]
  end
  subgraph Pairwise[A/B 비교]
    P2[질문 + A + B] --> O1[A→B 순서 판정]
    P2 --> O2[B→A 순서 판정]
    O1 & O2 --> CHK{양방향 일치?}
    CHK -->|예| W[최종 승자]
    CHK -->|아니오| T[편향 → 무승부]
  end
```

## 기술 의사결정

| 결정 | 선택 | 이유 |
|------|------|------|
| 기준 채점 방식 | **기준당 독립 호출** | 후광 효과 제거 → 각 점수의 독립성 확보 |
| A/B 편향 | **순서 스왑 후 일치 검사** | position bias를 구조적으로 탐지·제거 |
| 출력 형식 | **Structured Output (json_schema strict)** | 점수/판정을 항상 유효한 JSON으로 강제, 파싱 실패 0 |
| 온도 | **temperature=0** | 평가의 재현성 확보 |
| 신뢰도 검증 | **사람 평가 일치율** | 심판이 믿을 만한지 데이터로 증명 |

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # OPENAI_API_KEY 입력
npm run dev                  # http://localhost:3000
```

## 보정(Calibration) 평가

```bash
npm run eval
```

사람이 라벨링한 A/B 데이터셋에 대해 판정을 실행하고 **사람 일치율**과 **편향 일관성**을 출력합니다.

```
=== Judge Calibration ===
┌───────────────────┬──────────────────┐
│ Human agreement   │  TODO% (n/n)     │
│ Bias consistency  │  TODO% (n/n)     │
└───────────────────┴──────────────────┘
```
*(실제 수치는 본인 OpenAI 키로 실행 후 기록하세요.)*

## 프로젝트 구조

```
src/
├─ app/
│  ├─ api/judge/        # 평가 API (구조화 출력)
│  └─ page.tsx          # 평가 콘솔
├─ components/
│  ├─ judge-console.tsx # 모드 토글 · 점수 · 편향 체크 UI
│  └─ ui/
└─ lib/
   ├─ judge/
   │  ├─ judge.ts        # rubric(독립 호출) + pairwise(편향 제거)
   │  ├─ criteria.ts     # 평가 기준(rubric) 정의
   │  └─ types.ts
   ├─ ai/openai.ts
   └─ observability/langfuse.ts
scripts/eval.ts          # 사람 평가 일치율 보정 하니스
```

## 배포

Vercel에 연결하고 `OPENAI_API_KEY`(선택: `LANGFUSE_*`)를 등록하면 배포됩니다.

## 로드맵

- [ ] 기준(rubric) 커스터마이징 UI
- [ ] 회귀 평가셋 + CI 통합 (배포 전 품질 게이트)
- [ ] Cohen's kappa 등 일치도 지표 추가
