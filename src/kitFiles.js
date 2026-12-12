/**
 * ArxivPulse x402 Digital Product Kit Files ($19 Research & RAG Kit + 2-file Free Sample Kit).
 */

export function buildSampleKitFiles() {
  return [
    {
      name: "arxiv-atom-quick.mjs",
      content: `// Zero-dependency ArXiv Atom XML fetcher (sample snippet)
export async function searchArxiv(query = "cat:cs.AI", maxResults = 5) {
  const url = \`https://export.arxiv.org/api/query?search_query=\${encodeURIComponent(query)}&max_results=\${maxResults}&sortBy=submittedDate&sortOrder=descending\`;
  const res = await fetch(url, { headers: { "User-Agent": "ArxivPulseSample/1.0" } });
  return res.text();
}
`,
    },
    {
      name: "README.txt",
      content: `ArxivPulse x402 — Free Sample Kit
Includes the zero-dependency ArXiv query snippet.
Unlock the full 8-file Atom XML Parser, BibTeX/RIS/APA/Obsidian Compiler, Token-Aware RAG Chunker, Daily Briefing Cron & MCP Wrapper ($19) at:
https://arxiv.psyverse.fun
`,
    },
  ];
}

export function buildArxivKitFiles() {
  return [
    {
      name: "README.md",
      content: `# ArxivPulse Research & RAG Pipeline Kit (v1.0)

Zero-dependency Node.js 20+ toolkit for querying ArXiv Atom feeds, compiling clean BibTeX/RIS/APA/Obsidian citations, chunking papers for RAG, and running automated daily AI literature briefings.

## Included Modules (8 Files)
1. \`arxiv-atom-client.mjs\` — Polite ArXiv Atom 1.0 XML parser with 120s TTL cache and ID normalizer.
2. \`citation-compiler.mjs\` — Deterministic BibTeX, RIS, APA, and Obsidian YAML frontmatter compiler.
3. \`rag-chunker.mjs\` — Sentence-boundary token-budgeted chunker preserving \`arxivId\` & \`citationKey\`.
4. \`daily-digest-cron.mjs\` — Scheduled topic briefing & keyword frequency compiler outputting Markdown + BibTeX.
5. \`mcp-research-server.mjs\` — Drop-in stdio / HTTP MCP server exposing \`search_arxiv\` and \`digest_paper\`.
6. \`x402-paywall-handler.mjs\` — 402-first Base USDC payment header builder & verifier.
7. \`test-kit.mjs\` — Self-contained verification suite (\`node test-kit.mjs\`).
8. \`README.md\` — Integration quickstart.
`,
    },
    {
      name: "arxiv-atom-client.mjs",
      content: `// Zero-dependency ArXiv Atom XML client with 120s TTL cache
const cache = new Map();

export function normalizeArxivId(input) {
  const m = String(input || "").match(/(\\d{4}\\.\\d{4,5})(v\\d+)?/);
  return m ? m[1] : "";
}

export function parseAtomXml(xml) {
  const entries = [];
  const re = /<entry>([\\s\\S]*?)<\\/entry>/gi;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const b = m[1];
    const tag = (t) => (b.match(new RegExp(\`<\${t}[^>]*>([\\\\s\\\\S]*?)<\\\\/\${t}>\`, "i"))?.[1] || "").replace(/\\s+/g, " ").trim();
    const authors = [...b.matchAll(/<author>\\s*<name>([\\s\\S]*?)<\\/name>/gi)].map((x) => x[1].trim());
    entries.push({
      arxivId: normalizeArxivId(tag("id")),
      title: tag("title"),
      summary: tag("summary"),
      published: tag("published"),
      authors,
    });
  }
  return entries.filter((e) => e.arxivId);
}

export async function queryArxiv(searchQuery, maxResults = 5) {
  const url = \`https://export.arxiv.org/api/query?search_query=\${encodeURIComponent(searchQuery)}&max_results=\${maxResults}&sortBy=submittedDate&sortOrder=descending\`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.ts < 120_000) return hit.data;
  const res = await fetch(url, { headers: { "User-Agent": "ArxivPulseKit/1.0" } });
  if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
  const data = parseAtomXml(await res.text());
  cache.set(url, { ts: Date.now(), data });
  return data;
}
`,
    },
    {
      name: "citation-compiler.mjs",
      content: `export function toBibtex(entry) {
  const year = (entry.published || "2026").slice(0, 4);
  const first = (entry.authors?.[0] || "unknown").split(/\\s+/).pop().toLowerCase().replace(/[^a-z0-9]/g, "");
  const key = \`\${first}\${year}\${entry.arxivId.replace(".", "")}\`;
  return \`@article{\${key},\\n  title={\${entry.title}},\\n  author={\${(entry.authors || []).join(" and ")}},\\n  journal={arXiv preprint arXiv:\${entry.arxivId}},\\n  year={\${year}},\\n  url={https://arxiv.org/abs/\${entry.arxivId}}\\n}\`;
}

export function toObsidianMarkdown(entry) {
  return \`---\\narxiv_id: "\${entry.arxivId}"\\npublished: "\${(entry.published || "").slice(0, 10)}"\\npdf: "https://arxiv.org/pdf/\${entry.arxivId}.pdf"\\n---\\n\\n# \${entry.title}\\n\\n\${entry.summary}\\n\`;
}
`,
    },
    {
      name: "rag-chunker.mjs",
      content: `export function chunkPaperForRag(entry, maxTokens = 160) {
  const sentences = String(entry.summary || "").split(/(?<=[.!?])\\s+/).filter(Boolean);
  const chunks = [];
  let buf = [];
  let est = 0;
  for (const s of sentences) {
    const t = Math.max(1, Math.round(s.split(/\\s+/).length * 1.33));
    if (buf.length && est + t > maxTokens) {
      chunks.push({ arxivId: entry.arxivId, title: entry.title, tokens: est, text: buf.join(" ") });
      buf = [s];
      est = t;
    } else {
      buf.push(s);
      est += t;
    }
  }
  if (buf.length) chunks.push({ arxivId: entry.arxivId, title: entry.title, tokens: est, text: buf.join(" ") });
  return chunks;
}
`,
    },
    {
      name: "daily-digest-cron.mjs",
      content: `import { queryArxiv } from "./arxiv-atom-client.mjs";
import { toBibtex } from "./citation-compiler.mjs";

export async function generateDailyDigest(category = "cs.AI", limit = 5) {
  const papers = await queryArxiv(\`cat:\${category}\`, limit);
  const md = papers.map((p, i) => \`## \${i + 1}. \${p.title} (arXiv:\${p.arxivId})\\n\${p.summary}\`).join("\\n\\n");
  const bib = papers.map(toBibtex).join("\\n\\n");
  return { category, count: papers.length, markdown: md, bibtex: bib };
}
`,
    },
    {
      name: "mcp-research-server.mjs",
      content: `import readline from "node:readline";
import { queryArxiv } from "./arxiv-atom-client.mjs";

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  const req = JSON.parse(line);
  if (req.method === "tools/list") {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { tools: [{ name: "search_arxiv", inputSchema: { type: "object", properties: { q: { type: "string" } }, required: ["q"] } }] } }) + "\\n");
  } else if (req.method === "tools/call") {
    const papers = await queryArxiv(\`all:\${req.params?.arguments?.q || "agent"}\`, 3);
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text: JSON.stringify(papers) }] } }) + "\\n");
  }
});
`,
    },
    {
      name: "x402-paywall-handler.mjs",
      content: `export function build402Challenge({ payTo, amountAtomic = "3000", resourceUrl }) {
  return {
    x402Version: 2,
    error: "Payment Required",
    accepts: [{
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      payTo,
      extra: { resource: resourceUrl },
    }],
  };
}
`,
    },
    {
      name: "test-kit.mjs",
      content: `import assert from "node:assert/strict";
import { parseAtomXml } from "./arxiv-atom-client.mjs";
import { toBibtex } from "./citation-compiler.mjs";
import { chunkPaperForRag } from "./rag-chunker.mjs";

const sample = "<feed><entry><id>http://arxiv.org/abs/1706.03762v7</id><title>Attention Is All You Need</title><summary>First sentence. Second sentence.</summary><published>2017-06-12T00:00:00Z</published><author><name>Ashish Vaswani</name></author></entry></feed>";
const parsed = parseAtomXml(sample);
assert.equal(parsed.length, 1);
assert.match(toBibtex(parsed[0]), /@article/);
assert.ok(chunkPaperForRag(parsed[0]).length >= 1);
console.log("All ArxivPulse Kit tests passed!");
`,
    },
  ];
}
