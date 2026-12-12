/**
 * Discovery descriptors for ArxivPulse x402: /.well-known/x402.json, /openapi.json, /llms.txt
 */

import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { getSampleDigest, getSamplePaper, getSampleSearch } from "./arxivEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      extra: {
        name: "USD Coin",
        version: "2",
        resource: resourceUrl,
        description,
      },
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "GET",
      url: `${baseUrl}/api/arxiv/search`,
      pricing: "$0.003 USDC (Base)",
      description: "Search ArXiv preprints by query/category with clean JSON, TL;DR, BibTeX & PDF links",
      accepts: buildAccept(
        PRICING.searchAtomic,
        "Structured ArXiv paper search with BibTeX & TL;DR ($0.003 Base USDC)",
        `${baseUrl}/api/arxiv/search`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/arxiv/paper`,
      pricing: "$0.004 USDC (Base)",
      description: "Deep single-paper digest: BibTeX, RIS, APA, Obsidian YAML note & RAG chunks",
      accepts: buildAccept(
        PRICING.paperAtomic,
        "ArXiv paper digest, BibTeX/Obsidian citations & RAG chunks ($0.004 Base USDC)",
        `${baseUrl}/api/arxiv/paper`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/arxiv/digest`,
      pricing: "$0.004 USDC (Base)",
      description: "Multi-paper topic briefing with keyword clusters, Markdown brief & BibTeX bundle",
      accepts: buildAccept(
        PRICING.digestAtomic,
        "Multi-paper ArXiv topic briefing & combined BibTeX ($0.004 Base USDC)",
        `${baseUrl}/api/arxiv/digest`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sample/search`,
      pricing: "FREE",
      description: "Deterministic ArXiv search & BibTeX sample",
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sample/paper`,
      pricing: "FREE",
      description: "Deterministic single-paper TL;DR, RAG chunks & Obsidian note sample",
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sample/digest`,
      pricing: "FREE",
      description: "Deterministic topic briefing Markdown & BibTeX bundle sample",
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — Zero-Key ArXiv Paper Search, BibTeX/Obsidian Compiler & RAG Digest API`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/search`,
    resources: [
      `${baseUrl}/api/arxiv/search`,
      `${baseUrl}/api/arxiv/paper`,
      `${baseUrl}/api/arxiv/digest`,
    ],
    accepts: endpoints[0].accepts,
    provider: {
      name: SERVICE_NAME,
      description:
        "Zero-API-key ArXiv Atom search, single-paper BibTeX/RIS/APA/Obsidian digest, token-budgeted RAG chunker, and topic briefings via Base USDC (x402) or MCP.",
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      url: baseUrl,
      github: GITHUB_REPO_URL,
      paymentPortal: PAYMENT_PORTAL,
      bundleHub: HUB_URL,
    },
    mcp: {
      transport: "streamable-http",
      url: `${baseUrl}/mcp`,
      tools: [
        "search_arxiv_papers",
        "digest_arxiv_paper",
        "compile_topic_briefing",
        "search_arxiv_papers_paid",
        "digest_arxiv_paper_paid",
        "compile_topic_briefing_paid",
      ],
    },
    endpoints,
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description:
        "Zero-API-key ArXiv paper search, BibTeX/RIS/APA/Obsidian citation compiler, token-budgeted RAG chunker, and topic briefings via Base USDC x402 or MCP.",
      "x-guidance":
        "Use FREE /api/sample/search, /api/sample/paper, /api/sample/digest for previews. Use PAID /api/arxiv/search ($0.003), /api/arxiv/paper ($0.004), or /api/arxiv/digest ($0.004) via Base USDC x402.",
      contact: { name: "Gewenbo", url: PAYMENT_PORTAL },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "healthCheck",
          summary: "Service health & payment config",
          security: [],
          responses: { "200": { description: "Healthy service status" } },
        },
      },
      "/api/sample/search": {
        get: {
          operationId: "sampleArxivSearch",
          summary: "Free deterministic ArXiv search sample",
          security: [],
          responses: {
            "200": { description: "Sample search JSON", content: { "application/json": { example: getSampleSearch() } } },
          },
        },
      },
      "/api/sample/paper": {
        get: {
          operationId: "sampleArxivPaper",
          summary: "Free deterministic ArXiv paper digest sample",
          security: [],
          responses: {
            "200": { description: "Sample paper JSON", content: { "application/json": { example: getSamplePaper() } } },
          },
        },
      },
      "/api/sample/digest": {
        get: {
          operationId: "sampleArxivDigest",
          summary: "Free deterministic topic briefing sample",
          security: [],
          responses: {
            "200": { description: "Sample briefing JSON", content: { "application/json": { example: getSampleDigest() } } },
          },
        },
      },
      "/api/arxiv/search": {
        get: {
          operationId: "searchArxivPapersX402",
          summary: "Search ArXiv preprints by query/category with clean JSON, TL;DR & BibTeX ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          parameters: [
            { name: "q", in: "query", schema: { type: "string", default: "agent memory" } },
            { name: "category", in: "query", schema: { type: "string", default: "cs.AI" } },
            { name: "sortBy", in: "query", schema: { type: "string", enum: ["submittedDate", "relevance"], default: "submittedDate" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 5, minimum: 1, maximum: 20 } },
          ],
          responses: {
            "200": { description: "Structured ArXiv search results JSON" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/arxiv/paper": {
        get: {
          operationId: "digestArxivPaperX402",
          summary: "Single ArXiv paper digest, BibTeX/RIS/APA/Obsidian note & RAG chunks ($0.004 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.004", currency: "USD" },
          },
          parameters: [
            { name: "id", in: "query", required: true, schema: { type: "string", default: "1706.03762" } },
            { name: "chunkTokens", in: "query", schema: { type: "integer", default: 120, minimum: 40, maximum: 2048 } },
          ],
          responses: {
            "200": { description: "Structured single-paper digest JSON" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/arxiv/digest": {
        get: {
          operationId: "compileArxivDigestX402",
          summary: "Multi-paper topic briefing with keyword clusters, Markdown brief & BibTeX bundle ($0.004 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.004", currency: "USD" },
          },
          parameters: [
            { name: "topic", in: "query", schema: { type: "string", default: "tool use" } },
            { name: "category", in: "query", schema: { type: "string", default: "cs.AI" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 6, minimum: 1, maximum: 15 } },
          ],
          responses: {
            "200": { description: "Topic briefing & combined BibTeX JSON" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}
> Zero-API-key ArXiv paper search, BibTeX/RIS/APA/Obsidian citation compiler, token-budgeted RAG chunker & topic briefings for researchers and AI agents.

## Endpoints
- Live Web Search & Citation Lab: ${baseUrl}/
- Shareable SSR Paper Digest: ${baseUrl}/report?id=1706.03762
- Dynamic README Badge: ${baseUrl}/badge.svg?id=1706.03762
- Free Samples:
  - GET ${baseUrl}/api/sample/search
  - GET ${baseUrl}/api/sample/paper
  - GET ${baseUrl}/api/sample/digest
- Paid x402 Endpoints (Base Mainnet USDC eip155:8453 -> ${PAY_TO_ADDRESS}):
  - GET ${baseUrl}/api/arxiv/search?q=agent+memory&category=cs.AI ($0.003)
  - GET ${baseUrl}/api/arxiv/paper?id=1706.03762 ($0.004)
  - GET ${baseUrl}/api/arxiv/digest?topic=rag&category=cs.CL ($0.004)
- Remote MCP (Streamable HTTP): ${baseUrl}/mcp
- Local stdio CLI: npx -y github:gewenbo01-debug/arxivpulse-x402 --stdio
- Discovery: ${baseUrl}/.well-known/x402.json | ${baseUrl}/.well-known/mcp.json | ${baseUrl}/openapi.json

## Pro Kit ($19 One-Time)
- 8-file ArxivPulse Research & RAG Pipeline Kit ZIP via 5-chain USDC/USDT (/api/verify-tx) or PayPal/WeChat/Alipay (${PAYMENT_PORTAL})
- Included in the $59 Sovereign AI Builder Bundle: ${HUB_URL}
`;
}
