#!/usr/bin/env node
/**
 * ArxivPulse x402 CLI & local stdio MCP Server.
 * Usage:
 *   npx -y github:gewenbo01-debug/arxivpulse-x402 --sample
 *   npx -y github:gewenbo01-debug/arxivpulse-x402 --search "reasoning agents" --category cs.AI
 *   npx -y github:gewenbo01-debug/arxivpulse-x402 --paper 1706.03762
 *   npx -y github:gewenbo01-debug/arxivpulse-x402 --digest "rag" --category cs.CL
 *   npx -y github:gewenbo01-debug/arxivpulse-x402 --stdio
 */

import readline from "node:readline";
import { handleMcpRequest } from "../src/mcp.js";
import {
  getSampleSearch,
  runLivePaperDigest,
  runLiveSearch,
  runLiveTopicDigest,
} from "../src/arxivEngine.js";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--stdio") out.stdio = true;
    else if (a === "--sample") out.sample = true;
    else if (a === "--search" && argv[i + 1]) out.search = argv[++i];
    else if (a === "--paper" && argv[i + 1]) out.paper = argv[++i];
    else if (a === "--digest" && argv[i + 1]) out.digest = argv[++i];
    else if (a === "--category" && argv[i + 1]) out.category = argv[++i];
    else if (a === "--limit" && argv[i + 1]) out.limit = Number(argv[++i]);
    else if (a === "--help" || a === "-h") out.help = true;
  }
  return out;
}

async function runStdio() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const req = JSON.parse(trimmed);
      const isNotification = req.id === undefined || req.id === null;
      const res = await handleMcpRequest(req);
      if (!isNotification && res !== null) {
        process.stdout.write(`${JSON.stringify(res)}\n`);
      }
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.stdio) {
    await runStdio();
    return;
  }
  if (args.help) {
    console.log(
      "ArxivPulse x402 CLI — --search <query> [--category cs.AI], --paper <arxivId>, --digest <topic>, --sample, --stdio"
    );
    return;
  }
  if (args.paper) {
    console.log(JSON.stringify(await runLivePaperDigest({ id: args.paper }), null, 2));
    return;
  }
  if (args.digest) {
    console.log(
      JSON.stringify(
        await runLiveTopicDigest({ topic: args.digest, category: args.category || "cs.AI", limit: args.limit || 5 }),
        null,
        2
      )
    );
    return;
  }
  if (args.search) {
    console.log(
      JSON.stringify(
        await runLiveSearch({ q: args.search, category: args.category || "", limit: args.limit || 5 }),
        null,
        2
      )
    );
    return;
  }
  console.log(JSON.stringify(getSampleSearch(), null, 2));
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});
