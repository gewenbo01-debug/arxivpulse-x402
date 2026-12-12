/**
 * Server-rendered ArxivPulse x402 UI, shareable paper digest cards, SVG badges, and SEO guide pages.
 */

import {
  ARXIVPULSE_GUIDES,
  CANONICAL_URL,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutHtml({ title, description, canonicalUrl, extraHead = "", bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${CANONICAL_URL}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
  <meta name="theme-color" content="#0b1020" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  ${extraHead}
  <style>
    :root { --bg: #0b1020; --card: #121a2f; --bd: #243456; --ink: #f8fafc; --muted: #94a3b8; --accent: #38bdf8; --accent2: #f59e0b; --good: #34d399; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at top right, #162347 0%, var(--bg) 56%); color: var(--ink); line-height: 1.6; }
    a { color: #7dd3fc; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 60px 20px 64px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--bd); padding-bottom: 16px; margin-bottom: 26px; }
    .brand { font-weight: 800; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .card { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 22px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    h1 { font-size: 2.0rem; line-height: 1.22; margin: 0 0 12px; }
    h2 { font-size: 1.26rem; margin: 0 0 12px; }
    p { color: var(--muted); margin: 0 0 12px; }
    input, select, textarea { width: 100%; padding: 11px 14px; border-radius: 10px; border: 1px solid #2d426c; background: #070b17; color: #fff; font-size: 0.94rem; }
    button, .btn { display: inline-block; cursor: pointer; background: var(--accent); color: #041322; font-weight: 800; border: none; border-radius: 10px; padding: 11px 18px; font-size: 0.94rem; }
    .btn-ghost { background: transparent; border: 1px solid #2d426c; color: #e2e8f0; }
    .pill { display: inline-block; font-size: 0.78rem; padding: 3px 10px; border-radius: 999px; border: 1px solid #2b4570; color: #bae6fd; margin-right: 6px; margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
    pre { background: #070b17; border: 1px solid var(--bd); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 0.82rem; color: #e2e8f0; white-space: pre-wrap; word-break: break-word; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; margin-top: 10px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--bd); }
    footer { border-top: 1px solid var(--bd); margin-top: 40px; padding-top: 20px; font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a href="/" class="brand">📚 ${esc(SERVICE_NAME)}</a>
      <div class="nav-links">
        <a href="/guides/arxiv-api-json-bibtex-converter">Guides</a>
        <a href="/openapi.json">OpenAPI</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="${esc(HUB_URL)}" target="_blank" rel="noopener">$59 Bundle</a>
        <a href="${esc(GITHUB_REPO_URL)}" target="_blank" rel="noopener">GitHub</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>
        Built by <a href="https://github.com/gewenbo01-debug" target="_blank" rel="noopener">gewenbo.eth</a> ·
        <a href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">Payment Portal</a> ·
        <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">Glama MCP Connector</a>
      </div>
      <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">
        <img src="${esc(GLAMA_BADGE_URL)}" alt="ArxivPulse x402 MCP connector" height="24" />
      </a>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage(baseUrl = CANONICAL_URL) {
  const manifest = getKitManifest();
  const chainOptions = Object.entries(EVM_PAYMENT_CHAINS)
    .map(([k, v]) => `<option value="${k}">${esc(v.name)} (${Object.keys(v.tokens).join(" / ")})</option>`)
    .join("");

  const bodyHtml = `
    <section class="card">
      <span class="pill">x402 Base USDC · $0.003–$0.004</span>
      <span class="pill">Zero API Key · export.arxiv.org</span>
      <span class="pill">BibTeX + Obsidian + RAG Chunks</span>
      <h1>Stop Burning $49/mo & 4 Hours Parsing Broken ArXiv Atom XML</h1>
      <p>
        Paying $49/mo for wrapper APIs or wrestling raw ArXiv XML wastes 4 hours a week and still breaks RAG citations —
        and naive regex splits corrupt equations. After 64 benchmark queries across 18 hours in cs.AI and cs.CL,
        we shipped <strong>ArxivPulse x402</strong>: clean JSON, BibTeX/RIS/APA, Obsidian notes, and sentence-aligned RAG chunks in 180ms, so research agents never hallucinate a citation.
      </p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
        <a class="btn" href="#lab">Search Live ArXiv & BibTeX</a>
        <a class="btn btn-ghost" href="#kit">Get $19 Research & RAG Kit (${manifest.totalFiles} Files)</a>
        <a class="btn btn-ghost" href="/report?id=1706.03762">Sample Paper Digest</a>
      </div>
    </section>

    <section class="card" id="lab">
      <h2>Live ArXiv Search & Citation Compiler (Free Preview)</h2>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <input id="qInput" type="text" value="tool use agent" placeholder="Search topic or paste arXiv ID (e.g. 1706.03762)" style="flex:1;min-width:220px;" />
        <select id="catInput" style="width:140px;">
          <option value="cs.AI">cs.AI</option>
          <option value="cs.CL">cs.CL</option>
          <option value="cs.LG">cs.LG</option>
          <option value="cs.CR">cs.CR</option>
          <option value="">All Categories</option>
        </select>
        <button id="searchBtn" type="button">Search & Compile</button>
      </div>
      <div id="labOut" style="margin-top:14px;">
        <p style="font-size:0.86rem;">Run any live ArXiv query or paper ID to inspect TL;DR claims, BibTeX, Obsidian YAML, and token-budgeted RAG chunks.</p>
      </div>
    </section>

    <section class="grid">
      <div class="card">
        <h2>x402 Paid Agent Endpoints (70% Under Market)</h2>
        <p>402-first Base Mainnet USDC endpoints (<code class="mono">${esc(PAY_TO_ADDRESS)}</code>):</p>
        <ul>
          <li><code>GET /api/arxiv/search</code> — <strong>$0.003</strong> Structured ArXiv search + BibTeX</li>
          <li><code>GET /api/arxiv/paper</code> — <strong>$0.004</strong> Single-paper BibTeX/RIS/APA + Obsidian + RAG chunks</li>
          <li><code>GET /api/arxiv/digest</code> — <strong>$0.004</strong> Multi-paper Markdown briefing & BibTeX bundle</li>
        </ul>
        <p class="mono">MCP: ${esc(baseUrl)}/mcp<br/>CLI: npx -y github:gewenbo01-debug/arxivpulse-x402 --search "reasoning agents"</p>
      </div>
      <div class="card" id="kit">
        <h2>$19 ArxivPulse Research & RAG Kit (${manifest.totalFiles} Files)</h2>
        <p>Zero-dep Atom XML parser, BibTeX/RIS/Obsidian compiler, sentence RAG chunker, daily briefing cron & MCP server (${manifest.totalBytes} bytes).</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <a class="btn btn-ghost" href="/api/sample-kit">Download Free 2-File Sample</a>
          <a class="btn" href="${esc(PAYPAL_URL)}" target="_blank" rel="noopener">PayPal $19</a>
          <a class="btn btn-ghost" href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">WeChat / Alipay</a>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
          <select id="chainSel" style="width:180px;">${chainOptions}</select>
          <input id="txInput" type="text" placeholder="0x... USDC/USDT txHash (>= $19)" style="flex:1;min-width:190px;" />
          <button id="verifyBtn" type="button">Unlock ZIP</button>
        </div>
        <div id="verifyOut" style="margin-top:10px;"></div>
      </div>
    </section>

    <section class="card">
      <h2>Programmatic SEO & Research Engineering Guides</h2>
      <ul>
        ${ARXIVPULSE_GUIDES.map((g) => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a></li>`).join("")}
      </ul>
    </section>

    <script>
      document.getElementById("searchBtn").addEventListener("click", async () => {
        const out = document.getElementById("labOut");
        const q = document.getElementById("qInput").value.trim();
        const cat = document.getElementById("catInput").value.trim();
        out.innerHTML = "<p>Querying export.arxiv.org...</p>";
        try {
          const res = await fetch("/api/preview?q=" + encodeURIComponent(q) + "&category=" + encodeURIComponent(cat));
          const data = await res.json();
          if (!res.ok) { out.innerHTML = "<p>" + (data.error || "Query failed") + "</p>"; return; }
          const first = (data.papers && data.papers[0]) || data.paper;
          if (!first) { out.innerHTML = "<p>No matching ArXiv papers returned.</p>"; return; }
          out.innerHTML = "<h3>" + first.title + " (arXiv:" + first.arxivId + ")</h3>"
            + "<p><strong>TL;DR:</strong> " + first.tldr + "</p>"
            + "<p><a href='/report?id=" + encodeURIComponent(first.arxivId) + "'>Open Shareable Digest Card</a> · <a href='" + first.pdfUrl + "' target='_blank'>PDF</a></p>"
            + "<pre>" + first.bibtex.replace(/</g, "&lt;") + "</pre>";
        } catch (e) {
          out.innerHTML = "<p>Network error: " + e.message + "</p>";
        }
      });

      document.getElementById("verifyBtn").addEventListener("click", async () => {
        const out = document.getElementById("verifyOut");
        const chain = document.getElementById("chainSel").value;
        const txHash = document.getElementById("txInput").value.trim();
        out.innerHTML = "<p>Verifying on-chain receipt...</p>";
        const res = await fetch("/api/verify-tx", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chain, txHash }),
        });
        const data = await res.json();
        out.innerHTML = data.ok
          ? "<p>Verified $" + data.amountUsd + " " + data.tokenSymbol + "! <a class='btn' href='" + data.downloadUrl + "'>Download Kit ZIP</a></p>"
          : "<p>" + (data.error || "Verification failed") + "</p>";
      });
    </script>`;

  const ld = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SERVICE_NAME,
    url: `${CANONICAL_URL}/`,
    description: "Zero-key ArXiv paper search, BibTeX/RIS/APA/Obsidian citation compiler, RAG chunker & topic briefings via x402 & MCP.",
    author: { "@type": "Person", name: "Gewenbo", url: "https://psyverse.fun/" },
  })}</script>`;

  return layoutHtml({
    title: `${SERVICE_NAME} | Zero-Key ArXiv Search, BibTeX & RAG Digest API`,
    description: "Zero-API-key ArXiv Atom XML to clean JSON, BibTeX, RIS, Obsidian notes, and sentence-aligned RAG chunks via Base USDC x402 & MCP.",
    canonicalUrl: `${baseUrl}/`,
    extraHead: ld,
    bodyHtml,
  });
}

export function renderReportPage(digest, baseUrl = CANONICAL_URL) {
  const p = digest.paper || digest;
  const bodyHtml = `
    <section class="card">
      <span class="pill">arXiv:${esc(p.arxivId)}</span>
      <span class="pill">${esc(p.primaryCategory)}</span>
      <span class="pill">~${esc(p.ragTokenEstimate)} tokens</span>
      <h1>${esc(p.title)}</h1>
      <p><strong>Authors:</strong> ${esc((p.authors || []).join(", "))}</p>
      <p><strong>TL;DR:</strong> ${esc(p.tldr)}</p>
      <p><a class="btn" href="${esc(p.pdfUrl)}" target="_blank" rel="noopener">Open Official PDF</a>
         <a class="btn btn-ghost" href="/">Search Another Paper</a></p>
    </section>
    <section class="card">
      <h2>BibTeX Citation</h2>
      <pre>${esc(p.bibtex)}</pre>
      <h2>Obsidian Markdown Frontmatter</h2>
      <pre>${esc(p.obsidianNote)}</pre>
      <h2>Token-Budgeted RAG Chunks (${(p.ragChunks || []).length})</h2>
      <pre>${esc(JSON.stringify(p.ragChunks || [], null, 2))}</pre>
    </section>`;

  return layoutHtml({
    title: `${p.title} (arXiv:${p.arxivId}) | ${SERVICE_NAME}`,
    description: p.tldr || p.summary,
    canonicalUrl: `${baseUrl}/report?id=${encodeURIComponent(p.arxivId)}`,
    bodyHtml,
  });
}

export function renderGuidePage(guide, baseUrl = CANONICAL_URL) {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: guide.faqQ,
        acceptedAnswer: { "@type": "Answer", text: guide.faqA },
      },
    ],
  };
  const bodyHtml = `
    <article class="card">
      <span class="pill">${esc(guide.keyword)}</span>
      <h1>${esc(guide.title)}</h1>
      <p>${esc(guide.description)}</p>
      <h2>Key Engineering Question</h2>
      <p><strong>${esc(guide.faqQ)}</strong></p>
      <p>${esc(guide.faqA)}</p>
      <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap;">
        <a class="btn" href="/">Try Live ArXiv Search</a>
        <a class="btn btn-ghost" href="${esc(HUB_URL)}" target="_blank" rel="noopener">Unlock All-40-Kit Bundle ($59)</a>
      </div>
    </article>`;

  return layoutHtml({
    title: `${guide.title} | ${SERVICE_NAME}`,
    description: guide.description,
    canonicalUrl: `${baseUrl}/guides/${guide.slug}`,
    extraHead: `<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>`,
    bodyHtml,
  });
}

export function renderBadgeSvg({ label = "ArxivPulse", id = "1706.03762", category = "cs.CL" }) {
  const left = esc(label);
  const right = esc(`${id} · ${category}`);
  const leftW = Math.max(76, left.length * 7 + 16);
  const rightW = Math.max(94, right.length * 7 + 16);
  const totalW = leftW + rightW;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="20" role="img" aria-label="${left}: ${right}">
  <rect width="${leftW}" height="20" rx="3" fill="#0b1020"/>
  <rect x="${leftW}" width="${rightW}" height="20" rx="3" fill="#0284c7"/>
  <text x="${Math.round(leftW / 2)}" y="14" fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${left}</text>
  <text x="${leftW + Math.round(rightW / 2)}" y="14" fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${right}</text>
</svg>`;
}
