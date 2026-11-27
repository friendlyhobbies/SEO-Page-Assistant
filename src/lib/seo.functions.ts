import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { PageData, SeoResults, Section } from "./seo-types";

type Ok<T> = { ok: true; data: T };
type Fail = { ok: false; error: string; canPaste?: boolean };

export const extractPage = createServerFn({ method: "POST" })
  .inputValidator((d: { url?: string; manualContent?: string }) =>
    z.object({ url: z.string().max(2000).optional(), manualContent: z.string().max(100000).optional() }).parse(d),
  )
  .handler(async ({ data }): Promise<Ok<PageData> | Fail> => {
    const { fetchPage, FetchPageError } = await import("./extract.server");
    if (data.manualContent !== undefined) {
      const text = data.manualContent.replace(/\s+/g, " ").trim();
      const words = text ? text.split(" ").length : 0;
      if (words < 30) return { ok: false, error: "Please paste at least 30 words of page content." };
      const lines = data.manualContent.split("\n").map((l) => l.trim()).filter(Boolean);
      return {
        ok: true,
        data: {
          url: data.url ?? "",
          title: "",
          description: "",
          h1: lines[0] && lines[0].length < 120 ? [lines[0]] : [],
          h2: [],
          content: text.slice(0, 15000),
          wordCount: words,
          existingFaqs: lines.filter((l) => l.endsWith("?") && l.length < 200).slice(0, 20),
          source: "manual",
        },
      };
    }
    try {
      return { ok: true, data: await fetchPage(data.url ?? "") };
    } catch (e) {
      if (e instanceof FetchPageError) {
        const invalid = e.message.startsWith("Please enter") || e.message.includes("private or local");
        return { ok: false, error: e.message, canPaste: !invalid };
      }
      console.error(e);
      return { ok: false, error: "Something went wrong while reading the page.", canPaste: true };
    }
  });

const pageSchema = z.object({
  url: z.string(),
  title: z.string(),
  description: z.string(),
  h1: z.array(z.string()),
  h2: z.array(z.string()),
  content: z.string().max(20000),
  wordCount: z.number(),
  existingFaqs: z.array(z.string()),
  source: z.enum(["url", "manual"]),
});

export const generateSuggestions = createServerFn({ method: "POST" })
  .inputValidator((d: { page: PageData; keyword: string; language: string; sections: Section[] }) =>
    z
      .object({
        page: pageSchema,
        keyword: z.string().max(100),
        language: z.string().max(40),
        sections: z.array(z.enum(["titles", "descriptions", "keywords", "faqs"])).min(1),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<Ok<Partial<SeoResults>> | Fail> => {
    const { generateSeo, AiError } = await import("./ai.server");
    try {
      return { ok: true, data: await generateSeo(data.page, data.keyword, data.language, data.sections) };
    } catch (e) {
      return { ok: false, error: e instanceof AiError ? e.message : "AI generation failed. Please try again." };
    }
  });
