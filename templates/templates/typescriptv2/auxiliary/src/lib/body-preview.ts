import {
  bodyGraph,
  isStreamingRequest,
  isCredential,
  type BodyGraph,
  type BodyNode,
} from "./redact.js";

const maxBytes = 64 * 1024;
const omitted = "<omitted>";
const mask = "[REDACTED]";

function isJSON(type: string) {
  return /^(application|text)\/(?:[\w.+-]+\+)?json$/.test(type);
}

function mediaType(message: Request | Response) {
  return (
    message.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ??
    ""
  );
}

function child(node: BodyNode, key: string): number {
  if (node.fields && Object.prototype.hasOwnProperty.call(node.fields, key)) {
    return node.fields[key] ?? 0;
  }
  return node.values ?? 0;
}

function matchingNodes(
  graph: BodyGraph | undefined,
  ids: number[],
  shape: string,
) {
  if (!graph || !ids.length) return [];
  const pending = new Set(ids);
  const matches: BodyNode[] = [];
  let plain = false;
  for (const id of pending) {
    const node = graph.nodes[id];
    if (!node) throw new Error();
    if (node.sensitive) return [node];
    if (node.variants) {
      for (const variant of node.variants) pending.add(variant);
      if (node.plain?.includes(shape)) plain = true;
    } else if (
      (shape === "array" && node.item) ||
      (shape === "object" && (node.fields || node.values))
    ) {
      matches.push(node);
    }
  }
  if (!matches.length && !plain) throw new Error();
  return matches;
}

function redactJSON(text: string, graph?: BodyGraph): unknown {
  let remaining = 4096;
  function visit(
    value: unknown,
    ids: number[],
    depth: number,
    sensitive = false,
  ): unknown {
    if (--remaining < 0 || depth > 48) throw new Error();
    if (value === null) return null;
    if (sensitive) return mask;
    const nodes = matchingNodes(
      graph,
      ids,
      Array.isArray(value) ? "array" : typeof value,
    );
    if (nodes.some((node) => node.sensitive)) return mask;
    if (Array.isArray(value)) {
      const items = nodes.map((node) => node.item ?? 0).filter(Boolean);
      return value.map((item) => visit(item, items, depth + 1));
    }
    if (typeof value !== "object") return value;
    const copy: Record<string, unknown> = Object.create(null);
    for (const [key, item] of Object.entries(value)) {
      copy[key] = visit(
        item,
        nodes.map((node) => child(node, key)).filter(Boolean),
        depth + 1,
        isCredential(key),
      );
    }
    return copy;
  }
  return visit(JSON.parse(text), graph?.roots ?? [], 0);
}

async function readPreview(message: Request | Response) {
  if (Number(message.headers.get("content-length")) > maxBytes) return;
  const reader = message.clone().body?.getReader();
  if (!reader) return;
  const bytes = new Uint8Array(maxBytes);
  let length = 0;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, 250);
  try {
    for (let i = 0; i < 4096; i++) {
      const chunk = await reader.read();
      if (timedOut) return;
      if (chunk.done) return bytes.subarray(0, length);
      if (length + chunk.value.byteLength > maxBytes) break;
      bytes.set(chunk.value, length);
      length += chunk.value.byteLength;
    }
    void reader.cancel().catch(() => {});
    return undefined;
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
}

function multipartPreview(form: FormData, graph?: BodyGraph) {
  const nodes = matchingNodes(graph, graph?.roots ?? [], "object");
  if (nodes.some((node) => node.sensitive)) return mask;
  const parts: [string, unknown][] = [];
  for (const [name, value] of form) {
    if (parts.length >= 4096) return omitted;
    const key = name.replace(/\[\]$/, "");
    let display: unknown = mask;
    if (
      !isCredential(key) &&
      !nodes.some((node) => child(node, name) || child(node, key))
    ) {
      if (typeof value !== "string") display = "<file>";
      else if (/^\s*[\[{]/.test(value)) display = redactJSON(value);
      else display = value;
    }
    parts.push([name, display]);
  }
  return parts;
}

export async function previewBody(
  message: Request | Response,
  operationID: string,
  direction: "request" | "response",
): Promise<unknown> {
  try {
    const type = mediaType(message);
    if (
      (direction === "request" && isStreamingRequest(operationID)) ||
      /(?:^|[+/])(?:jsonl|(?:x-)?ndjson|event-stream)$/.test(type)
    )
      return "<stream>";
    if (message.body === null) return "<empty>";
    const graph = bodyGraph(operationID, direction);
    if (graph === "omit" || (!isJSON(type) && type !== "multipart/form-data"))
      return omitted;
    const bytes = await readPreview(message);
    if (!bytes) return omitted;
    if (!bytes.length) return "<empty>";
    if (type === "multipart/form-data") {
      const form = await new Response(bytes, {
        headers: message.headers,
      }).formData();
      return multipartPreview(form, graph);
    }
    return redactJSON(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      graph,
    );
  } catch {
    return omitted;
  }
}

export function errorBody(
  response: Response,
  body: string,
  operationID?: string,
): string {
  if (!body) return '""';
  try {
    const graph = bodyGraph(operationID, "response");
    if (
      graph === "omit" ||
      !isJSON(mediaType(response)) ||
      body.length > maxBytes ||
      new TextEncoder().encode(body).byteLength > maxBytes
    )
      return omitted;
    return JSON.stringify(redactJSON(body, graph));
  } catch {
    return omitted;
  }
}
