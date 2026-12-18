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
