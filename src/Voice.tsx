import { Mic } from "lucide-react";
import { usePet } from "./Pet";
import { recoverDraft, parseQuestion } from "./domain/purchase";
import { useId, useRef, useEffect, useState } from "react";
import { paise, type quote } from "./domain/engine";
import { z } from "zod";
const slots = z.object({
  intent: z.enum(["check_purchase", "log_spend", "other"]),
  slots: z.object({
    item: z.string().max(120).nullable(),
    amountRupees: z
      .string()
      .regex(/^\d{1,12}(?:\.\d{1,2})?$/)
      .nullable(),
  }),
});
async function call(
  name: string,
  input: FormData | object,
  signal: AbortSignal,
) {
  const form = input instanceof FormData;
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch("/api/" + name, {
        method: "POST",
        headers: {
          "x-gullu": "1",
          ...(form ? {} : { "Content-Type": "application/json" }),
        },
        body: form ? input : JSON.stringify(input),
        signal: AbortSignal.any([signal, AbortSignal.timeout(12500)]),
      });
      const data = await r.json();
      if (r.ok) return data;
      if (!data.error?.retryable || attempt) return null;
    } catch {
      if (signal.aborted || attempt) return null;
    }
  }
}
async function wave(blob: Blob) {
  const audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(
    await blob.arrayBuffer(),
  );
  if (audio.duration >= 30 || audio.duration < 0.15) throw Error();
  const samples = audio.getChannelData(0);
  const bytes = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(bytes);
  const put = (pos: number, value: string) =>
    new Uint8Array(bytes, pos, value.length).set(
      new TextEncoder().encode(value),
    );
  put(0, "RIFF");
  put(8, "WAVEfmt ");
  put(36, "data");
  for (const [p, n] of [
    [4, bytes.byteLength - 8],
    [16, 16],
    [24, 16000],
    [28, 32000],
    [40, bytes.byteLength - 44],
  ])
    v.setUint32(p, n, true);
  for (const [p, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    v.setUint16(p, n, true);
  samples.forEach((x, i) =>
    v.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, x)) * 32767, true),
  );
  return new Blob([bytes], { type: "audio/wav" });
}
type Answer = ReturnType<typeof quote>;
export function Voice({
  item,
  amount,
  language,
  answer,
  fill,
  voiceFirst,
  onVoice,
  onManual,
}: {
  voiceFirst: boolean;
  onVoice: (item: string, price: string) => void;
  onManual: () => void;
  item: string;
  amount: string;
  language: string;
  answer?: Answer;
  fill: (i: string, a: string) => void;
}) {
  const micId = useId();
  const auto = useRef(false);
  const context = useRef<AudioContext | null>(null);
  const [consent, allow] = useState<"off" | "ask" | "on">("off");
  const [locale, choose] = useState(language);
  const [state, set] = useState("");
  const [message, note] = useState("");
  const [heard, transcript] = useState("");
  const [cache, remember] = useState("");
  const {
    prefs: { muted },
    change,
  } = usePet();
  const mute = (muted: boolean) => change({ muted });
  const pending = useRef<AbortController | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const recording = useRef<MediaRecorder | null>(null);
  function cancel() {
    pending.current?.abort();
    player.current?.pause();
    player.current = null;
    const rec = recording.current;
    if (rec?.state === "recording") rec.stop();
    rec?.stream.getTracks().forEach((t) => t.stop());
    recording.current = null;
  }
  function reset() {
    cancel();
    set("");
    note("");
  }
  useEffect(() => {
    reset();
    remember("");
    if (!answer) transcript("");
    if (answer && auto.current && voiceFirst && !muted) {
      auto.current = false;
      void speak(true);
    }
    return cancel;
  }, [answer, locale, consent]);
  useEffect(() => {
    if (
      state === "Reading…" ||
      state === "Recording" ||
      state === "Requesting mic…"
    )
      reset();
  }, [item, amount]);

  useEffect(() => {
    if (muted && (state === "Playing" || state === "Preparing audio…")) reset();
  }, [muted, state]);
  useEffect(
    () => () => {
      void context.current?.close();
    },
    [],
  );
  async function understand(text: string, signal: AbortSignal, spoken = false) {
    set("Reading…");
    const result = slots.safeParse(
      await call("understand", { text, locale }, signal),
    );
    if (signal.aborted) return;
    set("");
    const recovered = recoverDraft(text);
    function respond(name: string, price: string) {
      if (
        !spoken ||
        !voiceFirst ||
        !name.trim() ||
        !price ||
        Number(price) <= 0 ||
        (text.match(/₹/g)?.length ?? 0) > 1
      )
        return false;
      auto.current = true;
      onVoice(name, price);
      return true;
    }
    function fallback() {
      const local = recovered ?? parseQuestion(text);
      if (local && respond(local.item, local.amount)) return;
      if (spoken && voiceFirst) onManual();
      if (local) {
        fill(local.item, local.amount);
        note(
          local.item
            ? "Draft recovered from your words. Check the item and amount before continuing."
            : "Found the price. Add the item before continuing.",
        );
      } else {
        fill(text.slice(0, 120), "");
        note(
          "Could not confirm one purchase. Enter the item and price separately.",
        );
      }
    }
    if (!result.success) {
      fallback();
      return;
    }
    const {
      intent,
      slots: { item, amountRupees },
    } = result.data;
    if (
      intent === "other" ||
      !item ||
      !amountRupees ||
      Number(amountRupees) <= 0 ||
      (recovered && Number(recovered.amount) !== Number(amountRupees))
    ) {
      fallback();
      return;
    }
    if (respond(item, amountRupees)) return;
    if (spoken && voiceFirst) onManual();
    fill(item, amountRupees);
    note(
      intent === "log_spend"
        ? "Sounds like a past payment. Use Ledger to log it, or check the price below."
        : "Review the draft below. Nothing has been recorded.",
    );
  }
  function begin() {
    reset();
    pending.current = new AbortController();
    return pending.current.signal;
  }
  async function record() {
    const signal = begin();
    transcript("");
    set("Requesting mic…");
    if (voiceFirst && window.AudioContext) {
      try {
        context.current ??= new AudioContext();
        void context.current.resume().catch(() => {});
      } catch {}
    }
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const rec = new MediaRecorder(stream);
      recording.current = rec;
      const chunks: Blob[] = [];
      let poll: number | undefined;
      if (voiceFirst && context.current) {
        const ctx = context.current;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        const source = ctx.createMediaStreamSource(stream);
        source.connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        let voiced = 0,
          last = 0;
        poll = window.setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          const power =
            samples.reduce((sum, v) => sum + v * v, 0) / samples.length;
          if (power > 0.00025) {
            last = performance.now();
            voiced++;
          }
          if (
            voiced >= 3 &&
            performance.now() - last > 1200 &&
            rec.state === "recording"
          )
            rec.stop();
        }, 60);
        rec.addEventListener(
          "stop",
          () => {
            clearInterval(poll);
            source.disconnect();
          },
          { once: true },
        );
      }
      rec.ondataavailable = (e) => chunks.push(e.data);
      const timeout = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 25000);
      rec.onerror = () => {
        clearTimeout(timeout);
        if (!signal.aborted) {
          reset();
          note("Microphone unavailable. Type instead.");
        }
      };
      rec.onstop = async () => {
        clearTimeout(timeout);
        rec.stream.getTracks().forEach((t) => t.stop());
        if (signal.aborted) return;
        set("Reading…");
        try {
          const data = new FormData();
          data.set(
            "file",
            await wave(new Blob(chunks, { type: rec.mimeType })),
            "question.wav",
          );
          data.set("locale", locale);
          if (signal.aborted) return;
          const text = z
            .string()
            .trim()
            .min(1)
            .max(2000)
            .parse((await call("transcribe", data, signal))?.transcript);
          if (signal.aborted) return;
          transcript(text);
          await understand(text, signal, true);
        } catch {
          if (!signal.aborted) {
            set("");
            note(
              "Could not read the audio. Try a short question or type instead.",
            );
          }
        }
      };
      try {
        rec.start();
      } catch (e) {
        clearInterval(poll);
        throw e;
      }
      set("Recording");
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (!signal.aborted) {
        set("");
        note("Microphone unavailable. Type instead.");
      }
    }
  }
  async function speak(fresh = false) {
    if (!answer || muted) return;
    const signal = begin();
    set("Preparing audio…");
    try {
      const data =
        (!fresh && cache) ||
        z
          .string()
          .min(4)
          .parse(
            (
              await call(
                "speak",
                {
                  locale,
                  price: paise(amount),
                  verdict: answer.verdict,
                  left: answer.left,
                  delay: answer.impacts[0]?.delay ?? 0,
                },
                signal,
              )
            )?.audioBase64,
          );
      if (signal.aborted) return;
      remember(data);
      const audio = new Audio("data:audio/wav;base64," + data);
      player.current = audio;
      audio.onended = () => {
        if (!signal.aborted) set("");
      };
      set("Playing");
      await audio.play();
    } catch {
      if (!signal.aborted) {
        set("");
        note("Audio unavailable. The verdict is shown below.");
      }
    }
  }
  if (voiceFirst) {
    const listening = state === "Recording";
    const active = !!state;
    const title = listening
      ? "Listening…"
      : state === "Reading…"
        ? "Thinking…"
        : state === "Playing"
          ? "Gullu is speaking"
          : state || "Speak to Gullu";
    return (
      <div className="talk" data-live={active}>
        {!answer && (
          <>
            <div className="tongues" role="group" aria-label="Voice language">
              {[
                ["en-IN", "English"],
                ["te-IN", "తెలుగు"],
                ["hi-IN", "हिन्दी"],
              ].map(([code, name]) => (
                <button
                  key={code}
                  disabled={active}
                  aria-pressed={locale === code}
                  onClick={() => choose(code)}
                >
                  {name}
                </button>
              ))}
            </div>
            <button
              id={micId}
              className="orb"
              aria-label={
                listening
                  ? "Stop and send"
                  : active
                    ? "Cancel"
                    : "Speak to Gullu"
              }
              onClick={() =>
                listening
                  ? recording.current?.stop()
                  : active
                    ? reset()
                    : record()
              }
            >
              <span>
                {active ? (
                  <span className="bars">
                    {[14, 26, 38, 22, 32, 14].map((h, i) => (
                      <i
                        key={i}
                        style={{ height: h, animationDelay: i * 0.11 + "s" }}
                      />
                    ))}
                  </span>
                ) : (
                  <Mic size={40} />
                )}
              </span>
            </button>
            <label className="micLabel" htmlFor={micId} aria-live="polite">
              {title}
            </label>
            {active ? (
              <button className="alternative" onClick={reset}>
                Cancel
              </button>
            ) : (
              <>
                <p className="example">
                  {locale === "te-IN"
                    ? "“స్వీట్స్‌కి వంద రూపాయలు ఖర్చు చేయొచ్చా?”"
                    : locale === "hi-IN"
                      ? "“क्या मैं मिठाई पर सौ रुपये खर्च कर सकता हूँ?”"
                      : "“Can I spend ₹100 on sweets?”"}
                </p>
                <p className="disclosure">
                  Tap to send up to 25 seconds of speech, the transcript and
                  reply details to Sarvam. Pause to finish. No payments or
                  ledger changes.
                </p>
              </>
            )}
          </>
        )}
        {heard && <p className="heard">You said “{heard}”</p>}
        {message && <p aria-live="polite">{message}</p>}
        {answer && (
          <div className="spoken">
            <span aria-live="polite">{state || "Voice reply"}</span>
            {active ? (
              <button
                onClick={() => {
                  mute(true);
                  reset();
                }}
              >
                Mute
              </button>
            ) : (
              !muted && (
                <button onClick={() => speak()}>
                  {cache ? "Replay" : "Read aloud"}
                </button>
              )
            )}
          </div>
        )}
        {!active && muted && (
          <button onClick={() => mute(false)}>Unmute Gullu</button>
        )}
        {!answer && !active && (
          <button className="alternative" onClick={onManual}>
            Type instead
          </button>
        )}
      </div>
    );
  }
  if (consent === "off")
    return (
      <button className="voiceOpen" type="button" onClick={() => allow("ask")}>
        <Mic aria-hidden="true" size={17} />
        Use Sarvam
      </button>
    );
  if (consent === "ask")
    return (
      <div className="voice">
        <b>Optional voice and language tools</b>
        <p>
          Recording sends up to 25 seconds of audio and its transcript through
          Gullu to Sarvam. Understand text sends the current question. Read
          aloud sends verdict details including remaining allowance and delay.
          No ledger history is sent. Avoid account numbers and personal details.
        </p>
        <button type="button" onClick={() => allow("on")}>
          Allow this session
        </button>
        <button type="button" onClick={() => allow("off")}>
          Stay manual
        </button>
      </div>
    );
  return (
    <div className="voice">
      <label>
        Voice language
        <select value={locale} onChange={(e) => choose(e.target.value)}>
          <option value="en-IN">English</option>
          <option value="hi-IN">हिन्दी</option>
          <option value="te-IN">తెలుగు</option>
        </select>
      </label>
      <nav>
        {state ? (
          <>
            <span>{state}</span>
            {state === "Recording" && (
              <button type="button" onClick={() => recording.current?.stop()}>
                Stop and send
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (state === "Playing") mute(true);
                reset();
              }}
            >
              {state === "Playing" ? "Mute" : "Cancel"}
            </button>
          </>
        ) : answer ? (
          <>
            <button type="button" disabled={muted} onClick={() => speak()}>
              {cache ? "Replay" : "Read aloud"}
            </button>
            <button type="button" onClick={() => mute(!muted)}>
              {muted ? "Unmute" : "Mute"}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={record}>
              Record question
            </button>
            <button
              type="button"
              disabled={!item.trim()}
              onClick={() => {
                transcript("");
                understand(item, begin());
              }}
            >
              Understand text
            </button>
          </>
        )}
      </nav>
      {heard && <p>Heard “{heard}”</p>}
      <div aria-live="polite">{message}</div>
      <button type="button" onClick={() => allow("off")}>
        Turn off Sarvam
      </button>
    </div>
  );
}
