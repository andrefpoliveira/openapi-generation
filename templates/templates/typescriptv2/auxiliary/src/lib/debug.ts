import { previewBody } from "./body-preview.js";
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

export function debugAttempt(
  logger: Logger,
  request: Request,
  operationID: string,
  originalRequest?: Request,
) {
  const target = request.method + " " + displayURL(request.url);
  let failed = false;
  return async (response?: Response) => {
    if (failed) return;
    try {
      const message = response ?? request;
      const body = await previewBody(
        message,
        operationID,
        response ? "response" : "request",
        originalRequest,
      );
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
      try {
        logger.log("Failed to write debug log");
      } catch {
        return;
      }
    }
  };
}
