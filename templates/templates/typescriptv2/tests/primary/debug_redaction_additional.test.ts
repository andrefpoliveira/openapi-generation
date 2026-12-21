import { inspect } from "node:util";
import { afterEach, expect, test, vi } from "vitest";
import { SDK } from "../index.js";
import { resetEnv } from "../lib/env.js";
import { HTTPClient } from "../lib/http.js";
import { APIError } from "../sdk/models/errors/apierror.js";

afterEach(() => {
  resetEnv();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function capture() {
  const calls: unknown[][] = [];
  const record = (...args: unknown[]) => {
    calls.push(args);
  };
  return {
    logger: { group: record, log: record, groupEnd() {} },
    output: () =>
      inspect(calls, {
        depth: null,
        maxStringLength: null,
        maxArrayLength: null,
      }),
    calls,
  };
}

test.each(
  ["off", "console", "custom"].flatMap((mode) =>
    [302, 418].map((status) => ({ mode, status })),
  ),
)(
  "HTTP diagnostics with $mode logging for $status",
  async ({ mode, status }) => {
    resetEnv();
    vi.stubEnv("SPEAKEASY_DEBUG", String(mode !== "off"));
    const standard = capture();
    const custom = capture();
    vi.spyOn(console, "group").mockImplementation(standard.logger.group);
    vi.spyOn(console, "log").mockImplementation(standard.logger.log);
    vi.spyOn(console, "groupEnd").mockImplementation(standard.logger.groupEnd);
    const wire: Request[] = [];
    const sdk = new SDK({
      serverURL:
        "https://example.invalid/?probe-name&key=probe-query&key=2&%70robe-key",
      security: { accessToken: "probe-bearer" },
      ...(mode === "custom" ? { debugLogger: custom.logger } : {}),
      httpClient: new HTTPClient({
        fetcher: async (input) => {
          wire.push(input as Request);
          return Response.json(
            {
              detail: "visible",
              signingSecret: "probe-body",
              headers: {
                "X-Authorization": "probe-auth",
                x_auth_key: "probe-auth-key",
                "Ocp-Apim-Subscription-Key": "probe-subscription",
              },
            },
            {
              status,
              statusText: "probe-status",
              headers: {
                "Set-Cookie": "id=probe-response",
                Location: "/?probe-location",
                "Content-Location": "/?probe-content",
                Link: "</?probe-link>",
                "X-Request-ID": "trace-123",
                Authorization: "probe-returned",
              },
            },
          );
        },
      }),
    });
    const error = await sdk.auth
      .globalBearerAuth({
        extraQuery: { cursor: "probe-extra" },
        headers: {
          "X-aPi-Key": "probe-key",
          Cookie: "sid=probe-cookie; a=probe-b",
          Referer: "https://example.invalid/?probe-referer",
          "Proxy-Authorization": "probe-proxy",
        },
      })
      .catch((e) => e);
    expect(error).toBeInstanceOf(APIError);
    expect(error.message + String(error) + error.stack).not.toContain("probe-");
    expect(error.message).toContain('"signingSecret":"[REDACTED]"');
    expect(error.message).toContain('"X-Authorization":"[REDACTED]"');
    expect(error.httpMeta.body).toContain("probe-body");
    expect(wire).toHaveLength(1);
    expect(wire[0]?.headers.get("authorization")).toBe("Bearer probe-bearer");
    expect(wire[0]?.headers.get("cookie")).toBe("sid=probe-cookie; a=probe-b");
    expect(wire[0]?.url).toContain("probe-query");
    expect(wire[0]?.url).toContain("probe-extra");
    if (mode !== "console") expect(standard.calls).toHaveLength(0);
    if (mode !== "custom") expect(custom.calls).toHaveLength(0);
    if (mode === "off") return;
    const output = (mode === "custom" ? custom : standard).output();
    expect(output).not.toMatch(/probe-|%70robe-|cursor=|key=/);
    expect(
      output.match(/GET https:\/\/example.invalid\/bearer\?\[REDACTED\]/g),
    ).toHaveLength(2);
    expect(output).toContain("authorization: [REDACTED]");
    expect(output).toContain("set-cookie: [REDACTED]");
    expect(output).toContain("trace-123");
    expect(output).toContain(String(status));
    expect(output).toContain("visible");
  },
);

test.each(["off", "always", "response"])(
  "logger failures preserve hook errors (%s)",
  async (mode) => {
    const cause = new Error("hook failure");
    const fetcher = vi.fn(async () => new Response(null, { status: 403 }));
    const sdk = new SDK({
      httpClient: new HTTPClient({ fetcher }),
      ...(mode === "off"
        ? {}
        : {
            debugLogger: {
              group(label?: string) {
                if (mode === "always" || label?.includes("Response"))
                  throw new Error("logger");
              },
              groupEnd() {},
              log() {
                if (mode === "always") throw new Error("logger");
              },
            },
          }),
    });
    vi.spyOn(sdk.auth._options.hooks!, "afterError").mockRejectedValue(cause);
    await expect(sdk.auth.globalBearerAuth()).rejects.toMatchObject({ cause });
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);

test("each retry logs the final SDK hook headers and URL", async () => {
  const { logger, output } = capture();
  const wire: string[] = [];
  const sdk = new SDK({
    debugLogger: logger,
    httpClient: new HTTPClient({
      fetcher: async (input) => {
        wire.push((input as Request).headers.get("authorization")!);
        return wire.length === 1
          ? new Response(null, { status: 503 })
          : Response.json({ token: "probe-result", authenticated: true });
      },
    }),
  });
  vi.spyOn(sdk.auth._options.hooks!, "beforeRequest").mockImplementation(
    async (_, req) => {
      req.headers.set("Authorization", "probe-" + wire.length);
      req.headers.set("X-Tenant-Auth", "probe-inactive");
      return new Request(req.url + "?probe-hook", req);
    },
  );
  const result = await sdk.auth.globalBearerAuth({
    retries: {
      strategy: "backoff",
      backoff: {
        initialInterval: 1,
        maxInterval: 2,
        exponent: 1,
        maxElapsedTime: 1000,
      },
    },
  });
  expect(result.httpMeta.response.status).toBe(200);
  expect(result.token?.token).toBe("probe-result");
  expect(wire).toEqual(["probe-0", "probe-1"]);
  expect(output().match(/\?\[REDACTED\]/g)).toHaveLength(4);
  expect(output()).not.toMatch(/probe-/);
});

test("redacts marked wire fields on both sides without changing payloads", async () => {
  const { logger, output } = capture();
  let wire = "";
  const sdk = new SDK({
    debugLogger: logger,
    httpClient: new HTTPClient({
      fetcher: async (input) => {
        wire = await (input as Request).text();
        return Response.json({
          ...JSON.parse(wire),
          nested: { "wire-code": "probe-return", label: "readable-response" },
          labels: { visible: "declared", dynamic: "probe-map" },
          unrelated: { value: "ordinary" },
        });
      },
    }),
  });
  const result = await sdk.sensitiveBodies.redaction(
    {
      name: "example",
      nested: { passphrase: "probe-request", label: "readable-request" },
      items: [{ value: "probe-array" }],
      whole: { value: "probe-whole" },
      tree: { children: [{ value: "probe-recursive" }] },
      secretOrText: { value: "probe-union" },
      secretOrFlag: false,
      tokensOrLabel: { label: "safe-union" },
    },
    { extraBody: { clientSecrets: [123, "probe-extra"] } },
  );
  expect(wire).toContain('"wire-code":"probe-request"');
  expect(wire).toContain("probe-extra");
  expect(result.sensitiveBodyPayload?.nested?.passphrase).toBe("probe-return");
  expect(result.sensitiveBodyPayload?.items?.[0]?.value).toBe("probe-array");
  expect(output()).not.toContain("probe-");
  for (const text of [
    "readable-request",
    "readable-response",
    "declared",
    "ordinary",
    "safe-union",
    "wire-code",
    "[REDACTED]",
  ]) {
    expect(output()).toContain(text);
  }
});

test.each([{ queryKey: "probe-query" }, { tenantKey: "probe-header" }])(
  "pagination follows masked cursors with %o",
  async (security) => {
    const { logger, output } = capture();
    const requests: Request[] = [];
    const sdk = new SDK({
      debugLogger: logger,
      httpClient: new HTTPClient({
        fetcher: async (input) => {
          requests.push(input as Request);
          return Response.json(
            requests.length === 1
              ? { nextPageToken: "probe-cursor", tokenCount: 2 }
              : {},
            {
              headers: { "x-tenant-auth": "probe-response" },
            },
          );
        },
      }),
    });
    const page = await sdk.sensitiveBodies.listDiagnosticPages(security);
    expect(page.object?.nextPageToken).toBe("probe-cursor");
    await page.next();
    expect(requests).toHaveLength(2);
    expect(requests[1]?.url).toContain("pageToken=probe-cursor");
    if (security.queryKey)
      expect(requests[0]?.url).toContain("session=probe-query");
    else expect(requests[0]?.headers.get("x-tenant-auth")).toBe("probe-header");
    expect(output()).not.toContain("probe-");
    expect(output()).toContain("nextPageToken: '[REDACTED]'");
    expect(output()).toContain("tokenCount: 2");
    expect(output()).toContain("x-tenant-auth: [REDACTED]");
  },
);

test("a delayed JSON Lines response remains readable after logging", async () => {
  const { logger, output } = capture();
  const stream = new TransformStream<Uint8Array, Uint8Array>();
  const response = new Response(stream.readable, {
    headers: { "content-type": "application/jsonl" },
  });
  const clone = vi.spyOn(response, "clone");
  const sdk = new SDK({
    debugLogger: logger,
    httpClient: new HTTPClient({ fetcher: async () => response }),
  });
  const result = await sdk.sensitiveBodies.streamRedaction();
  expect(clone).not.toHaveBeenCalled();
  expect(response.bodyUsed).toBe(false);
  expect(output()).toContain("<stream>");
  const writer = stream.writable.getWriter();
  const sent = writer
    .write(new TextEncoder().encode('{"value":"probe-item"}\n'))
    .then(() => writer.close());
  const items = [];
  for await (const item of result.sensitiveBodyNested!) items.push(item);
  await sent;
  expect(items).toEqual([{ value: "probe-item" }]);
  expect(output()).not.toContain("probe-item");
});

test("async logger failures cannot interrupt or delay dispatch", async () => {
  const reject = vi.fn(async () => {
    throw new Error("logger unavailable");
  });
  const fetcher = vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    return Response.json({ authenticated: true, token: "probe-result" });
  });
  const sdk = new SDK({
    security: { oauth2: "probe-oauth" },
    debugLogger: {
      group: reject,
      groupEnd: reject,
      log: vi
        .fn()
        .mockReturnValueOnce(new Promise<void>(() => {}))
        .mockImplementation(reject),
    },
    httpClient: new HTTPClient({ fetcher }),
  });
  const result = await sdk.auth.globalBearerAuth();
  expect(result.token?.token).toBe("probe-result");
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(reject).toHaveBeenCalled();
});

test("a throwing groupEnd closes the outer group and cannot retry dispatch", async () => {
  const groupEnd = vi.fn(() => {
    throw new Error("logger");
  });
  const log = vi.fn();
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    expect((input as Request).headers.get("authorization")).toBe(
      "Bearer probe-oauth",
    );
    return Response.json({ authenticated: true, token: "probe-result" });
  });
  const sdk = new SDK({
    security: { oauth2: "probe-oauth" },
    debugLogger: { group() {}, log, groupEnd },
    httpClient: new HTTPClient({ fetcher }),
  });
  const result = await sdk.auth.globalBearerAuth();
  expect(result.token?.token).toBe("probe-result");
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledWith("authorization: [REDACTED]");
  expect(inspect(log.mock.calls)).not.toContain("probe-oauth");
  expect(groupEnd).toHaveBeenCalledTimes(2);
  expect(log).toHaveBeenLastCalledWith("Failed to write debug log");
});

test.each([
  { debug: false, operation: "SSE" },
  { debug: true, operation: "SSE" },
  { debug: false, operation: "binary" },
  { debug: true, operation: "binary" },
  { debug: false, operation: "wildcard" },
  { debug: true, operation: "wildcard" },
])(
  "JSON errors on a $operation operation retain safe fields (debug $debug)",
  async ({ debug, operation }) => {
    vi.stubEnv("SPEAKEASY_DEBUG", "false");
    const { logger, output } = capture();
    const body = { message: "overloaded", token: "probe-token" };
    const sdk = new SDK({
      ...(debug ? { debugLogger: logger } : {}),
      httpClient: new HTTPClient({
        fetcher: async () => Response.json(body, { status: 400 }),
      }),
    });
    const request =
      operation === "SSE"
        ? sdk.eventstreams.chat({ prompt: "hello" })
        : operation === "wildcard"
        ? sdk.sensitiveBodies.downloadDiagnosticFile()
        : sdk.responseBodies.responseBodyBytesGet();
    const err = await request.catch((e) => e);
    expect(err).toBeInstanceOf(APIError);
    expect(err.httpMeta.body).toBe(JSON.stringify(body));
    expect(err.message).toContain(
      'Body: {"message":"overloaded","token":"[REDACTED]"}',
    );
    expect(String(err) + err.stack + output()).not.toContain("probe-");
    if (debug) expect(output()).toContain("overloaded");
  },
);

test("JSON errors on a JSON Lines operation mask marked item fields", async () => {
  const { logger, output } = capture();
  const body = {
    message: "overloaded",
    token: "probe-token",
    value: "probe-marked",
  };
  const sdk = new SDK({
    debugLogger: logger,
    httpClient: new HTTPClient({
      fetcher: async () =>
        Response.json(body, {
          status: 400,
          headers: { "content-type": "application/problem+json" },
        }),
    }),
  });
  const err = await sdk.sensitiveBodies.streamRedaction().catch((e) => e);
  expect(err).toBeInstanceOf(APIError);
  expect(err.httpMeta.body).toBe(JSON.stringify(body));
  expect(err.message).toContain(
    'Body: {"message":"overloaded","token":"[REDACTED]","value":"[REDACTED]"}',
  );
  expect(output()).toContain("value: '[REDACTED]'");
  expect(output()).toContain("overloaded");
  expect(String(err) + err.stack + output()).not.toContain("probe-");
});

test("a JSON success on an SSE operation gets a redacted preview", async () => {
  const { logger, output } = capture();
  const sdk = new SDK({
    debugLogger: logger,
    httpClient: new HTTPClient({
      fetcher: async () =>
        Response.json([{ data: "[DONE]", token: "probe-token" }]),
    }),
  });
  await sdk.eventstreams.chat({ prompt: "hello" });
  expect(output()).toContain("[DONE]");
  expect(output()).toContain("token: '[REDACTED]'");
  expect(output()).not.toContain("probe-");
});

test("custom security headers are masked after the hook runs", async () => {
  const { logger, output } = capture();
  let wire: string | null = null;
  const sdk = new SDK({
    security: { customSchemeAppId: { appId: "app-1", secret: "probe-hook" } },
    debugLogger: logger,
    httpClient: new HTTPClient({
      fetcher: async (request) => {
        wire = (request as Request).headers.get("x-security-secret");
        return new Response(null, {
          status: 200,
          headers: {
            "X-Subject-Token": "probe-response",
            Refresh: "0; url=https://example.invalid/?code=probe-url",
          },
        });
      },
    }),
  });
  await sdk.authNew.customSchemeAppId();
  expect(wire).toBe("probe-hook");
  expect(output()).toContain("x-security-app-id: app-1");
  expect(output()).toContain("x-security-secret: [REDACTED]");
  expect(output()).toContain("x-subject-token: [REDACTED]");
  expect(output()).toContain("refresh: [REDACTED]");
  expect(output()).not.toContain("probe-");
});

test("multipart diagnostics hide marked metadata and files while preserving the upload", async () => {
  const { logger, output } = capture();
  const sdk = new SDK({
    debugLogger: logger,
    httpClient: new HTTPClient({
      fetcher: async (request) => {
        const form = await (request as Request).formData();
        expect(form.get("metadata")).toContain("probe-metadata");
        expect(form.getAll("tokens")).toEqual(["probe-one", "probe-two"]);
        const file = form.get("file") as File;
        expect(file.name).toBe("probe-name.txt");
        expect(await file.text()).toBe("probe-content");
        return new Response(null);
      },
    }),
  });
  await sdk.sensitiveBodies.multipartRedaction({
    name: "ordinary",
    metadata: { value: "probe-metadata" },
    tokens: ["probe-one", "probe-two"],
    file: {
      fileName: "probe-name.txt",
      content: new TextEncoder().encode("probe-content"),
    },
  });
  expect(output()).not.toContain("probe-");
  expect(output()).toContain("ordinary");
  expect(output()).toContain("<file>");
  expect(output()).toContain("[REDACTED]");
});

test.each([200, 201])(
  "JSON file downloads bypass the logger body reader (%i)",
  async (status) => {
    const { logger, output } = capture();
    const response = Response.json({ data: "probe-file" }, { status });
    const clone = vi.spyOn(response, "clone");
    const sdk = new SDK({
      debugLogger: logger,
      httpClient: new HTTPClient({ fetcher: async () => response }),
    });
    await sdk.sensitiveBodies.downloadDiagnosticFile();
    expect(clone).not.toHaveBeenCalled();
    expect(output()).toContain("<stream>");
    expect(output()).not.toContain("probe-file");
    expect(await response.json()).toEqual({ data: "probe-file" });
  },
);

test.each([1, 65537])(
  "an upload with an empty filename never logs file bytes (%i)",
  async (size) => {
    const { logger, output } = capture();
    const contents = "probe-file" + "x".repeat(size);
    const sdk = new SDK({
      debugLogger: logger,
      httpClient: new HTTPClient({
        fetcher: async (request) => {
          expect(await (request as Request).text()).toContain(contents);
          return new Response(null);
        },
      }),
    });
    await sdk.sensitiveBodies.multipartRedaction({
      name: "ordinary",
      file: new File([contents], "", { type: "text/plain" }),
    });
    expect(output()).toContain("ordinary");
    expect(output()).toContain("<file>");
    expect(output()).not.toContain("probe-file");
  },
);
