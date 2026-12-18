import { expect, test } from "vitest";
import { displayHeader, displayURL } from "../../lib/redact.js";

test("URL labels strip userinfo, fragment and the entire query", () => {
  expect(
    displayURL("https://user:pass@example.com/a?bare&%xx&key=1&key=2#end"),
  ).toBe("https://example.com/a?[REDACTED]");
  expect(displayURL("https://example.com/b#end")).toBe("https://example.com/b");
  expect(displayURL("invalid")).toBe("[REDACTED]");
  expect(displayURL("data:text/plain,private")).toBe("[REDACTED]");
});

test("header matching ignores casing and preserves ordinary values", () => {
  expect(displayHeader("SeT-coOkie", "a=1, b=2")).toBe("[REDACTED]");
  expect(displayHeader("Content-Type", "text/plain")).toBe("text/plain");
});
