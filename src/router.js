/**
 * Shared HTTP router for Vercel Serverless (api/index.js) and local Node server (server.js).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARXIVPULSE_GUIDES,
  CANONICAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import {
  getSampleDigest,
  getSamplePaper,
  getSampleSearch,
  normalizeArxivId,
  runLivePaperDigest,
  runLiveSearch,
  runLiveTopicDigest,
  validatePaperParams,
  validateSearchParams,
} from "./arxivEngine.js";
import { buildLlmsTxt, buildOpenApiSpec, buildX402Catalog } from "./discovery.js";
import { MCP_TOOLS, handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "./txVerifier.js";
import {
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendRaw(req, res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, corsHeaders(headers));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  sendRaw(req, res, statusCode, JSON.stringify(data, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
}

function sendHtml(req, res, statusCode, html) {
  sendRaw(req, res, statusCode, html, {
    "Content-Type": "text/html; charset=utf-8",
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (host.includes("arxiv.psyverse.fun")) return CANONICAL_URL;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({
  req,
  res,
  baseUrl,
  amountAtomic,
  description,
  bazaarMeta,
  validateInput,
  runner,
}) {
  const resourceUrl = `${baseUrl}${new URL(req.url, baseUrl).pathname}`;
  const paymentPayload = extractPaymentHeader(req.headers);

  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    return sendJson(req, res, 402, body, { "PAYMENT-REQUIRED": encodeBase64Json(body) });
  }

  const inputError = validateInput ? validateInput() : null;
  if (inputError) {
    return sendJson(req, res, 400, { error: inputError });
  }

  const settled = await verifyAndSettleX402({
    paymentPayload,
    amountAtomic,
    resourceUrl,
    description,
  });

  if (!settled.ok) {
    const body = {
      ...buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta }),
      verificationFailedReason: settled.reason,
    };
    return sendJson(req, res, 402, body, { "PAYMENT-REQUIRED": encodeBase64Json(body) });
  }

  const result = await runner();
  const receiptHeader = encodeBase64Json({
    success: true,
    payer: settled.payer,
    settlement: settled.settlement,
  });
  return sendJson(
    req,
    res,
    200,
    { ...result, x402_settlement: settled.settlement },
    { "PAYMENT-RESPONSE": receiptHeader, "X-PAYMENT-RESPONSE": receiptHeader }
  );
}

export async function routeRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  const baseUrl = getBaseUrl(req);
  const parsedUrl = new URL(req.url, baseUrl);
  const pathname = parsedUrl.pathname;

  try {
    if (pathname === "/" && (req.method === "GET" || req.method === "HEAD")) {
      return sendHtml(req, res, 200, renderHomePage(baseUrl));
    }

    if (pathname.startsWith("/guides/") && (req.method === "GET" || req.method === "HEAD")) {
      const slug = pathname.replace("/guides/", "").replace(/\/$/, "");
      const guide = ARXIVPULSE_GUIDES.find((g) => g.slug === slug);
      if (!guide) return sendJson(req, res, 404, { error: "Guide not found" });
      return sendHtml(req, res, 200, renderGuidePage(guide, baseUrl));
    }

    if (pathname === "/report" && (req.method === "GET" || req.method === "HEAD")) {
      const id = parsedUrl.searchParams.get("id") || "1706.03762";
      const err = validatePaperParams({ id });
      const digest = err
        ? getSamplePaper("1706.03762")
        : await runLivePaperDigest({ id }).catch(() => getSamplePaper(id));
      return sendHtml(req, res, 200, renderReportPage(digest, baseUrl));
    }

    if (pathname === "/badge.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const id = normalizeArxivId(parsedUrl.searchParams.get("id") || "") || "1706.03762";
      let category = "cs.CL";
      const paper = await runLivePaperDigest({ id }).catch(() => null);
      if (paper?.paper?.primaryCategory) category = paper.paper.primaryCategory;
      return sendRaw(req, res, 200, renderBadgeSvg({ label: "ArxivPulse", id, category }), {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      });
    }

    if (pathname === "/icon.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const buf = fs.readFileSync(path.join(PUBLIC_DIR, "icon.svg"));
      return sendRaw(req, res, 200, buf, { "Content-Type": "image/svg+xml; charset=utf-8" });
    }

    if (pathname === "/og.png" && (req.method === "GET" || req.method === "HEAD")) {
      const ogPath = path.join(PUBLIC_DIR, "og.png");
      if (fs.existsSync(ogPath)) {
        const buf = fs.readFileSync(ogPath);
        return sendRaw(req, res, 200, buf, { "Content-Type": "image/png" });
      }
      return sendJson(req, res, 404, { error: "og.png not generated yet" });
    }

    if (pathname === "/robots.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, `User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`, {
        "Content-Type": "text/plain; charset=utf-8",
      });
    }

    if (pathname === "/sitemap.xml" && (req.method === "GET" || req.method === "HEAD")) {
      const urls = [
        `${baseUrl}/`,
        `${baseUrl}/report`,
        ...ARXIVPULSE_GUIDES.map((g) => `${baseUrl}/guides/${g.slug}`),
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${u}</loc></url>`)
        .join("\n")}\n</urlset>\n`;
      return sendRaw(req, res, 200, xml, { "Content-Type": "application/xml; charset=utf-8" });
    }

    if (pathname === "/llms.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, buildLlmsTxt(baseUrl), { "Content-Type": "text/plain; charset=utf-8" });
    }

    if (pathname === "/openapi.json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, buildOpenApiSpec(baseUrl));
    }

    if (
      (pathname === "/.well-known/x402" || pathname === "/.well-known/x402.json" || pathname === "/api/x402/catalog") &&
      (req.method === "GET" || req.method === "HEAD")
    ) {
      return sendJson(req, res, 200, buildX402Catalog(baseUrl));
    }

    if (pathname === "/.well-known/mcp.json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, {
        $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
        name: "io.github.gewenbo01-debug/arxivpulse-x402",
        title: SERVICE_NAME,
        version: SERVICE_VERSION,
        description: "Zero-key ArXiv search, BibTeX/Obsidian citation compiler, RAG chunker & topic digest.",
        url: baseUrl,
        remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
      });
    }

    if (pathname === "/api/health" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, {
        status: "ok",
        service: SERVICE_ID,
        version: SERVICE_VERSION,
        payTo: PAY_TO_ADDRESS,
        ens: "gewenbo.eth",
        network: "eip155:8453",
        timestamp: new Date().toISOString(),
      });
    }

    if (pathname === "/api/sample/search" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleSearch());
    }

    if (pathname === "/api/sample/paper" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSamplePaper());
    }

    if (pathname === "/api/sample/digest" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleDigest());
    }

    if (pathname === "/api/kit-manifest" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getKitManifest());
    }

    if (pathname === "/api/sample-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const zip = buildSampleZipBuffer();
      return sendRaw(req, res, 200, zip, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="arxivpulse-sample-kit.zip"',
        "Content-Length": String(zip.length),
      });
    }

    if (pathname === "/api/preview" && (req.method === "GET" || req.method === "HEAD")) {
      const q = parsedUrl.searchParams.get("q") || "";
      const category = parsedUrl.searchParams.get("category") || "";
      const asId = normalizeArxivId(q);
      if (asId) {
        const resPaper = await runLivePaperDigest({ id: asId }).catch(() => getSamplePaper(asId));
        return sendJson(req, res, 200, resPaper);
      }
      if (!q.trim() && !category.trim()) return sendJson(req, res, 200, getSampleSearch());
      const err = validateSearchParams({ q, category, limit: 3 });
      if (err) return sendJson(req, res, 400, { error: err });
      const resSearch = await runLiveSearch({ q, category, limit: 3 }).catch(() => getSampleSearch());
      return sendJson(req, res, 200, resSearch);
    }

    if (pathname === "/api/verify-tx" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = await verifyOnChainStablecoinOrder({
        chain: body.chain || "base",
        txHash: body.txHash || "",
      });
      return sendJson(req, res, result.status, result);
    }

    if (pathname === "/api/download-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const token = parsedUrl.searchParams.get("token") || "";
      const check = verifyKitToken(token);
      if (!check.valid) return sendJson(req, res, 401, { error: check.reason });
      const zip = buildZipBuffer();
      return sendRaw(req, res, 200, zip, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="arxivpulse-research-rag-kit-v1.0.zip"',
        "Content-Length": String(zip.length),
      });
    }

    if (pathname === "/api/arxiv/search" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const q = parsedUrl.searchParams.get("q") || body.q || "";
      const category = parsedUrl.searchParams.get("category") || body.category || (q ? "" : "cs.AI");
      const sortBy = parsedUrl.searchParams.get("sortBy") || body.sortBy || "submittedDate";
      const limit = Number(parsedUrl.searchParams.get("limit") || body.limit || 5);
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.searchAtomic,
        description: "Structured ArXiv search with BibTeX, TL;DR & RAG token estimates ($0.003 Base USDC)",
        bazaarMeta: {
          queryParams: { q: "agent memory", category: "cs.AI", limit: 3 },
          outputExample: {
            source: "export.arxiv.org",
            totalReturned: 1,
            papers: [
              {
                arxivId: "1706.03762",
                title: "Attention Is All You Need",
                primaryCategory: "cs.CL",
                tldr: "Proposes the Transformer architecture based solely on attention mechanisms.",
                pdfUrl: "https://arxiv.org/pdf/1706.03762.pdf",
                citationKey: "vaswani2017attention",
              },
            ],
          },
        },
        validateInput: () => validateSearchParams({ q, category, limit }),
        runner: () => runLiveSearch({ q, category, sortBy, limit }),
      });
    }

    if (pathname === "/api/arxiv/paper" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const id = parsedUrl.searchParams.get("id") || body.id || "";
      const chunkTokens = Number(parsedUrl.searchParams.get("chunkTokens") || body.chunkTokens || 120);
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.paperAtomic,
        description: "Single ArXiv paper digest, BibTeX/RIS/APA/Obsidian note & RAG chunks ($0.004 Base USDC)",
        bazaarMeta: {
          queryParams: { id: "1706.03762", chunkTokens: 120 },
          outputExample: {
            source: "export.arxiv.org",
            paper: {
              arxivId: "1706.03762",
              title: "Attention Is All You Need",
              primaryCategory: "cs.CL",
              citationKey: "vaswani2017attention",
              ragTokenEstimate: 105,
              pdfUrl: "https://arxiv.org/pdf/1706.03762.pdf",
            },
          },
        },
        validateInput: () => validatePaperParams({ id }),
        runner: () => runLivePaperDigest({ id, chunkTokens }),
      });
    }

    if (pathname === "/api/arxiv/digest" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const topic = parsedUrl.searchParams.get("topic") || body.topic || "";
      const category = parsedUrl.searchParams.get("category") || body.category || "cs.AI";
      const limit = Number(parsedUrl.searchParams.get("limit") || body.limit || 6);
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.digestAtomic,
        description: "Multi-paper ArXiv topic briefing, keyword clusters & BibTeX bundle ($0.004 Base USDC)",
        bazaarMeta: {
          queryParams: { topic: "tool use", category: "cs.AI", limit: 5 },
          outputExample: {
            source: "export.arxiv.org",
            category: "cs.AI",
            paperCount: 3,
            topKeywords: [{ keyword: "reasoning", count: 4 }],
            auditReceipt: "a1b2c3d4e5f6",
          },
        },
        validateInput: () => validateSearchParams({ q: topic, category, limit }),
        runner: () => runLiveTopicDigest({ topic, category, limit }),
      });
    }

    if (pathname === "/mcp") {
      if (req.method === "GET" || req.method === "HEAD") {
        return sendJson(req, res, 200, {
          name: SERVICE_ID,
          version: SERVICE_VERSION,
          transport: "streamable-http",
          tools: MCP_TOOLS,
        });
      }
      if (req.method === "POST") {
        const rpc = await readJsonBody(req);
        if (Array.isArray(rpc)) {
          const replies = [];
          for (const item of rpc) {
            const r = await handleMcpRequest(item, { baseUrl, headers: req.headers });
            if (r !== null) replies.push(r);
          }
          return sendJson(req, res, 200, replies);
        }
        const reply = await handleMcpRequest(rpc, { baseUrl, headers: req.headers });
        if (reply === null) {
          res.writeHead(202, corsHeaders());
          res.end();
          return;
        }
        return sendJson(req, res, 200, reply);
      }
    }

    return sendJson(req, res, 404, { error: "Not found", path: pathname });
  } catch (err) {
    return sendJson(req, res, 500, { error: err?.message || "Internal server error" });
  }
}
