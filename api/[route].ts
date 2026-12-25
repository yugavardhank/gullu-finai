import { bridge } from "../server/bridge.js";
import type { IncomingMessage, ServerResponse } from "node:http";
export const config = { api: { bodyParser: false } };
export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (process.env.VERCEL && process.env.GULLU_EDGE_LIMITS_ENABLED !== "true") {
    res.writeHead(503, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(
      JSON.stringify({
        error: {
          code: "EDGE_LIMITS_REQUIRED",
          message: "Use manual entry.",
          retryable: false,
        },
      }),
    );
    return;
  }
  return bridge(req, res, process.env.SARVAM_API_KEY || "");
}
