import { handle } from "../server/sarvam.ts";
const key = process.env.SARVAM_API_KEY?.trim();
if (!key) throw Error("Missing server credential");
const run = async (name, input) => {
  const start = Date.now();
  const form = input instanceof FormData;
  const response = await handle(
    new Request("http://localhost/api/" + name, {
      method: "POST",
      headers: {
        "x-gullu": "1",
        ...(!form ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? input : JSON.stringify(input),
    }),
    key,
  );
  const data = await response.json();
  console.log(
    name,
    response.status,
    data.error?.code ?? "OK",
    Date.now() - start,
    "ms",
  );
  if (!response.ok) process.exitCode = 1;
  return data;
};
const q = await run("understand", {
  locale: "en-IN",
  text: "Can I buy headphones for two thousand rupees?",
});
if (q.slots) {
  const valid =
    q.intent === "check_purchase" && Number(q.slots.amountRupees) === 2000;
  console.log("Correct draft:", valid);
  if (!valid) process.exitCode = 1;
}
const voice = await run("speak", {
  locale: "en-IN",
  verdict: "YES",
  left: 10000,
  delay: 0,
});
if (voice.audioBase64) {
  const wav = Buffer.from(voice.audioBase64, "base64");
  const offset = wav.indexOf("data") + 8;
  const rate = wav.readUInt32LE(24);
  const n = Math.floor(((wav.length - offset) * 8000) / rate);
  const out = Buffer.alloc(44 + n * 2);
  out.write("RIFF");
  out.writeUInt32LE(out.length - 8, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(16000, 24);
  out.writeUInt32LE(32000, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++)
    out.writeInt16LE(
      wav.readInt16LE(offset + 2 * Math.floor((i * rate) / 16000)),
      44 + i * 2,
    );
  const data = new FormData();
  data.set("locale", "en-IN");
  data.set("file", new Blob([out], { type: "audio/wav" }), "question.wav");
  const stt = await run("transcribe", data);
  if (stt.transcript)
    console.log("Nonempty transcript:", Boolean(stt.transcript.trim()));
}
