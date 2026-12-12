/**
 * Core configuration for ArxivPulse x402.
 */

export const SERVICE_ID = "arxivpulse-x402";
export const SERVICE_NAME = "ArxivPulse x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://arxiv.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/arxivpulse-x402";
export const GLAMA_CONNECTOR_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/arxivpulse-x402";
export const GLAMA_BADGE_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/arxivpulse-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.ARXIVPULSE_LICENSE_SECRET || "arxivpulse-x402-rag-kit-secret-2026";

export const PRICING = {
  searchAtomic: "3000", // $0.003 USDC on Base
  paperAtomic: "4000", // $0.004 USDC on Base
  digestAtomic: "4000", // $0.004 USDC on Base
  kitUsd: 19,
  kitAtomic: 19_000_000,
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    rpcUrl: "https://mainnet.base.org",
    rpcUrls: [
      "https://mainnet.base.org",
      "https://base-rpc.publicnode.com",
      "https://1rpc.io/base",
    ],
    tokens: {
      USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    rpcUrls: [
      "https://arb1.arbitrum.io/rpc",
      "https://arbitrum-one-rpc.publicnode.com",
      "https://1rpc.io/arb",
    ],
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    rpcUrls: [
      "https://polygon-bor-rpc.publicnode.com",
      "https://1rpc.io/matic",
      "https://polygon-rpc.com",
    ],
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    rpcUrls: [
      "https://ethereum-rpc.publicnode.com",
      "https://1rpc.io/eth",
      "https://cloudflare-eth.com",
    ],
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    rpcUrl: "https://mainnet.optimism.io",
    rpcUrls: [
      "https://mainnet.optimism.io",
      "https://optimism-rpc.publicnode.com",
      "https://1rpc.io/op",
    ],
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
};

export const ARXIVPULSE_GUIDES = [
  {
    slug: "arxiv-api-json-bibtex-converter",
    title: "Zero-Key ArXiv Atom XML to Clean JSON & BibTeX API for AI Agents",
    description:
      "Convert raw export.arxiv.org Atom XML feeds into clean JSON, BibTeX, RIS, and APA citations in 180ms without paying $49/mo wrapper taxes.",
    keyword: "arxiv api json bibtex",
    faqQ: "Why do AI agents struggle with the official ArXiv API directly?",
    faqA: "export.arxiv.org returns verbose Atom 1.0 XML with nested namespaces, line-wrapped titles, and no BibTeX, TL;DR, or RAG chunks, forcing brittle regex parsing.",
  },
  {
    slug: "llm-rag-arxiv-paper-chunking",
    title: "Token-Budgeted ArXiv Abstract & Claims Chunking for RAG Pipelines",
    description:
      "Split ArXiv papers into sentence-aligned token chunks with deterministic key-claim extraction and Obsidian YAML frontmatter.",
    keyword: "arxiv rag chunking pipeline",
    faqQ: "How does sentence-boundary RAG chunking cut hallucinated citations?",
    faqA: "Preserving arxivId, citationKey, and sentence boundaries per chunk keeps retrieval grounded to exact paper identifiers and avoids mid-equation splits.",
  },
  {
    slug: "daily-cs-ai-paper-digest-agent",
    title: "Automate Daily cs.AI & cs.CL ArXiv Briefings via x402 & MCP",
    description:
      "Aggregate latest preprints by category, extract deterministic keyword clusters, and output ready-to-publish Markdown digests for $0.004 per call.",
    keyword: "daily arxiv digest automation",
    faqQ: "Which ArXiv categories are best for AI engineering and quant tracking?",
    faqA: "cs.AI, cs.CL, cs.LG, cs.CR, stat.ML, and q-fin.TR capture LLM agents, prompt security, ML systems, and quantitative finance preprints.",
  },
  {
    slug: "arxiv-atom-xml-parser-nodejs",
    title: "Zero-Dependency Node.js 20 ArXiv Atom XML Parser & Rate-Limit Cache",
    description:
      "Parse ArXiv entry tags, author affiliations, primary categories, and PDF links in pure Node.js with a 120s TTL cache and polite User-Agent headers.",
    keyword: "nodejs arxiv xml parser",
    faqQ: "Does ArXiv require an API key for programmatic search?",
    faqA: "No. export.arxiv.org/api/query is free and keyless, provided clients set a clear User-Agent, cache repeated queries, and respect polite request pacing.",
  },
  {
    slug: "mcp-research-assistant-arxiv",
    title: "Connect Claude Desktop & Cursor to Live ArXiv Research via Streamable HTTP MCP",
    description:
      "Add 6 read-only ArXiv search, BibTeX, and topic briefing tools to Claude or Cursor via https://arxiv.psyverse.fun/mcp or stdio CLI.",
    keyword: "arxiv mcp server claude",
    faqQ: "Can I run ArxivPulse locally via stdio without deploying a server?",
    faqA: "Yes. Run npx -y github:gewenbo01-debug/arxivpulse-x402 --stdio for zero-config local MCP integration in Claude Desktop or Cursor.",
  },
];
