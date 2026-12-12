/**
 * Zero-API-key ArXiv Atom XML parser, BibTeX/RIS/APA/Obsidian compiler,
 * token-budgeted RAG chunker, and topic digest engine.
 */

import crypto from "node:crypto";

const ARXIV_API_BASE = "https://export.arxiv.org/api/query";
const CACHE_TTL_MS = 120_000;
const cache = new Map();

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "over", "under",
  "using", "based", "via", "towards", "toward", "through", "across", "between",
  "are", "was", "were", "have", "has", "can", "may", "such", "more", "most",
  "than", "when", "where", "which", "while", "their", "these", "those", "both",
  "paper", "propose", "proposed", "method", "methods", "results", "show", "shows",
  "approach", "model", "models", "system", "systems", "study", "work", "new",
]);

const SAMPLE_ENTRIES = [
  {
    arxivId: "1706.03762",
    versionedId: "1706.03762v7",
    title: "Attention Is All You Need",
    authors: [
      "Ashish Vaswani",
      "Noam Shazeer",
      "Niki Parmar",
      "Jakob Uszkoreit",
      "Llion Jones",
      "Aidan N. Gomez",
      "Lukasz Kaiser",
      "Illia Polosukhin",
    ],
    published: "2017-06-12T17:57:34Z",
    updated: "2023-08-02T00:41:18Z",
    primaryCategory: "cs.CL",
    categories: ["cs.CL", "cs.LG"],
    summary:
      "The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train.",
    comment: "15 pages, 5 figures",
    doi: null,
  },
  {
    arxivId: "2210.03629",
    versionedId: "2210.03629v3",
    title: "ReAct: Synergizing Reasoning and Acting in Language Models",
    authors: ["Shunyu Yao", "Jeffrey Zhao", "Dian Yu", "Nan Du", "Izhak Shafran", "Karthik Narasimhan", "Yuan Cao"],
    published: "2022-10-06T17:52:48Z",
    updated: "2023-03-10T18:10:12Z",
    primaryCategory: "cs.CL",
    categories: ["cs.CL", "cs.AI", "cs.LG"],
    summary:
      "While large language models (LLMs) have demonstrated impressive capabilities across tasks in language understanding and interactive decision making, their abilities for reasoning and acting have primarily been studied as separate topics. In this paper, we explore the use of LLMs to generate both reasoning traces and task-specific actions in an interleaved manner, allowing for greater synergy between the two.",
    comment: "ICLR 2023",
    doi: null,
  },
  {
    arxivId: "2005.11401",
    versionedId: "2005.11401v4",
    title: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks",
    authors: ["Patrick Lewis", "Ethan Perez", "Aleksandra Piktus", "Fabio Petroni", "Vladimir Karpukhin", "Douwe Kiela"],
    published: "2020-05-22T17:58:00Z",
    updated: "2021-04-12T18:01:00Z",
    primaryCategory: "cs.CL",
    categories: ["cs.CL", "cs.AI"],
    summary:
      "Large pre-trained language models have been shown to store factual knowledge in their parameters, and achieve state-of-the-art results when fine-tuned on downstream NLP tasks. However, their ability to access and precisely manipulate knowledge is still limited. We explore a general-purpose fine-tuning recipe for retrieval-augmented generation (RAG) models which combine pre-trained parametric and non-parametric memory for language generation.",
    comment: "NeurIPS 2020",
    doi: null,
  },
];

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function cleanWhitespace(str) {
  return decodeXmlEntities(str).replace(/\s+/g, " ").trim();
}

export function normalizeArxivId(input) {
  const raw = String(input || "").trim();
  if (!raw) return "";
  const urlMatch = raw.match(/arxiv\.org\/(?:abs|pdf|html)\/([^\s?#]+)/i);
  const candidate = (urlMatch ? urlMatch[1] : raw).replace(/^arXiv:/i, "").replace(/\.pdf$/i, "").trim();
  if (/^\d{4}\.\d{4,5}(v\d+)?$/i.test(candidate)) return candidate;
  if (/^[a-z-]+(\.[A-Z]{2})?\/\d{7}(v\d+)?$/i.test(candidate)) return candidate;
  return "";
}

function stripVersion(arxivId) {
  return String(arxivId || "").replace(/v\d+$/i, "");
}

function extractTagText(block, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)</${tagName}>`, "i");
  const m = block.match(re);
  return m ? cleanWhitespace(m[1]) : "";
}

export function parseAtomFeed(xmlText) {
  const xml = String(xmlText || "");
  const entries = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
  let match;
  while ((match = entryRegex.exec(xml)) !== null) {
    const block = match[1];
    const idUrl = extractTagText(block, "id");
    const versionedId = normalizeArxivId(idUrl) || idUrl.split("/abs/")[1] || "";
    const arxivId = stripVersion(versionedId);
    if (!arxivId) continue;

    const title = extractTagText(block, "title");
    const summary = extractTagText(block, "summary");
    const published = extractTagText(block, "published");
    const updated = extractTagText(block, "updated");
    const comment = extractTagText(block, "arxiv:comment") || null;
    const doi = extractTagText(block, "arxiv:doi") || null;

    const authors = [];
    const authorRegex = /<author>\s*<name>([\s\S]*?)<\/name>/gi;
    let aMatch;
    while ((aMatch = authorRegex.exec(block)) !== null) {
      const name = cleanWhitespace(aMatch[1]);
      if (name) authors.push(name);
    }

    const categories = [];
    const catRegex = /<category[^>]*term=["']([^"']+)["'][^>]*\/?>/gi;
    let cMatch;
    while ((cMatch = catRegex.exec(block)) !== null) {
      if (cMatch[1] && !categories.includes(cMatch[1])) {
        categories.push(cMatch[1]);
      }
    }

    const primMatch = block.match(/<arxiv:primary_category[^>]*term=["']([^"']+)["']/i);
    const primaryCategory = primMatch ? primMatch[1] : categories[0] || "cs.AI";

    entries.push({
      arxivId,
      versionedId: versionedId || arxivId,
      title,
      authors,
      published,
      updated,
      primaryCategory,
      categories,
      summary,
      comment,
      doi,
    });
  }
  return entries;
}

export function estimateTokens(text) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words * 1.33));
}

function splitSentences(text) {
  return String(text || "")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function buildCitations(entry) {
  const year = (entry.published || "2026").slice(0, 4);
  const firstAuthor = (entry.authors[0] || "unknown").split(/\s+/).pop().toLowerCase().replace(/[^a-z0-9]/g, "");
  const titleWord = (entry.title || "paper")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .find((w) => w.length > 3 && !STOPWORDS.has(w)) || "paper";
  const citationKey = `${firstAuthor}${year}${titleWord}`;
  const authorBib = entry.authors.join(" and ") || "Unknown";

  const bibtex = [
    `@article{${citationKey},`,
    `  title={${entry.title}},`,
    `  author={${authorBib}},`,
    `  journal={arXiv preprint arXiv:${entry.arxivId}},`,
    `  year={${year}},`,
    `  eprint={${entry.arxivId}},`,
    `  archivePrefix={arXiv},`,
    `  primaryClass={${entry.primaryCategory}},`,
    `  url={https://arxiv.org/abs/${entry.arxivId}}`,
    `}`,
  ].join("\n");

  const risAuthors = entry.authors.map((a) => `AU  - ${a}`).join("\n");
  const ris = [
    "TY  - ELEC",
    `TI  - ${entry.title}`,
    risAuthors,
    `PY  - ${year}`,
    `PB  - arXiv`,
    `UR  - https://arxiv.org/abs/${entry.arxivId}`,
    `N1  - arXiv:${entry.arxivId}`,
    "ER  -",
  ].filter(Boolean).join("\n");

  const apaAuthors =
    entry.authors.length > 3
      ? `${entry.authors.slice(0, 3).join(", ")}, et al.`
      : entry.authors.join(", ");
  const apa = `${apaAuthors} (${year}). ${entry.title}. arXiv preprint arXiv:${entry.arxivId}. https://arxiv.org/abs/${entry.arxivId}`;

  const obsidianNote = [
    "---",
    `arxiv_id: "${entry.arxivId}"`,
    `citation_key: "${citationKey}"`,
    `category: "${entry.primaryCategory}"`,
    `published: "${(entry.published || "").slice(0, 10)}"`,
    `pdf: "https://arxiv.org/pdf/${entry.arxivId}.pdf"`,
    "---",
    "",
    `# ${entry.title}`,
    "",
    `**Authors:** ${entry.authors.join(", ")}`,
    "",
    "## Abstract",
    entry.summary,
    "",
    "## BibTeX",
    "```bibtex",
    bibtex,
    "```",
  ].join("\n");

  return { citationKey, bibtex, ris, apa, obsidianNote };
}

export function chunkTextForRag(text, { arxivId, chunkTokens = 120 } = {}) {
  const maxTokens = Math.min(2048, Math.max(40, Number(chunkTokens) || 120));
  const sentences = splitSentences(text);
  const chunks = [];
  let buf = [];
  let tokCount = 0;

  for (const s of sentences) {
    const sTok = estimateTokens(s);
    if (buf.length > 0 && tokCount + sTok > maxTokens) {
      chunks.push({
        chunkIndex: chunks.length,
        arxivId,
        estimatedTokens: tokCount,
        text: buf.join(" "),
      });
      buf = [s];
      tokCount = sTok;
    } else {
      buf.push(s);
      tokCount += sTok;
    }
  }
  if (buf.length > 0) {
    chunks.push({
      chunkIndex: chunks.length,
      arxivId,
      estimatedTokens: tokCount,
      text: buf.join(" "),
    });
  }
  return chunks;
}

export function enrichPaper(entry, { chunkTokens = 120 } = {}) {
  const sentences = splitSentences(entry.summary);
  const tldr = sentences.slice(0, 2).join(" ") || entry.summary;
  const keyClaims = sentences.filter((s) =>
    /(propose|demonstrate|show|achieve|outperform|introduce|reduce|improve|find|present)/i.test(s)
  );
  const citations = buildCitations(entry);
  const ragChunks = chunkTextForRag(`${entry.title}. ${entry.summary}`, {
    arxivId: entry.arxivId,
    chunkTokens,
  });

  return {
    arxivId: entry.arxivId,
    versionedId: entry.versionedId,
    title: entry.title,
    authors: entry.authors,
    published: entry.published,
    updated: entry.updated,
    primaryCategory: entry.primaryCategory,
    categories: entry.categories,
    comment: entry.comment,
    doi: entry.doi,
    absUrl: `https://arxiv.org/abs/${entry.arxivId}`,
    pdfUrl: `https://arxiv.org/pdf/${entry.arxivId}.pdf`,
    tldr,
    keyClaims: keyClaims.length ? keyClaims : sentences.slice(0, 2),
    summary: entry.summary,
    ragTokenEstimate: estimateTokens(entry.summary),
    ragChunks,
    ...citations,
  };
}

function makeReceipt(payload) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex")
    .slice(0, 24);
}

async function fetchArxivXml(queryUrl) {
  const now = Date.now();
  const cached = cache.get(queryUrl);
  if (cached && now - cached.ts < CACHE_TTL_MS) {
    return { xml: cached.xml, cached: true };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const res = await fetch(queryUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "ArxivPulse-x402/1.0 (https://arxiv.psyverse.fun; mailto:gewenbo84@gmail.com)",
        Accept: "application/atom+xml, application/xml, text/xml",
      },
    });
    if (!res.ok) throw new Error(`ArXiv upstream HTTP ${res.status}`);
    const xml = await res.text();
    cache.set(queryUrl, { xml, ts: now });
    return { xml, cached: false };
  } finally {
    clearTimeout(timer);
  }
}

export function validateSearchParams({ q = "", category = "", limit = 5 }) {
  const cleanQ = String(q || "").trim();
  const cleanCat = String(category || "").trim();
  if (!cleanQ && !cleanCat) return "Provide 'q' (search query) or 'category' (e.g. cs.AI).";
  if (cleanQ.length > 200) return "Query 'q' must be <= 200 characters.";
  if (cleanCat && !/^[a-z-]+(\.[A-Z]{2})?$/i.test(cleanCat)) {
    return "Invalid ArXiv category format (example: cs.AI, cs.LG, cs.CL, stat.ML).";
  }
  const n = Number(limit);
  if (Number.isNaN(n) || n < 1 || n > 20) return "Parameter 'limit' must be between 1 and 20.";
  return null;
}

export function validatePaperParams({ id = "" }) {
  if (!normalizeArxivId(id)) {
    return "Invalid ArXiv 'id' or URL. Expected format like 1706.03762 or https://arxiv.org/abs/1706.03762.";
  }
  return null;
}

export async function runLiveSearch({ q = "", category = "", sortBy = "submittedDate", limit = 5 }) {
  const cleanQ = String(q || "").trim();
  const cleanCat = String(category || "").trim();
  const maxResults = Math.min(20, Math.max(1, Number(limit) || 5));
  const sort = sortBy === "relevance" ? "relevance" : "submittedDate";

  const parts = [];
  if (cleanQ) {
    const sanitized = cleanQ.replace(/[^\w\s.\-:/+]/g, " ").trim();
    parts.push(`all:${sanitized.includes(" ") ? `"${sanitized}"` : sanitized}`);
  }
  if (cleanCat) parts.push(`cat:${cleanCat}`);
  const searchQuery = parts.join(" AND ");

  const url = `${ARXIV_API_BASE}?search_query=${encodeURIComponent(searchQuery)}&start=0&max_results=${maxResults}&sortBy=${sort}&sortOrder=descending`;
  const started = Date.now();
  const { xml, cached } = await fetchArxivXml(url);
  const parsed = parseAtomFeed(xml).slice(0, maxResults);
  const papers = parsed.map((e) => enrichPaper(e));

  const out = {
    source: "export.arxiv.org",
    cached,
    latencyMs: Date.now() - started,
    query: { q: cleanQ || null, category: cleanCat || null, sortBy: sort, limit: maxResults },
    totalReturned: papers.length,
    papers,
  };
  return { ...out, auditReceipt: makeReceipt({ q: cleanQ, category: cleanCat, ids: papers.map((p) => p.arxivId) }) };
}

export async function runLivePaperDigest({ id, chunkTokens = 120 }) {
  const cleanId = normalizeArxivId(id);
  const url = `${ARXIV_API_BASE}?id_list=${encodeURIComponent(cleanId)}`;
  const started = Date.now();
  const { xml, cached } = await fetchArxivXml(url);
  const parsed = parseAtomFeed(xml);
  if (!parsed.length) {
    throw new Error(`Paper not found on ArXiv for id=${cleanId}`);
  }
  const paper = enrichPaper(parsed[0], { chunkTokens });
  return {
    source: "export.arxiv.org",
    cached,
    latencyMs: Date.now() - started,
    paper,
    auditReceipt: makeReceipt({ arxivId: paper.arxivId, updated: paper.updated }),
  };
}

export function buildTopicDigestFromPapers(papers, { topic = "", category = "cs.AI" } = {}) {
  const freq = new Map();
  for (const p of papers) {
    const words = `${p.title} ${p.summary}`
      .toLowerCase()
      .split(/[^a-z0-9-]+/)
      .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
    for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
  }
  const topKeywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([keyword, count]) => ({ keyword, count }));

  const markdownBrief = [
    `# ArxivPulse Research Briefing: ${topic || category}`,
    "",
    `Papers analyzed: ${papers.length}`,
    `Top keywords: ${topKeywords.map((k) => `${k.keyword} (${k.count})`).join(", ")}`,
    "",
    ...papers.map(
      (p, idx) =>
        `## ${idx + 1}. ${p.title} ([arXiv:${p.arxivId}](${p.absUrl}))\n- **Authors:** ${p.authors.slice(0, 4).join(", ")}${p.authors.length > 4 ? " et al." : ""}\n- **Category:** ${p.primaryCategory} | **Published:** ${(p.published || "").slice(0, 10)}\n- **TL;DR:** ${p.tldr}`
    ),
  ].join("\n");

  const combinedBibtex = papers.map((p) => p.bibtex).join("\n\n");
  const totalAbstractTokens = papers.reduce((acc, p) => acc + p.ragTokenEstimate, 0);

  return {
    topic: topic || null,
    category,
    paperCount: papers.length,
    totalAbstractTokens,
    topKeywords,
    markdownBrief,
    combinedBibtex,
    papers: papers.map((p) => ({
      arxivId: p.arxivId,
      title: p.title,
      authors: p.authors.slice(0, 5),
      published: p.published,
      primaryCategory: p.primaryCategory,
      tldr: p.tldr,
      absUrl: p.absUrl,
      pdfUrl: p.pdfUrl,
      citationKey: p.citationKey,
    })),
    auditReceipt: makeReceipt({ topic, category, ids: papers.map((p) => p.arxivId) }),
  };
}

export async function runLiveTopicDigest({ topic = "", category = "cs.AI", limit = 6 }) {
  const search = await runLiveSearch({ q: topic, category, sortBy: "submittedDate", limit });
  const digest = buildTopicDigestFromPapers(search.papers, { topic, category });
  return {
    source: "export.arxiv.org",
    cached: search.cached,
    latencyMs: search.latencyMs,
    ...digest,
  };
}

export function getSampleSearch() {
  const papers = SAMPLE_ENTRIES.map((e) => enrichPaper(e));
  return {
    source: "sample_cache",
    cached: true,
    latencyMs: 1,
    query: { q: "transformer attention rag", category: "cs.CL", sortBy: "relevance", limit: 3 },
    totalReturned: papers.length,
    papers,
    auditReceipt: makeReceipt({ sample: "search", ids: papers.map((p) => p.arxivId) }),
  };
}

export function getSamplePaper(id = "1706.03762") {
  const clean = stripVersion(normalizeArxivId(id) || "1706.03762");
  const found = SAMPLE_ENTRIES.find((e) => e.arxivId === clean) || SAMPLE_ENTRIES[0];
  return {
    source: "sample_cache",
    cached: true,
    latencyMs: 1,
    paper: enrichPaper(found),
    auditReceipt: makeReceipt({ sample: "paper", id: found.arxivId }),
  };
}

export function getSampleDigest() {
  const papers = SAMPLE_ENTRIES.map((e) => enrichPaper(e));
  return {
    source: "sample_cache",
    cached: true,
    latencyMs: 1,
    ...buildTopicDigestFromPapers(papers, { topic: "LLM Transformers & RAG", category: "cs.CL" }),
  };
}
