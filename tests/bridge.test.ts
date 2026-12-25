import { createServer } from "node:http";
import { expect, test } from "vitest";
import { bridge } from "../server/bridge";

async function request(
  path: string,
  init: RequestInit = {},
  origin?: string,
) {
  const server = createServer((req, res) => {
    void bridge(req, res, "");
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  try {
    const address = server.address();
    if (!address || typeof address === "string")
      throw Error("Test server did not bind to a TCP port");
    const base = "http://127.0.0.1:" + address.port;
    return await fetch(base + path, {
      headers: {
        "content-type": "application/json",
        "x-gullu": "1",
        origin: origin ?? base,
        connection: "close",
      },
      ...init,
    });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("same-origin API requests reach the configured-key guard", async () => {
  const response = await request("/api/understand", {
    method: "POST",
    body: JSON.stringify({ text: "tea for 20 rupees", locale: "en-IN" }),
  });

  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({
    error: { code: "NOT_CONFIGURED" },
  });
  expect(response.headers.get("cache-control")).toBe("no-store");
});

test("cross-origin API requests are rejected", async () => {
  const response = await request(
    "/api/understand",
    {
      method: "POST",
      body: JSON.stringify({ text: "tea for 20 rupees", locale: "en-IN" }),
    },
    "https://untrusted.example",
  );

  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({
    error: { code: "DENIED" },
  });
});

test("malformed Origin headers are rejected as denied requests", async () => {
  const response = await request(
    "/api/understand",
    {
      method: "POST",
      body: JSON.stringify({ text: "tea for 20 rupees", locale: "en-IN" }),
    },
    "://",
  );

  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({
    error: { code: "DENIED" },
  });
});

test("oversized JSON is rejected before API handling", async () => {
  const response = await request("/api/understand", {
    method: "POST",
    body: JSON.stringify({ text: "x".repeat(17_000), locale: "en-IN" }),
  });

  expect(response.status).toBe(413);
  expect(await response.json()).toMatchObject({
    error: { code: "SIZE" },
  });
});
