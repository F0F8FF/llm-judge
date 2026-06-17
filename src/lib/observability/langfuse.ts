import { Langfuse } from "langfuse";

let langfuse: Langfuse | null = null;

export function getLangfuse(): Langfuse | null {
  if (!process.env.LANGFUSE_PUBLIC_KEY || !process.env.LANGFUSE_SECRET_KEY) {
    return null;
  }
  if (!langfuse) {
    langfuse = new Langfuse({
      publicKey: process.env.LANGFUSE_PUBLIC_KEY,
      secretKey: process.env.LANGFUSE_SECRET_KEY,
      baseUrl: process.env.LANGFUSE_BASE_URL ?? "https://cloud.langfuse.com",
    });
  }
  return langfuse;
}

export async function flushLangfuse(): Promise<void> {
  if (langfuse) {
    try {
      await langfuse.flushAsync();
    } catch {
      // best-effort
    }
  }
}
