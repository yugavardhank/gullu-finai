import { paise } from "./engine";

// Accept a single explicit rupee price. Leave uncertain amounts to manual entry.
export function parseQuestion(text: string) {
  const clean = text
    .trim()
    .replace(/[?？]$/, "")
    .trim();
  const price = String.raw`(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?)(?:\s+rupees)?`;
  const spend = new RegExp(
    "^(?:should|can) i spend " + price + " on (.+)$",
    "i",
  ).exec(clean);
  const buy = new RegExp(
    "^(?:can i buy |should i buy )?(.+?)\\s+(?:for )?" + price + "$",
    "i",
  ).exec(clean);
  const item = (spend?.[2] ?? buy?.[1])?.trim();
  const number = spend?.[1] ?? buy?.[2];
  if (!item || !number || item.length > 120 || /[\d₹]|[-+.,]$/u.test(item))
    return null;
  if (
    !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(
      number,
    )
  )
    return null;
  const amount = number.replaceAll(",", "");
  try {
    return paise(amount) > 0 ? { item, amount } : null;
  } catch {
    return null;
  }
}

// Only recover a single explicit rupee price. Keep ambiguous speech editable.
export function recoverDraft(text: string) {
  const match =
    /(?<![-−])₹\s*(\d{1,12}(?:\.\d{1,2})?)(?=\s|$|[.,!?](?!\d))/u.exec(text);
  if (
    !match ||
    Number(match[1]) <= 0 ||
    /[₹\p{N}]/u.test(text.replace(match[0], "")) ||
    /[-−]\s*₹|₹\s*[\d.]+\s*(?:lakh|crore|thousand|hundred|లక్ష|వేలు|వంద)/iu.test(
      text,
    )
  )
    return null;
  const noun =
    /(?:^|[.,!?]\s*|\s)([\p{L}\p{M}]+)\s+(?:కొనడానికి|కొనాలి|కొనాలా|కొన్నాను|కొంటున్నాను|కొనటానికి|खरीदने|खरीदना)/u.exec(
      text,
    )?.[1];
  const item =
    noun ?? /\b(?:for|on)\s+([a-z]+(?: [a-z]+){0,3})[.!?]*$/i.exec(text)?.[1];
  return { amount: match[1], item: item ?? "" };
}
