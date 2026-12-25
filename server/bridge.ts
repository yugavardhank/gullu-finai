import type { IncomingMessage, ServerResponse } from "node:http";
import { fail, handle } from "./sarvam.js";
const buckets = new Map<string, { count: number; end: number }>();
export async function bridge(
  req: IncomingMessage,
  res: ServerResponse,
  key: string,
) {
  const send = async (r: Response) => {
    res.writeHead(r.status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(await r.text());
  };
  try {
    const ip = req.socket.remoteAddress || "unknown";
    const now = Date.now();
    for (const [k, v] of buckets) if (v.end < now) buckets.delete(k);
    const slot = buckets.get(ip) ?? { count: 0, end: now + 60000 };
    buckets.set(ip, slot);
    if (++slot.count > 30) return send(fail(429, "RATE_LIMIT"));
    let originHost: string | undefined;
    if (req.headers.origin) {
      try {
        originHost = new URL(req.headers.origin).host;
      } catch {
        return send(fail(403, "DENIED"));
      }
    }
    if (
      req.method !== "POST" ||
      req.headers["x-gullu"] !== "1" ||
      (originHost && originHost !== req.headers.host)
    )
      return send(fail(403, "DENIED"));
    const type = req.headers["content-type"] || "";
    const limit = type.startsWith("multipart/form-data") ? 2050000 : 16384;
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) return send(fail(413, "SIZE"));
      chunks.push(chunk);
    }
    const controller = new AbortController();
    res.once("close", () => controller.abort());
    const request = new Request("http://localhost" + req.url, {
      method: "POST",
      headers: { "Content-Type": type, "x-gullu": "1" },
      body: new Uint8Array(Buffer.concat(chunks)),
      signal: controller.signal,
    });
    await send(await handle(request, key));
  } catch {
    if (!res.headersSent) await send(fail(400, "INPUT"));
  }
}
