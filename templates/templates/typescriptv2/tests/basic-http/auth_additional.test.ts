import { HTTPClient } from "../lib/http.js";
import { expect, test } from "vitest";

import { SDK } from "../index.js";
import { recordTest } from "./common_helpers.js";

test("Basic Auth Operation Optional", async () => {
  recordTest("auth-basic-auth-operation-optional");

  const sdk = new SDK({
    security: {
      username: "wrongUser",
      password: "wrongPass",
    },
  });

  const res = await sdk.auth.basicAuthOptional({
    username: "testUser",
    password: "testPass",
  });

  expect(res.httpMeta.response.status).toBe(200);
  expect(res.basicAuthResponse).toBeDefined();
  expect(res.basicAuthResponse!.authenticated).toBe(true);
  expect(res.basicAuthResponse!.user).toBe("testUser");

  const sdk2 = new SDK({
    security: {
      username: "testUser",
      password: "testPass",
    },
  });

  await expect(sdk2.auth.basicAuthOptional({})).rejects.toThrow();
});

test("basic authentication and error tokens are masked in diagnostics", async () => {
  const calls: unknown[] = [];
  const record = (...args: unknown[]) => {
    calls.push(...args);
  };
  const encoded = btoa("example:probe-password");
  let header: string | null = null;
  const sdk = new SDK({
    security: { username: "example", password: "probe-password" },
    debugLogger: { log: record, group: record, groupEnd() {} },
    httpClient: new HTTPClient({
      fetcher: async (req) => {
        header = (req as Request).headers.get("authorization");
        return Response.json(
          { tokens: [0, "probe-body"], count: 2 },
          { status: 403 },
        );
      },
    }),
  });
  const error = await sdk.auth
    .basicAuthOptional({ username: "example", password: "probe-password" })
    .catch((e) => e);
  expect(header).toBe("Basic " + encoded);
  expect(JSON.stringify(calls)).not.toContain(encoded);
  expect(JSON.stringify(calls)).not.toContain("probe-");
  expect(JSON.stringify(calls)).toContain("authorization: [REDACTED]");
  expect(String(error)).toContain('"tokens":"[REDACTED]"');
  expect(String(error)).not.toContain("probe-body");
});
