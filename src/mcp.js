/**
 * Streamable HTTP & stdio MCP Server for ArxivPulse x402.
 */

import { PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  runLivePaperDigest,
  runLiveSearch,
  runLiveTopicDigest,
  validatePaperParams,
  validateSearchParams,
} from "./arxivEngine.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "search_arxiv_papers",
    description:
      "Search ArXiv preprints by query and/or category (cs.AI, cs.CL, cs.LG, cs.CR, q-fin) returning structured JSON, TL;DR, BibTeX, PDF URLs, and RAG token estimates.",
    annotations: {
      title: "ArXiv Preprint Search & BibTeX",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        q: { type: "string", maxLength: 200, description: "Search keywords (e.g. reasoning agents)" },
        category: { type: "string", maxLength: 24, description: "ArXiv category (e.g. cs.AI, cs.CL)" },
        sortBy: { type: "string", enum: ["submittedDate", "relevance"], description: "Sort order" },
        limit: { type: "integer", minimum: 1, maximum: 20, description: "Max papers (1-20)" },
      },
    },
  },
  {
    name: "digest_arxiv_paper",
    description:
      "Fetch a single ArXiv paper by ID or URL and compile TL;DR, key claims, BibTeX, RIS, APA citations, Obsidian YAML frontmatter, and sentence-aligned RAG chunks.",
    annotations: {
      title: "ArXiv Paper Digest & RAG Chunker",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: {
        id: { type: "string", minLength: 4, maxLength: 120, description: "ArXiv ID or URL (e.g. 1706.03762)" },
        chunkTokens: { type: "integer", minimum: 40, maximum: 2048, description: "Target tokens per RAG chunk" },
      },
    },
  },
  {
    name: "compile_topic_briefing",
    description:
      "Aggregate recent ArXiv preprints for a topic/category into a Markdown research briefing with top keyword frequencies and a combined BibTeX bundle.",
    annotations: {
      title: "ArXiv Topic Research Briefing",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        topic: { type: "string", maxLength: 200, description: "Research topic keywords" },
        category: { type: "string", maxLength: 24, description: "ArXiv category (default cs.AI)" },
        limit: { type: "integer", minimum: 1, maximum: 15, description: "Number of papers (1-15)" },
      },
    },
  },
  {
    name: "search_arxiv_papers_paid",
    description:
      "Paid x402 endpoint ($0.003 Base USDC): structured ArXiv search with BibTeX, TL;DR, RAG token counts & SHA-256 auditReceipt.",
    annotations: {
      title: "Paid ArXiv Search (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        q: { type: "string", maxLength: 200 },
        category: { type: "string", maxLength: 24 },
        sortBy: { type: "string", enum: ["submittedDate", "relevance"] },
        limit: { type: "integer", minimum: 1, maximum: 20 },
      },
    },
  },
  {
    name: "digest_arxiv_paper_paid",
    description:
      "Paid x402 endpoint ($0.004 Base USDC): single-paper BibTeX/RIS/APA/Obsidian compiler & token-budgeted RAG chunks.",
    annotations: {
      title: "Paid ArXiv Paper Digest (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: {
        id: { type: "string", minLength: 4, maxLength: 120 },
        chunkTokens: { type: "integer", minimum: 40, maximum: 2048 },
      },
    },
  },
  {
    name: "compile_topic_briefing_paid",
    description:
      "Paid x402 endpoint ($0.004 Base USDC): multi-paper Markdown briefing, keyword frequency & combined BibTeX bundle.",
    annotations: {
      title: "Paid ArXiv Topic Briefing (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        topic: { type: "string", maxLength: 200 },
        category: { type: "string", maxLength: 24 },
        limit: { type: "integer", minimum: 1, maximum: 15 },
      },
    },
  },
];

export const MCP_TOOLS = TOOL_LIST;

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function jsonRpcError(id, code, message, data = undefined) {
  return { jsonrpc: "2.0", id, error: data ? { code, message, data } : { code, message } };
}

function textResult(obj, isError = false) {
  return {
    content: [{ type: "text", text: JSON.stringify(obj, null, 2) }],
    isError,
  };
}

export async function handleMcpRequest(rpc, { baseUrl = "https://arxiv.psyverse.fun", headers = {} } = {}) {
  const { id, method, params = {} } = rpc || {};

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "initialize") {
    return jsonRpcResult(id, {
      protocolVersion: params?.protocolVersion || "2024-11-05",
      capabilities: { tools: { listChanged: false } },
      serverInfo: {
        name: SERVICE_ID,
        title: SERVICE_NAME,
        version: SERVICE_VERSION,
      },
    });
  }

  if (method === "ping") {
    return jsonRpcResult(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: TOOL_LIST });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === "search_arxiv_papers") {
        const err = validateSearchParams({ q: args.q, category: args.category || "cs.AI", limit: args.limit || 5 });
        if (err) return jsonRpcResult(id, textResult({ error: err }, true));
        const res = await runLiveSearch({
          q: args.q || "",
          category: args.category || (args.q ? "" : "cs.AI"),
          sortBy: args.sortBy || "submittedDate",
          limit: args.limit || 5,
        });
        return jsonRpcResult(id, textResult(res));
      }

      if (toolName === "digest_arxiv_paper") {
        const err = validatePaperParams({ id: args.id });
        if (err) return jsonRpcResult(id, textResult({ error: err }, true));
        const res = await runLivePaperDigest({ id: args.id, chunkTokens: args.chunkTokens || 120 });
        return jsonRpcResult(id, textResult(res));
      }

      if (toolName === "compile_topic_briefing") {
        const err = validateSearchParams({ q: args.topic, category: args.category || "cs.AI", limit: args.limit || 6 });
        if (err) return jsonRpcResult(id, textResult({ error: err }, true));
        const res = await runLiveTopicDigest({
          topic: args.topic || "",
          category: args.category || "cs.AI",
          limit: args.limit || 6,
        });
        return jsonRpcResult(id, textResult(res));
      }

      if (
        toolName === "search_arxiv_papers_paid" ||
        toolName === "digest_arxiv_paper_paid" ||
        toolName === "compile_topic_briefing_paid"
      ) {
        const paymentPayload = extractPaymentHeader(headers, params?._meta);
        const routeCfg =
          toolName === "search_arxiv_papers_paid"
            ? {
                amountAtomic: PRICING.searchAtomic,
                resourceUrl: `${baseUrl}/api/arxiv/search`,
                description: "Structured ArXiv paper search with BibTeX & TL;DR ($0.003 Base USDC)",
              }
            : toolName === "digest_arxiv_paper_paid"
              ? {
                  amountAtomic: PRICING.paperAtomic,
                  resourceUrl: `${baseUrl}/api/arxiv/paper`,
                  description: "ArXiv paper digest, BibTeX/Obsidian citations & RAG chunks ($0.004 Base USDC)",
                }
              : {
                  amountAtomic: PRICING.digestAtomic,
                  resourceUrl: `${baseUrl}/api/arxiv/digest`,
                  description: "Multi-paper ArXiv topic briefing & combined BibTeX ($0.004 Base USDC)",
                };

        if (!paymentPayload) {
          return jsonRpcResult(id, textResult(buildPaymentRequiredBody(routeCfg), true));
        }

        const settled = await verifyAndSettleX402({ paymentPayload, ...routeCfg });
        if (!settled.ok) {
          return jsonRpcResult(
            id,
            textResult({ ...buildPaymentRequiredBody(routeCfg), verificationFailedReason: settled.reason }, true)
          );
        }

        const result =
          toolName === "search_arxiv_papers_paid"
            ? await runLiveSearch({
                q: args.q || "",
                category: args.category || (args.q ? "" : "cs.AI"),
                sortBy: args.sortBy || "submittedDate",
                limit: args.limit || 5,
              })
            : toolName === "digest_arxiv_paper_paid"
              ? await runLivePaperDigest({ id: args.id, chunkTokens: args.chunkTokens || 120 })
              : await runLiveTopicDigest({
                  topic: args.topic || "",
                  category: args.category || "cs.AI",
                  limit: args.limit || 6,
                });

        return jsonRpcResult(id, textResult({ ...result, x402_settlement: settled.settlement }));
      }

      return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
    } catch (err) {
      return jsonRpcResult(id, textResult({ error: err?.message || "Tool execution failed" }, true));
    }
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}
