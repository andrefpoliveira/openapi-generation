import { expect, test } from "vitest";
import { displayHeader, displayURL, isCredential } from "../../lib/redact.js";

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

test("header rules mask credential and redirect values without hiding counters", () => {
  for (const name of [
    "X-Security-Secret",
    "X-Client-Secret",
    "X-Auth-Token",
    "X-Amz-Security-Token",
    "X-Access-Token",
    "X-Subject-Token",
    "Api-Key",
    "X-Authorization",
    "X-Auth-Key",
    "Ocp-Apim-Subscription-Key",
    "Refresh",
  ]) {
    expect(displayHeader(name, "probe")).toBe("[REDACTED]");
    if (name !== "Refresh") expect(isCredential(name)).toBe(true);
  }
  for (const name of [
    "Access-Control-Allow-Credentials",
    "X-RateLimit-Remaining-Tokens",
    "X-RateLimit-Limit-Tokens",
    "X-RateLimit-Reset-Tokens",
    "X-Continuation-Token",
  ]) {
    expect(displayHeader(name, "visible")).toBe("visible");
  }
});
