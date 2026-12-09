import type { ModerationFlag } from "@/types/admin";

/*
 * First-pass policy checks on chat text. They only raise a flag for a person to
 * review; nothing is hidden automatically. The backend should run the same
 * checks (and better ones) when a message is sent.
 */
const CHECKS: { flag: ModerationFlag; patterns: RegExp[] }[] = [
  {
    flag: "contact_info",
    patterns: [/(?:\+?88)?0?1[3-9][\d\s-]{8,10}/, /[\w.+-]+@[\w-]+\.[\w.]+/, /\b(?:whats\s?app|imo|viber|telegram)\b/i],
  },
  {
    flag: "off_platform_payment",
    patterns: [/\b(?:pay|send|transfer)\b[^.]{0,40}\b(?:directly|outside|cash|bkash|nagad|personal)\b/i, /\bcheaper\b[^.]{0,30}\b(?:outside|direct)/i],
  },
  { flag: "abusive_language", patterns: [/\b(?:idiot|stupid|scam(?:mer)?|cheat(?:er)?)\b/i] },
];

export function detectFlags(text: string): ModerationFlag[] {
  return CHECKS.filter(({ patterns }) => patterns.some((pattern) => pattern.test(text))).map(({ flag }) => flag);
}

export const MODERATION_FLAGS: readonly ModerationFlag[] = ["contact_info", "off_platform_payment", "abusive_language", "reported"];
