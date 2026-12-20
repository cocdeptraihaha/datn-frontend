import fs from "node:fs";
import path from "node:path";

const LOG_ENTRY_START = /^\[\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}[^\]]*\]/gm;
const OTP_MARKER = /Mã xác minh:\s*<strong[^>]*>\s*(\d{6})\s*<\/strong>/;

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const splitLogEntries = (content: string): string[] => {
  const entries: string[] = [];
  let lastIndex = 0;

  for (const match of content.matchAll(LOG_ENTRY_START)) {
    const start = match.index ?? 0;
    if (start > lastIndex) entries.push(content.slice(lastIndex, start));
    lastIndex = start;
  }
  entries.push(content.slice(lastIndex));

  return entries;
};

const splitHeadersAndBody = (entry: string): { headers: string; body: string } => {
  const crlfIndex = entry.indexOf("\r\n\r\n");
  if (crlfIndex >= 0) {
    return { headers: entry.slice(0, crlfIndex), body: entry.slice(crlfIndex + 4) };
  }
  const lfIndex = entry.indexOf("\n\n");
  if (lfIndex >= 0) {
    return { headers: entry.slice(0, lfIndex), body: entry.slice(lfIndex + 2) };
  }
  return { headers: entry, body: entry };
};

const decodeQuotedPrintable = (value: string): string => {
  const bytes: number[] = [];

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === "=") {
      if (value[index + 1] === "\r" && value[index + 2] === "\n") {
        index += 2;
        continue;
      }
      if (value[index + 1] === "\n") {
        index += 1;
        continue;
      }
      const hex = value.slice(index + 1, index + 3);
      if (/^[0-9A-Fa-f]{2}$/.test(hex)) {
        bytes.push(parseInt(hex, 16));
        index += 2;
        continue;
      }
    }

    const codePoint = value.codePointAt(index);
    if (codePoint === undefined) continue;
    const character = String.fromCodePoint(codePoint);
    for (const byte of Buffer.from(character, "utf8")) bytes.push(byte);
    if (codePoint > 0xffff) index += 1;
  }

  return Buffer.from(bytes).toString("utf8");
};

const extractOtpForRecipient = (content: string, email: string): string | null => {
  const recipientHeader = new RegExp(
    `(?:^|\\n)To:\\s*${escapeRegExp(email)}(?:\\n|$)`,
    "i",
  );
  const entries = splitLogEntries(content);

  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index];
    const { headers, body } = splitHeadersAndBody(entry);
    const normalizedHeaders = headers.replace(/\r\n/g, "\n");
    if (!recipientHeader.test(normalizedHeaders)) continue;

    const normalizedBody = decodeQuotedPrintable(body);
    const match = normalizedBody.match(OTP_MARKER);
    if (match) return match[1];
  }

  return null;
};

export async function waitForMerchantRegistrationOtpCode(
  email: string,
  timeoutMs = 60_000,
): Promise<string> {
  const runRoot = process.env.E2E_JOURNEY_RUN_ROOT ?? "";
  const logPath = runRoot
    ? path.join(runRoot, "backend", "storage", "logs", "laravel.log")
    : "";

  if (!logPath) {
    throw new Error("E2E_JOURNEY_RUN_ROOT is required for real registration OTP log lookup.");
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fs.existsSync(logPath)) {
      const content = fs.readFileSync(logPath, "utf8");
      const code = extractOtpForRecipient(content, email);
      if (code) return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  throw new Error(`Merchant registration OTP was not found in isolated mail log for ${email}`);
}
