import { expect, test, vi } from "vitest";
import { previewBody, rememberFormPreview } from "../lib/body-preview.js";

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

test("malformed and mismatched previews fail closed", async () => {
  for (const res of [
    json('{"value":"probe"'),
    json('{"secretOrCount":"probe"}'),
    json('{"nested":["probe"]}'),
    json('[{"nested":{"value":"probe"}}]'),
    json("probe", "text/plain"),
    json("probe", "multipart/form-data; boundary=test"),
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

test("invalid UTF-8 in otherwise valid JSON is omitted", async () => {
  const res = new Response(new Uint8Array([34, 255, 34]), {
    headers: { "content-type": "application/json" },
  });
  expect(await previewBody(res, "globalBearerAuth", "response")).toBe(
    "<omitted>",
  );
  expect(await res.text()).toBe('"\uFFFD"');
});

test("JSON previews enforce the value and depth limits without a schema", async () => {
  const preview = (text: string) =>
    previewBody(json(text), "globalBearerAuth", "response");
  expect(await preview(JSON.stringify(Array(4095).fill(1)))).toHaveLength(4095);
  expect(await preview(JSON.stringify(Array(4096).fill(1)))).toBe("<omitted>");
  const nested = (depth: number) => "[".repeat(depth) + "0" + "]".repeat(depth);
  expect(await preview(nested(48))).toEqual(JSON.parse(nested(48)));
  expect(await preview(nested(49))).toBe("<omitted>");
});

test("a stalled JSON preview times out and leaves the original readable", async () => {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const res = new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
        c.enqueue(new TextEncoder().encode('{"a":'));
      },
    }),
    { headers: { "content-type": "application/json" } },
  );
  expect(await previewBody(res, "globalBearerAuth", "response")).toBe(
    "<omitted>",
  );
  controller.enqueue(new TextEncoder().encode("1}"));
  controller.close();
  expect(await res.json()).toEqual({ a: 1 });
}, 2000);

test("streaming requests are never cloned even with a JSON media type", async () => {
  const req = new Request("https://example.invalid", {
    method: "POST",
    body: new Blob(['{"key":"value"}'], { type: "application/json" }),
  });
  const clone = vi.spyOn(req, "clone");
  expect(await previewBody(req, "requestBodyPostWildcard", "request")).toBe(
    "<stream>",
  );
  expect(clone).not.toHaveBeenCalled();
  expect(req.bodyUsed).toBe(false);
});

test("streaming and binary responses are never cloned", async () => {
  for (const type of [
    "application/jsonl",
    "application/x-ndjson",
    "application/ndjson",
    "text/event-stream",
    "application/octet-stream",
  ]) {
    const res = new Response(new ReadableStream(), {
      headers: { "content-type": type },
    });
    const clone = vi.spyOn(res, "clone");
    expect(await previewBody(res, "globalBearerAuth", "response")).toBe(
      type === "application/octet-stream" ? "<omitted>" : "<stream>",
    );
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
  form.append("X-Auth-Key", "probe-credential");
  const request = new Request("https://example.invalid", {
    method: "POST",
    body: form,
  });
  rememberFormPreview(request, form, "sensitiveMultipartRedaction");
  expect(
    await previewBody(
      request,
      "sensitiveMultipartRedaction",
      "request",
      request,
    ),
  ).toEqual([
    ["tokens", "[REDACTED]"],
    ["tokens", "[REDACTED]"],
    ["metadata", "[REDACTED]"],
    ["file", "<file>"],
    ["name", "ordinary"],
    ["X-Auth-Key", "[REDACTED]"],
  ]);
  expect(
    await previewBody(request, "sensitiveMultipartRedaction", "request"),
  ).toBe("<omitted>");
  expect((await request.formData()).getAll("tokens")).toEqual([
    "probe-one",
    "probe-two",
  ]);
});

test("split content types use their generated operation identifiers", async () => {
  const message = json('{"name":"ordinary","value":"probe-split"}');
  expect(
    await previewBody(message, "sensitiveSplitRedaction_json", "request"),
  ).toEqual({ name: "ordinary", value: "[REDACTED]" });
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

test("zero-byte JSON previews are empty", async () => {
  expect(await previewBody(json(""), "globalBearerAuth", "response")).toBe(
    "<empty>",
  );
});
