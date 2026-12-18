import { expect, test, vi } from "vitest";
import { previewBody } from "../lib/body-preview.js";

function json(text: string, type = "application/problem+json; charset=utf-8") {
  return new Response(text, { headers: { "content-type": type } });
}

test("unmarked bodies mask non-null credential values and keep arbitrary keys", async () => {
  const input = {
    tokens: false,
    clientSecrets: 0,
    passwords: "",
    credential: [],
    credentials: {},
    "access.key": "private",
    "access keys": true,
    signingSecret: null,
    refresh_token: 1,
    "api-key": 2,
    privateKey: 3,
    Authorization: 4,
    "X.Tenant_AUTH": 5,
    nextPageToken: 6,
    tokenCount: 7,
    pageToken: 8,
  };
  const original =
    '{"__proto__":{"token":1},"constructor":{"toString":2},"items":[' +
    JSON.stringify(input) +
    "]}";
  const message = json(original);
  const result = await previewBody(message, "globalBearerAuth", "response");
  expect(Object.getPrototypeOf(result)).toBeNull();
  expect(JSON.parse(JSON.stringify(result))).toEqual({
    ["__proto__"]: { token: "[REDACTED]" },
    constructor: { toString: 2 },
    items: [
      {
        ...Object.fromEntries(
          Object.keys(input).map((key) => [key, "[REDACTED]"]),
        ),
        tokenCount: 7,
        signingSecret: null,
      },
    ],
  });
  expect(await message.text()).toBe(original);
});

test("bounded preview reads handle chunked UTF-8 and keep the original body readable", async () => {
  for (const length of [65535, 65536, 65537]) {
    const text = JSON.stringify({ ok: "é" }) + " ".repeat(length - 11);
    const bytes = new TextEncoder().encode(text);
    expect(bytes.length).toBe(length);
    const res = new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(bytes.slice(0, 8));
          controller.enqueue(bytes.slice(8));
          controller.close();
        },
      }),
      { headers: { "content-type": "application/json" } },
    );
    expect(await previewBody(res, "globalBearerAuth", "response")).toEqual(
      length > 65536 ? "<omitted>" : { ok: "é" },
    );
    expect(await res.text()).toBe(text);
  }
});

test("malformed, mismatched and excessive previews fail closed", async () => {
  for (const res of [
    json('{"value":"probe"'),
    json('{"secretOrCount":"probe"}'),
    json('{"nested":["probe"]}'),
    json("[".repeat(50) + "0" + "]".repeat(50)),
    json(JSON.stringify(Array(4097).fill(1))),
    json("probe", "text/plain"),
    json("probe", "multipart/form-data; boundary=test"),
    new Response(new Uint8Array([34, 255, 34]), {
      headers: { "content-type": "application/json" },
    }),
  ]) {
    expect(await previewBody(res, "sensitiveBodyRedaction", "response")).toBe(
      "<omitted>",
    );
    expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(0);
  }
  expect(await previewBody(json("{}"), "missing", "response")).toBe(
    "<omitted>",
  );
});

test("stream diagnostics never clone or await the stream", async () => {
  for (const type of [
    "application/jsonl",
    "application/x-ndjson",
    "application/ndjson",
    "text/event-stream",
    "application/json",
  ]) {
    const res = new Response(new ReadableStream(), {
      headers: { "content-type": type },
    });
    const clone = vi.spyOn(res, "clone");
    expect(
      await previewBody(
        res,
        type === "application/json"
          ? "sensitiveStreamRedaction"
          : "globalBearerAuth",
        "response",
      ),
    ).toBe("<stream>");
    expect(clone).not.toHaveBeenCalled();
    expect(res.bodyUsed).toBe(false);
    await res.body?.cancel();
  }
});

test("multipart previews preserve repeated fields but omit files and nested marked parts", async () => {
  const form = new FormData();
  form.append("tokens", "probe-one");
  form.append("tokens", "probe-two");
  form.append("metadata", '{"value":"probe-three"}');
  form.append("file", new Blob(["probe-content"]), "probe-name");
  form.append("name", "ordinary");
  const request = new Request("https://example.invalid", {
    method: "POST",
    body: form,
  });
  expect(
    await previewBody(request, "sensitiveMultipartRedaction", "request"),
  ).toEqual([
    ["tokens", "[REDACTED]"],
    ["tokens", "[REDACTED]"],
    ["metadata", "[REDACTED]"],
    ["file", "<file>"],
    ["name", "ordinary"],
  ]);
  expect((await request.formData()).getAll("tokens")).toEqual([
    "probe-one",
    "probe-two",
  ]);
});

test("split content types use their generated operation identifiers", async () => {
  const message = json('{"name":"ordinary","jsonSecret":"probe-split"}');
  expect(
    await previewBody(message, "sensitiveSplitRedaction_json", "request"),
  ).toEqual({ name: "ordinary", jsonSecret: "[REDACTED]" });
  const form = new Request("https://example.invalid", {
    method: "POST",
    body: new URLSearchParams({ formSecret: "probe-form" }),
  });
  const clone = vi.spyOn(form, "clone");
  expect(
    await previewBody(form, "sensitiveSplitRedaction_form", "request"),
  ).toBe("<omitted>");
  expect(clone).not.toHaveBeenCalled();
  expect(await form.text()).toContain("probe-form");
});
