export type PageData = {
  url: string;
  title: string;
  description: string;
  h1: string[];
  h2: string[];
  content: string;
  wordCount: number;
  existingFaqs: string[];
  source: "url" | "manual";
};

export type Section = "titles" | "descriptions" | "keywords" | "faqs";
export const ALL_SECTIONS: Section[] = ["titles", "descriptions", "keywords", "faqs"];

export type KeywordItem = { keyword: string; intent: string };
export type SeoResults = {
  overview: { mainTopic: string; searchIntent: string; focusKeyword: string; keywordRelevance: string };
  titles: string[];
  descriptions: string[];
  keywords: { primary: KeywordItem[]; secondary: KeywordItem[]; longTail: KeywordItem[]; semantic: KeywordItem[] };
  faqs: { question: string; answer: string }[];
};

export const LANGUAGES = ["English", "Hindi", "Spanish", "French", "German", "Portuguese", "Italian", "Dutch", "Japanese", "Arabic"];
