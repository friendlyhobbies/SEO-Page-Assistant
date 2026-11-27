import { isBlockedHostname, isPrivateIPv4, isPrivateIPv6, normalizeUrl } from "./url-safety";
import type { PageData } from "./seo-types";

export class FetchPageError extends Error {}

async function resolvesToPrivate(host: string): Promise<boolean> {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) return false; // already checked
  for (const type of ["A", "AAAA"]) {
    try {
      const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, {
        headers: { accept: "application/dns-json" },
      });
      if (!r.ok) continue;
      const j = (await r.json()) as { Answer?: { type: number; data: string }[] };
      for (const a of j.Answer ?? []) {
        if (a.type === 1 && isPrivateIPv4(a.data)) return true;
        if (a.type === 28 && isPrivateIPv6(a.data)) return true;
      }
    } catch {
      /* ignore DNS lookup failures */
    }
  }
  return false;
}

async function assertSafe(u: URL) {
  if (isBlockedHostname(u.hostname) || (await resolvesToPrivate(u.hostname))) {
    throw new FetchPageError("This address points to a private or local network and can't be analyzed.");
  }
}

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));

const stripTags = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

function metaContent(html: string, name: string): string {
  const re = new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  if (!tag) return "";
  return decode(tag.match(/content=["']([^"']*)["']/i)?.[1] ?? "").trim();
}

export function parseHtml(html: string, url: string): PageData {
  const title = stripTags(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const description = metaContent(html, "description") || metaContent(html, "og:description");
  let body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  body = body.replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  const main = body.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? body.match(/<article[^>]*>([\s\S]*?)<\/article>/i)?.[1];
  const contentHtml = (main && stripTags(main).split(" ").length > 80 ? main : body)
    .replace(/<(nav|footer|header|aside)[\s\S]*?<\/\1>/gi, " ");
  const h1 = [...body.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => stripTags(m[1]!)).filter(Boolean);
  const h2 = [...body.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => stripTags(m[1]!)).filter(Boolean);
  const text = stripTags(contentHtml.replace(/<\/(p|div|li|h\d|tr|section)>/gi, "\n"));
  const faqs: string[] = [];
  for (const m of html.matchAll(/"@type"\s*:\s*"Question"[\s\S]*?"name"\s*:\s*"([^"]+)"/g)) faqs.push(decode(m[1]!));
  for (const h of [...h2, ...[...body.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)].map((m) => stripTags(m[1]!))])
    if (h.endsWith("?") && !faqs.includes(h)) faqs.push(h);
  return {
    url,
    title,
    description,
    h1: h1.slice(0, 5),
    h2: h2.slice(0, 30),
    content: text.slice(0, 15000),
    wordCount: text ? text.split(/\s+/).length : 0,
    existingFaqs: faqs.slice(0, 20),
    source: "url",
  };
}

export async function fetchPage(input: string): Promise<PageData> {
  let u = normalizeUrl(input);
  if (!u) throw new FetchPageError("Please enter a valid web address, like https://example.com/page.");
  let res: Response | null = null;
  for (let i = 0; i < 5; i++) {
    await assertSafe(u);
    try {
      res = await fetch(u.toString(), {
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; SEOPageAssistant/1.0; +https://lovable.app)",
          accept: "text/html,application/xhtml+xml",
          "accept-language": "en;q=0.9,*;q=0.5",
        },
      });
    } catch {
      throw new FetchPageError("We couldn't reach this website. It may be offline, slow, or blocking automated visits.");
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      const next = normalizeUrl(new URL(res.headers.get("location")!, u).toString());
      if (!next) throw new FetchPageError("The page redirected to an unsupported address.");
      u = next;
      continue;
    }
    break;
  }
  if (!res) throw new FetchPageError("Too many redirects.");
  if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 503)
    throw new FetchPageError(`This website blocked our request (status ${res.status}). It may not allow automated visits.`);
  if (!res.ok) throw new FetchPageError(`The page returned an error (status ${res.status}).`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("html")) throw new FetchPageError("This address isn't a regular web page (no HTML content found).");
  const html = (await res.text()).slice(0, 2_000_000);
  const page = parseHtml(html, u.toString());
  if (page.wordCount < 30)
    throw new FetchPageError("We found almost no readable text on this page. It may load its content with scripts.");
  return page;
}
