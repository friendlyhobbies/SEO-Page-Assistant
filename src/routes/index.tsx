import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  Check, Copy, Download, FileText, HelpCircle, KeyRound, Loader2, Pencil, RefreshCw, Search, Sparkles, Type, ClipboardPaste, AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { extractPage, generateSuggestions } from "@/lib/seo.functions";
import { ALL_SECTIONS, LANGUAGES, type PageData, type SeoResults, type Section } from "@/lib/seo-types";
import { buildReport, descriptionsText, faqsText, keywordsText, titlesText } from "@/lib/report";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SEO Page Assistant — AI SEO titles, meta descriptions & FAQs" },
      { name: "description", content: "Enter a webpage URL and get AI SEO titles, meta descriptions, keyword ideas and FAQs based on the real page content." },
      { property: "og:title", content: "SEO Page Assistant" },
      { property: "og:description", content: "Analyze your webpage and improve its SEO with AI recommendations grounded in your real content." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

async function copy(text: string, label = "Copied to clipboard") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(label);
  } catch {
    toast.error("Couldn't copy. Please select the text and copy it manually.");
  }
}

function Index() {
  const extract = useServerFn(extractPage);
  const generate = useServerFn(generateSuggestions);
  const [url, setUrl] = useState("");
  const [keyword, setKeyword] = useState("");
  const [language, setLanguage] = useState("English");
  const [stage, setStage] = useState<"idle" | "fetching" | "generating">("idle");
  const [error, setError] = useState<string | null>(null);
  const [showPaste, setShowPaste] = useState(false);
  const [pasted, setPasted] = useState("");
  const [page, setPage] = useState<PageData | null>(null);
  const [results, setResults] = useState<SeoResults | null>(null);
  const [regen, setRegen] = useState<Section | null>(null);

  async function runGenerate(p: PageData) {
    setStage("generating");
    const res = await generate({ data: { page: p, keyword, language, sections: ALL_SECTIONS } });
    if (!res.ok) throw new Error(res.error);
    setResults(res.data as SeoResults);
  }

  async function analyze(manual: boolean) {
    setError(null);
    if (!manual && !url.trim()) return setError("Please enter a webpage URL.");
    setResults(null);
    setPage(null);
    try {
      setStage("fetching");
      const ex = await extract({ data: manual ? { url: url.trim(), manualContent: pasted } : { url } });
      if (!ex.ok) {
        setError(ex.error);
        if (ex.canPaste) setShowPaste(true);
        return;
      }
      setPage(ex.data);
      await runGenerate(ex.data);
      setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(/fetch|network/i.test(msg) ? "Network error. Please check your connection and try again." : msg || "Something went wrong.");
    } finally {
      setStage("idle");
    }
  }

  async function regenerate(section: Section) {
    if (!page || !results) return;
    setRegen(section);
    try {
      const res = await generate({ data: { page, keyword, language, sections: [section] } });
      if (!res.ok) throw new Error(res.error);
      setResults({ ...results, [section]: res.data[section] } as SeoResults);
      toast.success("New suggestions generated");
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "Network error. Please try again.");
    } finally {
      setRegen(null);
    }
  }

  function download() {
    if (!page || !results) return;
    const blob = new Blob([buildReport(page, results)], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    let host = "page";
    try { host = new URL(page.url).hostname; } catch { /* manual */ }
    a.download = `seo-report-${host}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const busy = stage !== "idle";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/80 backdrop-blur sticky top-0 z-20">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2.5 px-4">
          <div className="grid size-9 place-items-center rounded-xl bg-gradient-brand text-primary-foreground shadow-glow">
            <Search className="size-4.5" strokeWidth={2.5} />
          </div>
          <span className="font-display text-lg font-bold tracking-tight">SEO Page Assistant</span>
        </div>
      </header>

      <section className="bg-muted border-b">
        <div className="mx-auto max-w-3xl px-4 py-14 md:py-20 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
            <Sparkles className="size-3.5" /> AI-powered page analysis
          </span>
          <h1 className="mt-5 text-3xl md:text-5xl font-bold leading-tight">
            Analyze Your Webpage & <span className="text-gradient-brand">Improve Its SEO</span>
          </h1>
          <p className="mt-4 text-muted-foreground md:text-lg">
            Get titles, meta descriptions, keyword ideas and FAQs written from your page's real content.
          </p>

          <form
            onSubmit={(e) => { e.preventDefault(); analyze(false); }}
            className="mt-9 rounded-2xl border bg-card p-4 md:p-5 text-left shadow-card space-y-3"
          >
            <label className="text-sm font-semibold" htmlFor="url">Webpage URL</label>
            <Input id="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/your-page" className="h-12 text-base" disabled={busy} />
            <div className="grid gap-3 md:grid-cols-[1fr_200px]">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold" htmlFor="kw">Focus keyword <span className="font-normal text-muted-foreground">(optional)</span></label>
                <Input id="kw" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="e.g. running shoes for beginners" className="h-11" disabled={busy} />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Language</label>
                <Select value={language} onValueChange={setLanguage} disabled={busy}>
                  <SelectTrigger className="h-11" aria-label="Language"><SelectValue /></SelectTrigger>
                  <SelectContent>{LANGUAGES.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <Button type="submit" disabled={busy} className="h-12 w-full bg-gradient-brand text-base font-semibold shadow-glow hover:opacity-95">
              {busy ? <><Loader2 className="animate-spin" /> {stage === "fetching" ? "Reading webpage…" : "Generating recommendations…"}</> : <>Analyze My Page</>}
            </Button>

            {error && (
              <div role="alert" className="flex gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                <AlertCircle className="size-4 mt-0.5 shrink-0" /> <span>{error}</span>
              </div>
            )}

            <button type="button" onClick={() => setShowPaste((s) => !s)} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <ClipboardPaste className="size-4" /> {showPaste ? "Hide manual content" : "Paste page content manually instead"}
            </button>
            {showPaste && (
              <div className="space-y-2 rounded-xl bg-muted p-3">
                <p className="text-sm text-muted-foreground">Copy the text of your webpage and paste it below. The AI will analyze only this content.</p>
                <Textarea value={pasted} onChange={(e) => setPasted(e.target.value)} rows={8} placeholder="Paste your page content here…" className="bg-card" disabled={busy} />
                <Button type="button" variant="secondary" disabled={busy || !pasted.trim()} onClick={() => analyze(true)} className="border">
                  Analyze Pasted Content
                </Button>
              </div>
            )}
          </form>
        </div>
      </section>

      {stage === "generating" && !results && (
        <div className="mx-auto max-w-6xl px-4 py-10 grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-56 animate-pulse rounded-2xl bg-muted" />)}
        </div>
      )}

      {page && results && (
        <main id="results" className="mx-auto max-w-6xl px-4 py-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">Your SEO recommendations</h2>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => copy([titlesText(results), descriptionsText(results), keywordsText(results), faqsText(results)].join("\n\n"), "All results copied")}>
                <Copy /> Copy All
              </Button>
              <Button onClick={download} className="bg-gradient-brand shadow-glow"><Download /> Download SEO Report</Button>
            </div>
          </div>

          <Overview page={page} r={results} />

          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard icon={<Type />} title="SEO Title Suggestions" busy={regen === "titles"} onRegen={() => regenerate("titles")} onCopy={() => copy(titlesText(results), "Titles copied")}>
              {results.titles.map((t, i) => (
                <EditableItem key={`${i}-${t}`} value={t} ideal={[50, 60]} onSave={(v) => setResults({ ...results, titles: results.titles.map((x, j) => (j === i ? v : x)) })} />
              ))}
            </SectionCard>
            <SectionCard icon={<FileText />} title="Meta Description Suggestions" busy={regen === "descriptions"} onRegen={() => regenerate("descriptions")} onCopy={() => copy(descriptionsText(results), "Descriptions copied")}>
              {results.descriptions.map((t, i) => (
                <EditableItem key={`${i}-${t}`} value={t} ideal={[140, 160]} onSave={(v) => setResults({ ...results, descriptions: results.descriptions.map((x, j) => (j === i ? v : x)) })} />
              ))}
            </SectionCard>
          </div>

          <SectionCard icon={<KeyRound />} title="Related Keywords" busy={regen === "keywords"} onRegen={() => regenerate("keywords")} onCopy={() => copy(keywordsText(results), "Keywords copied")}
            note="AI-generated keyword ideas only — no search volume or ranking data.">
            <div className="grid gap-4 md:grid-cols-2">
              {([["primary", "Primary keyword variations"], ["secondary", "Secondary keywords"], ["longTail", "Long-tail keywords"], ["semantic", "Semantic & related"]] as const).map(([k, label]) => (
                <div key={k} className="rounded-xl bg-muted p-4">
                  <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</h4>
                  <ul className="space-y-1.5">
                    {results.keywords[k].map((item, i) => (
                      <li key={i} className="group flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-sm border">
                        <span className="font-medium">{item.keyword}</span>
                        <span className="flex items-center gap-1.5">
                          <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">{item.intent}</span>
                          <button aria-label={`Copy ${item.keyword}`} onClick={() => copy(item.keyword)} className="text-muted-foreground hover:text-primary"><Copy className="size-3.5" /></button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard icon={<HelpCircle />} title="FAQ Suggestions" busy={regen === "faqs"} onRegen={() => regenerate("faqs")} onCopy={() => copy(faqsText(results), "FAQs copied")}>
            {results.faqs.map((f, i) => (
              <FaqItem key={`${i}-${f.question}`} faq={f} onSave={(v) => setResults({ ...results, faqs: results.faqs.map((x, j) => (j === i ? v : x)) })} />
            ))}
          </SectionCard>
        </main>
      )}

      <footer className="border-t py-6 text-center text-xs text-muted-foreground">SEO Page Assistant · Recommendations are AI-generated from your page content.</footer>
    </div>
  );
}

function Overview({ page, r }: { page: PageData; r: SeoResults }) {
  const rows: [string, string][] = [
    ["Existing title", page.title || "Not found"],
    ["Existing description", page.description || "Not found"],
    ["H1", page.h1.join(" · ") || "Not found"],
    ["Word count", String(page.wordCount)],
    ["Main topic", r.overview.mainTopic],
    ["Search intent", r.overview.searchIntent],
    ["Focus keyword", r.overview.focusKeyword],
    ["Keyword relevance", r.overview.keywordRelevance],
  ];
  return (
    <div className="rounded-2xl border bg-muted p-5">
      <h3 className="text-base font-bold mb-3">Page Overview {page.source === "manual" && <span className="ml-2 text-xs font-medium text-muted-foreground">(from pasted content)</span>}</h3>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{k}</dt>
            <dd className="mt-0.5 text-sm break-words">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function SectionCard({ icon, title, children, busy, onRegen, onCopy, note }: { icon: ReactNode; title: string; children: ReactNode; busy: boolean; onRegen: () => void; onCopy: () => void; note?: string }) {
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2.5 text-lg font-bold">
          <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground [&_svg]:size-4">{icon}</span>{title}
        </h3>
        <div className="flex gap-1.5">
          <Button size="sm" variant="ghost" onClick={onCopy} disabled={busy}><Copy /> Copy all</Button>
          <Button size="sm" variant="outline" onClick={onRegen} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Regenerate
          </Button>
        </div>
      </div>
      {note && <p className="mb-3 text-xs text-muted-foreground">{note}</p>}
      <div className={`space-y-2.5 transition-opacity ${busy ? "opacity-40 pointer-events-none" : ""}`}>{children}</div>
    </section>
  );
}

function CountBadge({ n, ideal }: { n: number; ideal: [number, number] }) {
  const ok = n >= ideal[0] - 10 && n <= ideal[1];
  return (
    <span className={`text-xs font-semibold ${ok ? "text-success" : "text-warning"}`} title={`Recommended: ${ideal[0]}–${ideal[1]} characters`}>
      {n} chars
    </span>
  );
}

function EditableItem({ value, ideal, onSave }: { value: string; ideal: [number, number]; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  return (
    <div className="rounded-xl border bg-muted/50 p-3.5">
      {editing ? (
        <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} className="bg-card" autoFocus aria-label="Edit suggestion" />
      ) : (
        <p className="text-sm leading-relaxed">{value}</p>
      )}
      <div className="mt-2 flex items-center justify-between">
        <CountBadge n={editing ? draft.length : value.length} ideal={ideal} />
        <div className="flex gap-1">
          {editing ? (
            <>
              <Button size="sm" variant="ghost" onClick={() => { setDraft(value); setEditing(false); }}>Cancel</Button>
              <Button size="sm" onClick={() => { onSave(draft.trim() || value); setEditing(false); }}><Check /> Save</Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="ghost" onClick={() => { setDraft(value); setEditing(true); }}><Pencil /> Edit</Button>
              <Button size="sm" variant="ghost" onClick={() => copy(value)}><Copy /> Copy</Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FaqItem({ faq, onSave }: { faq: { question: string; answer: string }; onSave: (v: { question: string; answer: string }) => void }) {
  const [editing, setEditing] = useState(false);
  const [q, setQ] = useState(faq.question);
  const [a, setA] = useState(faq.answer);
  return (
    <div className="rounded-xl border bg-muted/50 p-4">
      {editing ? (
        <div className="space-y-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} className="bg-card font-semibold" aria-label="Edit question" />
          <Textarea value={a} onChange={(e) => setA(e.target.value)} rows={3} className="bg-card" aria-label="Edit answer" />
        </div>
      ) : (
        <>
          <p className="font-semibold">{faq.question}</p>
          <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{faq.answer}</p>
        </>
      )}
      <div className="mt-2 flex justify-end gap-1">
        {editing ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            <Button size="sm" onClick={() => { onSave({ question: q.trim() || faq.question, answer: a.trim() || faq.answer }); setEditing(false); }}><Check /> Save</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => { setQ(faq.question); setA(faq.answer); setEditing(true); }}><Pencil /> Edit</Button>
            <Button size="sm" variant="ghost" onClick={() => copy(`Q: ${faq.question}\nA: ${faq.answer}`)}><Copy /> Copy</Button>
          </>
        )}
      </div>
    </div>
  );
}
