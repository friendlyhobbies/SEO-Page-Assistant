import { createOpenAI } from "@ai-sdk/openai";
import { Output, streamText } from "ai";
import { z } from "zod";
import type { PageData, SeoResults, Section } from "./seo-types";

export class AiError extends Error {}

const kw = z.object({ keyword: z.string(), intent: z.string() });
const parts = {
  overview: z.object({
    mainTopic: z.string(),
    searchIntent: z.string(),
    focusKeyword: z.string(),
    keywordRelevance: z.string(),
  }),
  titles: z.array(z.string()),
  descriptions: z.array(z.string()),
  keywords: z.object({ primary: z.array(kw), secondary: z.array(kw), longTail: z.array(kw), semantic: z.array(kw) }),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
};

const rules: Record<Section, string> = {
  titles: "titles: exactly 5 unique SEO titles, ideally 50-60 characters, include the focus keyword naturally, no keyword stuffing, no clickbait.",
  descriptions: "descriptions: exactly 3 unique meta descriptions, ideally 140-160 characters, include the focus keyword naturally, compelling and accurate to the page.",
  keywords:
    "keywords: 10-15 keyword ideas total split across primary (variations of the focus keyword), secondary, longTail and semantic. intent is one of Informational, Commercial, Transactional, Navigational. Never mention search volume, CPC, difficulty or rankings.",
  faqs: "faqs: 5-8 natural-language questions relevant to the page with concise answers (1-3 sentences) using ONLY facts present in the page content. Do not duplicate the existing FAQs. Never invent prices, specs or facts; if the page doesn't say, keep the answer general.",
};

export async function generateSeo(page: PageData, keyword: string, language: string, sections: Section[]) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new AiError("AI service is not configured.");
  const shape: Record<string, z.ZodTypeAny> = { overview: parts.overview };
  for (const s of sections) shape[s] = parts[s];
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
  });
  const instructions = `You are an expert SEO consultant. Analyze ONLY the webpage data provided and produce recommendations grounded in it. Never use imaginary information about the page.
Write all output in ${language}.
overview: mainTopic (short), searchIntent (Informational/Commercial/Transactional/Navigational + short reason), focusKeyword (use the user's keyword if given, otherwise infer the best one), keywordRelevance (1-2 sentences on how well the page currently targets the focus keyword, citing title/H1/content evidence).
${sections.map((s) => rules[s]).join("\n")}`;
  const input = `URL: ${page.url || "(pasted content)"}
User focus keyword: ${keyword || "(none - infer)"}
Existing title: ${page.title || "(none)"}
Existing meta description: ${page.description || "(none)"}
H1: ${page.h1.join(" | ") || "(none)"}
H2: ${page.h2.join(" | ") || "(none)"}
Word count: ${page.wordCount}
Existing FAQs: ${page.existingFaqs.join(" | ") || "(none)"}
Variation seed: ${Math.random().toString(36).slice(2, 8)}

PAGE CONTENT:
${page.content.slice(0, 12000)}`;
  try {
    const result = streamText({
      model: provider.responses("openai/gpt-6-astra"),
      instructions,
      messages: [{ role: "user", content: input }],
      output: Output.object({ schema: z.object(shape) }),
      maxRetries: 1,
      providerOptions: {
        openai: {
          store: false,
          forceReasoning: true,
          reasoningEffort: "low",
          reasoningSummary: "auto",
          include: ["reasoning.encrypted_content"],
        },
      },
    });
    return (await result.output) as Partial<SeoResults>;
  } catch (e) {
    console.error("AI generation failed", e);
    const status = (e as { statusCode?: number })?.statusCode;
    if (status === 429) throw new AiError("The AI is busy right now. Please wait a moment and try again.");
    if (status === 402 || status === 403) throw new AiError("AI credits are used up or AI access is paused for this workspace.");
    throw new AiError("The AI couldn't generate suggestions. Please try again.");
  }
}
