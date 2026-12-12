import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import {
  buildCitations,
  chunkTextForRag,
  getSampleDigest,
  getSamplePaper,
  getSampleSearch,
  normalizeArxivId,
  parseAtomFeed,
} from "../src/arxivEngine.js";
import { routeRequest } from "../src/router.js";
import { buildSampleZipBuffer, buildZipBuffer, issueKitToken, verifyKitToken } from "../src/txVerifier.js";

// 1. Unit tests for ArXiv ID normalization, XML parsing, citations, and RAG chunking
assert.equal(normalizeArxivId("https://arxiv.org/abs/1706.03762v7"), "1706.03762v7");
assert.equal(normalizeArxivId("arXiv:2210.03629"), "2210.03629");
assert.equal(normalizeArxivId("not-an-id"), "");

const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom">
  <entry>
    <id>http://arxiv.org/abs/1706.03762v7</id>
    <published>2017-06-12T17:57:34Z</published>
    <updated>2023-08-02T00:41:18Z</updated>
    <title>Attention Is All You Need</title>
    <summary>First sentence proposes Transformer. Second sentence achieves strong BLEU.</summary>
    <author><name>Ashish Vaswani</name></author>
    <author><name>Noam Shazeer</name></author>
    <arxiv:primary_category term="cs.CL" />
    <category term="cs.CL" />
    <category term="cs.LG" />
  </entry>
</feed>`;
const parsed = parseAtomFeed(sampleXml);
assert.equal(parsed.length, 1);
assert.equal(parsed[0].arxivId, "1706.03762");
assert.equal(parsed[0].primaryCategory, "cs.CL");

const cits = buildCitations(parsed[0]);
assert.match(cits.bibtex, /@article\{vaswani2017attention/);
assert.match(cits.ris, /TY\s+-\s+ELEC/);
assert.match(cits.obsidianNote, /arxiv_id: "1706.03762"/);

const chunks = chunkTextForRag("Sentence one is short. Sentence two is also short. Sentence three ends here.", {
  arxivId: "1706.03762",
  chunkTokens: 40,
});
assert.ok(chunks.length >= 1);
assert.equal(chunks[0].arxivId, "1706.03762");

// 2. Sample & ZIP & HMAC token tests
assert.equal(getSampleSearch().papers.length, 3);
assert.equal(getSamplePaper("1706.03762").paper.arxivId, "1706.03762");
assert.equal(getSampleDigest().paperCount, 3);

const proZip = buildZipBuffer();
assert.equal(proZip.subarray(0, 2).toString("utf8"), "PK");
assert.ok(buildSampleZipBuffer().subarray(0, 2).toString("utf8") === "PK");

const tok = issueKitToken({ payer: "0xabc", chain: "Base Mainnet", txHash: "0x" + "1".repeat(64), amountUsd: 19 });
assert.equal(verifyKitToken(tok).valid, true);
assert.equal(verifyKitToken(`${tok}tamper`).valid, false);

// 3. HTTP router + 402-first + MCP tests
const server = http.createServer((req, res) => routeRequest(req, res));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

try {
  for (const ep of [
    "/",
    "/guides/arxiv-api-json-bibtex-converter",
    "/report?id=1706.03762",
    "/badge.svg?id=1706.03762",
    "/openapi.json",
    "/.well-known/x402.json",
    "/.well-known/mcp.json",
    "/llms.txt",
    "/sitemap.xml",
    "/robots.txt",
    "/api/health",
    "/api/sample/search",
    "/api/sample/paper",
    "/api/sample/digest",
    "/api/kit-manifest",
    "/api/sample-kit",
  ]) {
    const r = await fetch(`${base}${ep}`);
    assert.equal(r.status, 200, `Expected 200 for ${ep}`);
    const hr = await fetch(`${base}${ep}`, { method: "HEAD" });
    assert.equal(hr.status, 200, `Expected HEAD 200 for ${ep}`);
  }

  for (const paidEp of ["/api/arxiv/search", "/api/arxiv/paper", "/api/arxiv/digest"]) {
    const r = await fetch(`${base}${paidEp}`);
    assert.equal(r.status, 402, `Expected 402-first for ${paidEp}`);
    assert.ok(r.headers.get("payment-required"), `Missing PAYMENT-REQUIRED header on ${paidEp}`);
  }

  const mcpRes = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  });
  assert.equal(mcpRes.status, 200);
  const mcpJson = await mcpRes.json();
  assert.equal(mcpJson.result.tools.length, 6);
  assert.equal(mcpJson.result.tools.every((t) => t.annotations?.readOnlyHint === true), true);
} finally {
  server.close();
}

// 4. stdio MCP test
await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ["bin/cli.mjs", "--stdio"], {
    cwd: new URL("..", import.meta.url),
    stdio: ["pipe", "pipe", "pipe"],
  });
  let out = "";
  child.stdout.on("data", (d) => {
    out += d.toString("utf8");
    if (out.includes('"tools"')) {
      child.kill();
    }
  });
  child.on("exit", () => {
    assert.match(out, /search_arxiv_papers/);
    resolve();
  });
  child.on("error", reject);
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })}\n`);
});

console.log("All ArxivPulse x402 tests passed!");
