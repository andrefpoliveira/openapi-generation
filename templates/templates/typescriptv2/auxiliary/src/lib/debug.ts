import type { Logger } from "./logger.js";
import { displayHeader, displayURL } from "./redact.js";

function group(logger: Logger, label: string, write: () => void) {
  logger.group(label);
  try {
    write();
  } finally {
    logger.groupEnd();
  }
}

async function preview(message: Request | Response): Promise<unknown> {
  const type = message.headers.get("content-type")?.split(";")[0] ?? "";
  if (/^(application|text)\/([^+]+\+)?json$/i.test(type)) {
    return message.clone().json();
  }
  if (type === "multipart/form-data") {
    return Array.from(
      await message.clone().formData(),
      ([k, v]) => `${k}: ${typeof v === "string" ? v : "<Blob>"}`,
    );
  }
  if (type.startsWith("text/") && type !== "text/event-stream") {
    return message.clone().text();
  }
  return "<omitted>";
}

export function debugAttempt(logger: Logger, request: Request) {
  const target = request.method + " " + displayURL(request.url);
  let failed = false;
  return async (response?: Response) => {
    if (failed) return;
    try {
      const message = response ?? request;
      const body = await preview(message).catch(() => "<omitted>");
      const label = response ? "< Response: " : "> Request: ";
      group(logger, label + target, () => {
        if (response) logger.log("Status Code:", response.status);
        group(logger, "Headers:", () => {
          for (const [name, value] of message.headers) {
            logger.log(`${name}: ${displayHeader(name, value)}`);
          }
        });
        group(logger, "Body:", () => logger.log(body));
      });
    } catch {
      failed = true;
    }
  };
}
