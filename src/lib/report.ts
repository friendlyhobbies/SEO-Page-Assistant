import type { PageData, SeoResults } from "./seo-types";

export function buildReport(page: PageData, r: SeoResults): string {
  const L: string[] = [];
  const hr = "=".repeat(60);
  L.push("SEO PAGE ASSISTANT - SEO REPORT", hr);
  L.push(`Page: ${page.url || "(pasted content)"}`, `Generated: ${new Date().toLocaleString()}`, "");
  L.push("PAGE OVERVIEW", "-".repeat(60));
  L.push(`Existing title: ${page.title || "(none)"}`);
  L.push(`Existing meta description: ${page.description || "(none)"}`);
  L.push(`H1: ${page.h1.join(" | ") || "(none)"}`);
  L.push(`Word count: ${page.wordCount}`);
  L.push(`Main topic: ${r.overview.mainTopic}`, `Search intent: ${r.overview.searchIntent}`);
  L.push(`Focus keyword: ${r.overview.focusKeyword}`, `Keyword relevance: ${r.overview.keywordRelevance}`, "");
  L.push(titlesText(r), "", descriptionsText(r), "", keywordsText(r), "", faqsText(r), "");
  L.push(hr, "Keyword ideas are AI-generated suggestions; no search volume or ranking data is included.");
  return L.join("\n");
}

export const titlesText = (r: SeoResults) =>
  ["SEO TITLE SUGGESTIONS", ...r.titles.map((t, i) => `${i + 1}. ${t} (${t.length} chars)`)].join("\n");
export const descriptionsText = (r: SeoResults) =>
  ["META DESCRIPTION SUGGESTIONS", ...r.descriptions.map((t, i) => `${i + 1}. ${t} (${t.length} chars)`)].join("\n");
export const keywordsText = (r: SeoResults) =>
  [
    "RELATED KEYWORDS",
    ...(
      [
        ["Primary variations", r.keywords.primary],
        ["Secondary", r.keywords.secondary],
        ["Long-tail", r.keywords.longTail],
        ["Semantic & related", r.keywords.semantic],
      ] as const
    ).flatMap(([n, list]) => [`${n}:`, ...list.map((k) => `  - ${k.keyword} [${k.intent}]`)]),
  ].join("\n");
export const faqsText = (r: SeoResults) =>
  ["FAQ SUGGESTIONS", ...r.faqs.map((f, i) => `Q${i + 1}. ${f.question}\nA: ${f.answer}`)].join("\n");
