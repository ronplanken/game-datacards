export function umamiBeforeSend(type, payload) {
  if (type !== "error") return payload;
  const stack = payload.stack || "";
  if (!stack && /^Script error\.?$/.test(payload.message || "")) return null;
  if (/-extension:\/\//.test(stack)) return null;
  return payload;
}

export const UMAMI_BEFORE_SEND_SCRIPT = `window.umamiBeforeSend = ${umamiBeforeSend.toString()};`;
