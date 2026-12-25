import { expect, test, vi } from "vitest";
import { handle } from "../server/sarvam";
function request(route: string, data: unknown) {
  return new Request("http://localhost/api/" + route, {
    method: "POST",
    headers: {
      "x-gullu": "1",
      ...(data instanceof FormData
        ? {}
        : { "content-type": "application/json" }),
    },
    body: data instanceof FormData ? data : JSON.stringify(data),
  });
}
const ask = () =>
  request("understand", { text: "టీ వంద రూపాయలు", locale: "te-IN" });
test("fails closed without credentials", async () =>
  expect((await handle(ask(), "")).status).toBe(503));
test("extracts only a draft, keeps credentials server-side", async () => {
  const send = vi.fn(async (url: any, init: any) => {
    expect(url).toBe("https://api.sarvam.ai/v2/chat/completions");
    expect(init.headers["api-subscription-key"]).toBe("fake");
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              intent: "check_purchase",
              item: "టీ",
              amountRupees: "100",
            }),
          },
        },
      ],
    });
  });
  const res = await handle(ask(), "fake", send);
  expect(await res.json()).toEqual({
    intent: "check_purchase",
    confidence: null,
    slots: { item: "టీ", amountRupees: "100" },
  });
  expect(send).toHaveBeenCalledOnce();
});
test("rejects arbitrary spoken text and oversize input", async () => {
  const send = vi.fn();
  expect(
    (await handle(request("speak", { text: "arbitrary" }), "fake", send))
      .status,
  ).toBe(400);
  expect(
    (
      await handle(
        request("understand", { locale: "en-IN", text: "x".repeat(2001) }),
        "fake",
        send,
      )
    ).status,
  ).toBe(413);
  expect(send).not.toHaveBeenCalled();
});
test("rejects fake audio", async () => {
  const data = new FormData();
  data.set("file", new Blob(["oops"], { type: "audio/wav" }));
  data.set("locale", "hi-IN");
  expect(
    (await handle(request("transcribe", data), "fake", vi.fn())).status,
  ).toBe(415);
});
test("provider errors are sanitized", async () => {
  const res = await handle(
    ask(),
    "fake",
    async () => new Response("fake", { status: 401 }),
  );
  expect(res.status).toBe(502);
  expect(await res.text()).not.toContain("fake");
});
test("invalid model payload never becomes a transaction", async () => {
  const res = await handle(ask(), "fake", async () =>
    Response.json({
      choices: [
        { message: { content: '{"intent":"transfer","amountRupees":"-1"}' } },
      ],
    }),
  );
  expect(res.status).toBe(502);
});
test("approved Telugu speech", async () => {
  const res = await handle(
    request("speak", { locale: "te-IN", verdict: "STOP", delay: 9, left: 0 }),
    "fake",
    async (_, init) => {
      const body = JSON.parse(String(init?.body));
      expect(body.language_code).toBe("te-IN");
      expect(body.text).toContain("9");
      return Response.json({ audios: ["UklGRg=="] });
    },
  );
  expect(await res.json()).toEqual({
    audioBase64: "UklGRg==",
    mediaType: "audio/wav",
  });
});
test("tolerates fenced JSON and numeric rupees", async () => {
  const res = await handle(ask(), "fake", async () =>
    Response.json({
      choices: [
        {
          message: {
            content:
              '```json\n{"intent":"check_purchase","item":"tea","amountRupees":100}\n```',
          },
        },
      ],
    }),
  );
  expect((await res.json()).slots).toEqual({
    item: "tea",
    amountRupees: "100",
  });
});
