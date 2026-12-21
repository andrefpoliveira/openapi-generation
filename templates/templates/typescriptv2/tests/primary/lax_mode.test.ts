import { expect, test } from "vitest";
import { z } from "zod";
import * as types from "../sdk/types/primitives.js";

test("lax mode defaults omitted required keys and preserves optional keys", () => {
  const schema = z.object({
    name: types.string(),
    count: types.number(),
    enabled: types.boolean(),
    label: types.nullable(types.string()),
    note: types.optional(types.string()),
  });

  const defaults = { name: "", count: 0, enabled: false, label: null };
  expect(schema.parse({})).toStrictEqual(defaults);
  expect(schema.parse({ count: undefined, note: undefined })).toStrictEqual({
    ...defaults,
    note: undefined,
  });
  expect(schema.safeParse({ count: "invalid" }).success).toBe(false);
});
