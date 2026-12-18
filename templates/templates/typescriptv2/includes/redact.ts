function diagnosticOperations() {
  return allOperations(context.Global.AST.MainSDK, {
    includeWebhooks: true,
    dedupe: false,
  });
}

function templateCredentialHeaders(): string {
  const headers = new Set([
    "authorization",
    "proxy-authorization",
    "x-api-key",
    "cookie",
    "set-cookie",
  ]);

  function collect(security?: TypeDef) {
    for (const field of security?.Fields ?? []) {
      const ann = field.Annotations?.Get("security");
      if (!ann || !isSecurityAnnotation(ann)) continue;
      if (ann.Option) {
        collect(field.Type);
      } else if (ann.Scheme && ann.FieldName) {
        const type = [ann.SecType, ann.SubType].filter(Boolean).join(":");
        if (
          [
            "apiKey:header",
            "http:bearer",
            "oauth2",
            "oauth2:password",
            "openIdConnect",
          ].includes(type)
        ) {
          headers.add(ann.FieldName.toLowerCase());
        }
      }
    }
  }

  collect(context.Global.AST.MainSDK.Security?.Type);
  for (const op of diagnosticOperations()) collect(op.Security?.Type);
  return JSON.stringify([...headers].sort());
}
registerTemplateFunc("templateCredentialHeaders", templateCredentialHeaders);

function renderTypeScriptGraph(graph: SensitiveBodyGraph | null): string {
  if (!graph) return "undefined";
  const nodes = graph.Nodes.map((node) => {
    const fields: string[] = [];
    if (node.Sensitive) fields.push("sensitive: true");
    if (node.Item) fields.push(`item: ${node.Item}`);
    if (node.Values) fields.push(`values: ${node.Values}`);
    if (node.Fields?.length) {
      const entries = node.Fields.map(
        (f) => `[${JSON.stringify(f.Name)}]: ${f.Node}`,
      );
      fields.push(`fields: { ${entries.join(",")} }`);
    }
    if (node.Variants?.length) {
      fields.push(`variants: [${node.Variants.join(",")}]`);
      const plain = [
        node.PlainObject && "object",
        node.PlainArray && "array",
        node.PlainString && "string",
        node.PlainNumber && "number",
        node.PlainBoolean && "boolean",
      ].filter(Boolean);
      if (plain.length) fields.push(`plain: ${JSON.stringify(plain)}`);
    }
    return `{ ${fields.join(",")} }`;
  });
  return `{ roots: [${graph.Roots.join(",")}], nodes: [${nodes.join(",")}] }`;
}

function templateTypeScriptRedactGraphs() {
  const operations = diagnosticOperations();
  const rules = new Map<string, { request: string; response: string }>();
  const ambiguous = new Set<string>();
  for (const op of collectSensitiveBodyGraphs(operations)) {
    const request = renderTypeScriptGraph(op.request);
    const response = renderTypeScriptGraph(op.response);
    const previous = rules.get(op.operationID);
    if (
      previous &&
      (previous.request !== request || previous.response !== response)
    ) {
      ambiguous.add(op.operationID);
    }
    rules.set(op.operationID, { request, response });
  }

  const known = new Set<string>();
  const streams = new Set<string>();
  for (const op of operations) {
    known.add(op.ID);
    const body = op.Arguments.BodyField ?? op.Request?.RequestBody;
    if (
      body &&
      ["request-stream", "jsonl", "event-stream"].includes(
        body.Type.Type.toString(),
      )
    ) {
      streams.add("request:" + op.ID);
    }
    if (
      op.Response?.Responses.some((r) =>
        r.Content.some(
          (c) =>
            c.SerializationMethod === "jsonl" ||
            c.SerializationMethod === "eventstream" ||
            c.Content?.Type.Type.toString() === "response-stream",
        ),
      )
    ) {
      streams.add("response:" + op.ID);
    }
  }

  const graphs: string[] = [];
  for (const [id, rule] of rules) {
    known.delete(id);
    if (!ambiguous.has(id)) {
      graphs.push(
        `[${JSON.stringify(id)}, { request: ${rule.request}, response: ${
          rule.response
        } }]`,
      );
    }
  }
  return {
    HasGraphs: rules.size > 0,
    Graphs: graphs.join(",\n"),
    Unmarked: JSON.stringify([...known].sort()),
    Streams: JSON.stringify([...streams].sort()),
  };
}
registerTemplateFunc(
  "templateTypeScriptRedactGraphs",
  templateTypeScriptRedactGraphs,
);
