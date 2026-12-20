import { test, expect } from "vitest";

import { HTTPClient } from "../lib/http.js";
import { SDK } from "../index.js";
import { ErrorT } from "../sdk/models/errors/error.js";
import { APIError } from "../sdk/models/errors/apierror.js";
import { StatusGetXSpeakeasyErrorsResponseBody } from "../sdk/models/errors/statusgetxspeakeasyerrors.js";
import { ErrorUnionPostRequestBody } from "../sdk/models/operations/errorunionpost.js";
import { ErrorUnionDiscriminatedPostRequestBody } from "../sdk/models/operations/erroruniondiscriminatedpost.js";
import { ErrorType1 } from "../sdk/models/errors/errortype1.js";
import { ErrorType2 } from "../sdk/models/errors/errortype2.js";

import { HTTPBIN_URL, recordTest } from "./common_helpers.js";

test("Test Status Get Error Default Error Codes", async () => {
  recordTest("errors-status-get-error-default-error-codes");

  const sdk = new SDK({ serverURL: HTTPBIN_URL });

  // When `clientServerStatusCodesAsErrors: true` is set (default), 4XX and 5XX ranges
  // are automatically treated as errors.

  // 400 and 500 responses are explicitly defined
  await sdk.errors.statusGetError(400).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(APIError);
      expect(`${err}`).toBe(
        `APIError: API error occurred: Status 400 Content-Type "text/html; charset=utf-8". Body: ""`,
      );
    },
  );

  await sdk.errors.statusGetError(500).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(APIError);
      expect(`${err}`).toBe(
        `APIError: API error occurred: Status 500 Content-Type "text/html; charset=utf-8". Body: ""`,
      );
    },
  );

  // 404 and 503 responses are undefined but still treated as errors by default
  await sdk.errors.statusGetError(404).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(APIError);
      expect(`${err}`).toBe(
        `APIError: API error occurred: Status 404 Content-Type "text/html; charset=utf-8". Body: ""`,
      );
    },
  );

  await sdk.errors.statusGetError(503).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(APIError);
      expect(`${err}`).toBe(
        `APIError: API error occurred: Status 503 Content-Type "text/html; charset=utf-8". Body: ""`,
      );
    },
  );
});

test("Test Status Get Error 300 Non Error", async () => {
  recordTest("errors-status-get-error300-non-error");

  const sdk = new SDK({ serverURL: HTTPBIN_URL });

  const res = await sdk.errors.statusGetError(300);
  expect(res.httpMeta.response.status).toBe(300);
});

test("Test Status Get Error X-Speakeasy-Errors", async () => {
  recordTest("errors-status-get-error-x-speakeasy-errors");

  const sdk = new SDK({ serverURL: HTTPBIN_URL });

  // 400 response is explicitly defined and is marked as an error in `x-speakeasy-errors`
  await sdk.errors.statusGetXSpeakeasyErrors(400).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(APIError);
      expect(err).toHaveProperty(["httpMeta", "response", "status"], 400);
      expect(`${err}`).toEqual(
        `APIError: API error occurred: Status 400. Body: {"message":"an error occurred","code":"400","type":"internal"}`,
      );
    },
  );

  // 401 response is undefined but it is marked as an error in `x-speakeasy-errors`
  await sdk.errors.statusGetXSpeakeasyErrors(401).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(APIError);
      expect(err).toHaveProperty(["httpMeta", "response", "status"], 401);
      expect(`${err}`).toEqual(
        `APIError: API error occurred: Status 401. Body: {"message":"an error occurred","code":"401","type":"internal"}`,
      );
    },
  );

  // 402 response is undefined and is not treated as an API error since it's not listed in `x-speakeasy-errors`.
  // Instead we raise a "Unexpected Status" exception.

  await sdk.errors.statusGetXSpeakeasyErrors(402).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(APIError);
      expect(err).toHaveProperty(["httpMeta", "response", "status"], 402);
      expect(`${err}`).toEqual(
        `APIError: Unexpected Status or Content-Type: Status 402. Body: {"message":"an error occurred","code":"402","type":"internal"}`,
      );
    },
  );

  // Both 500 and 501 responses are marked as errors since `5XX` is listed `x-speakeasy-errors`.
  await sdk.errors.statusGetXSpeakeasyErrors(500).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(ErrorT);
      expect(`${err}`).toEqual("ErrorT: an error occurred");
      expect(err).toHaveProperty("code", "500");
    },
  );

  await sdk.errors.statusGetXSpeakeasyErrors(501).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(StatusGetXSpeakeasyErrorsResponseBody);
      expect(`${err}`).toEqual(
        "StatusGetXSpeakeasyErrorsResponseBody: an error occurred",
      );
      expect(err).toHaveProperty("code", "501");
    },
  );
});

test("Test Status Get Success X-Speakeasy-Errors Empty Status Code List", async () => {
  recordTest("errors-status-get-error-x-speakeasy-errors-none");

  const sdk = new SDK();

  // `x-speakeasy-errors` overrides the `clientServerStatusCodesAsErrors` setting
  // with a dummy list, meaning all responses are treated as non-errors.

  const res200 = await sdk.errors.statusGetNonError(200);
  expect(res200.httpMeta.response.status).toBe(200);

  const res400 = await sdk.errors.statusGetNonError(400);
  expect(res400.httpMeta.response.status).toBe(400);

  const res500 = await sdk.errors.statusGetNonError(500);
  expect(res500.httpMeta.response.status).toBe(500);
});

test("Test Status Get Success X-Speakeasy-Errors Unspecified Responses", async () => {
  recordTest("errors-status-get-error-x-speakeasy-errors-default");

  const sdk = new SDK();

  // `x-speakeasy-errors` overrides the `clientServerStatusCodesAsErrors` setting
  // by marking all *unspecified* responses as errors.

  // 200 and 400 responses are explicitly defined, so they are treated as non-errors.
  const res200 = await sdk.errors.statusGetDefaultError(200);
  expect(res200.httpMeta.response.status).toBe(200);

  const res400 = await sdk.errors.statusGetDefaultError(400);
  expect(res400.httpMeta.response.status).toBe(400);

  // 404 and 500 responses are undefined, so they are treated as errors.
  await sdk.errors.statusGetDefaultError(404).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(APIError);
      expect(err).toHaveProperty(["httpMeta", "response", "status"], 404);
      expect(`${err}`).toBe(
        `APIError: API error occurred: Status 404 Content-Type "text/html; charset=utf-8". Body: ""`,
      );
    },
  );

  await sdk.errors.statusGetDefaultError(500).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(APIError);
      expect(err).toHaveProperty(["httpMeta", "response", "status"], 500);
      expect(`${err}`).toBe(
        `APIError: API error occurred: Status 500 Content-Type "text/html; charset=utf-8". Body: ""`,
      );
    },
  );

  // To make sure the catch-all "default" code gets properly applied in `templateErrorStatusCodesCheck`,
  // an AfterError hook was added to Hooks/TestHook.ts to recover from 418 error.
  const res418 = await sdk.errors.statusGetDefaultError(418);
  expect(res418.httpMeta.response.status).toBe(200);
});

test("Test Errors Connection Error", async () => {
  recordTest("errors-connection-error");

  const sdk = new SDK({ serverURL: HTTPBIN_URL });

  await expect(
    sdk.errors.connectionErrorGet({ timeoutMs: 1000 }),
  ).rejects.toThrow(/(fetch failed|operation was aborted due to timeout)/);
});

test("Test Union Of Errors", async () => {
  recordTest("errors-union-of-errors");

  const sdk = new SDK({ serverURL: HTTPBIN_URL });

  const req1: ErrorUnionPostRequestBody = { error: "Error1" };
  await sdk.errors.errorUnionPost(req1).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(ErrorType1);
      expect(Object.keys(err.data$).sort()).toEqual(["error", "httpMeta"]);
      [err, err.data$].forEach((e) => {
        expect(e).toHaveProperty(["httpMeta", "response", "status"], 500);
        expect(e).toHaveProperty(["error"], "Error1");
      });
    },
  );

  const req2: ErrorUnionPostRequestBody = {
    errorType2Message: { message: "Error2" },
  };
  await sdk.errors.errorUnionPost(req2).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(ErrorType2);
      [err, err.data$].forEach((e) => {
        expect(e).toHaveProperty(["httpMeta", "response", "status"], 500);
        expect(e).toHaveProperty(["error", "message"], "Error2");
      });
    },
  );
});

test("Test Discriminated Union Of Errors", async () => {
  recordTest("errors-union-of-errors-discriminated");

  // For discriminated unions, zod typings are altered to explicitly
  // list the discriminator key as having a literal string type.
  // The errors thrown are thus expected to be of type `Object`, e.g.:
  //   TaggedError1$inboundSchema.and(
  //     z.object({ tag: z.literal("tag1") }).transform((v) => ({ tag: v.tag })),
  //   ),

  const sdk = new SDK({ serverURL: HTTPBIN_URL });

  const req1: ErrorUnionDiscriminatedPostRequestBody = {
    tag: "tag1",
    error: "Error1",
  };
  await sdk.errors.errorUnionDiscriminatedPost(req1).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(Object);
      expect(err).toHaveProperty(["name"], "TaggedError1");
      [err, err.data$].forEach((e) => {
        expect(e).toHaveProperty(["httpMeta", "response", "status"], 400);
        expect(e).toHaveProperty(["tag"], "tag1");
        expect(e).toHaveProperty(["error"], "Error1");
      });
    },
  );

  const req2: ErrorUnionDiscriminatedPostRequestBody = {
    tag: "tag2",
    taggedError2Message: { message: "Error2" },
  };
  await sdk.errors.errorUnionDiscriminatedPost(req2).then(
    () => {
      expect.unreachable("sdk call is expected to fail");
    },
    (err) => {
      expect(err).toBeInstanceOf(Object);
      expect(err).toHaveProperty(["name"], "TaggedError2");
      [err, err.data$].forEach((e) => {
        expect(e).toHaveProperty(["httpMeta", "response", "status"], 400);
        expect(e).toHaveProperty(["tag"], "tag2");
        expect(e).toHaveProperty(["error", "message"], "Error2");
      });
    },
  );
});

test.each([400, 402])(
  "default errors sanitize JSON before formatting status %i",
  async (status) => {
    const raw = JSON.stringify({
      items: [{ clientSecrets: [false, "probe-key"] }],
      tokenCount: 2,
      privateKey: "probe-body".repeat(1500),
    });
    const sdk = new SDK({
      httpClient: new HTTPClient({
        fetcher: async () =>
          new Response(raw, {
            status,
            headers: { "content-type": "application/json" },
          }),
      }),
    });
    const err = await sdk.errors
      .statusGetXSpeakeasyErrors(status)
      .catch((e) => e);
    expect(err).toBeInstanceOf(APIError);
    expect(err.httpMeta.body).toBe(raw);
    expect(err.message).toContain(
      status === 402
        ? "Unexpected Status or Content-Type"
        : "API error occurred",
    );
    expect(err.message).toContain(
      'Body: {"items":[{"clientSecrets":"[REDACTED]"}],"tokenCount":2,"privateKey":"[REDACTED]"}',
    );
    expect(err.message + String(err) + err.stack).not.toContain("probe-");
  },
);

test("response graph masks an entire marked object before fallback display", async () => {
  const sdk = new SDK({
    httpClient: new HTTPClient({
      fetcher: async () =>
        Response.json(
          { whole: { value: "probe-marked" }, name: "shown" },
          { status: 418 },
        ),
    }),
  });
  const err = await sdk.sensitiveBodies
    .redaction({ name: "test" })
    .catch((e) => e);
  expect(err).toBeInstanceOf(APIError);
  expect(err.message).toContain('Body: {"whole":"[REDACTED]","name":"shown"}');
  expect(err.httpMeta.body).toContain("probe-marked");
  expect(String(err) + err.stack).not.toContain("probe-marked");
});

test("missing context, invalid or oversized bodies are omitted", () => {
  const response = Response.json({}, { status: 400 });
  const request = new Request("https://example.invalid");
  for (const [body, id] of [
    ['{"value":"probe-direct"}', undefined],
    ['{"value":"\uFFFDprobe-invalid"}', "globalBearerAuth"],
    ['{"value":"probe-malformed"', "globalBearerAuth"],
    [
      JSON.stringify({ value: "probe-" + "é".repeat(33000) }),
      "globalBearerAuth",
    ],
  ] as const) {
    const meta = { request, response, body };
    const err = new APIError("Failed", meta, id);
    expect(err.httpMeta).toBe(meta);
    expect(err.message).toBe("Failed: Status 400. Body: <omitted>");
    expect(String(err) + err.stack).not.toContain("probe-");
  }
});

test("fallback rendering uses error schema fields and truncates only sanitized text", async () => {
  const raw = JSON.stringify({
    value: "probe-secret",
    detail: "a".repeat(10100),
  });
  const safe = JSON.stringify({
    value: "[REDACTED]",
    detail: "a".repeat(10100),
  });
  const sdk = new SDK({
    httpClient: new HTTPClient({
      fetcher: async () =>
        new Response(raw, {
          status: 418,
          headers: { "content-type": "application/problem+json" },
        }),
    }),
  });
  const err = await sdk.sensitiveBodies
    .redaction({ name: "test" })
    .catch((e) => e);
  expect(err.httpMeta.body).toBe(raw);
  expect(err.message).toContain(
    "\nBody: " +
      safe.slice(0, 10000) +
      "...and " +
      (safe.length - 10000) +
      " more chars",
  );
  expect(String(err) + err.stack).not.toContain("probe-secret");
});

test("a text error containing valid JSON stays out of the fallback message", async () => {
  const body = '"probe-text"';
  const sdk = new SDK({
    httpClient: new HTTPClient({
      fetcher: async () =>
        new Response(body, {
          status: 400,
          headers: { "content-type": "text/plain" },
        }),
    }),
  });
  const err = await sdk.errors.statusGetXSpeakeasyErrors(400).catch((e) => e);
  expect(err).toBeInstanceOf(APIError);
  expect(err.httpMeta.body).toBe(body);
  expect(err.message).toContain("Body: <omitted>");
  expect(String(err) + err.stack).not.toContain("probe-text");
});
