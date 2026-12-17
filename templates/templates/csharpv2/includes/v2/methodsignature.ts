// @ts-ignore
function isMethodSignatureParamsObject(): boolean {
  const value = context.Global.Config.MethodSignature;
  if (value == null || value === "" || value === "params-object") {
    return true;
  }
  if (value === "positional") {
    return false;
  }
  throw new Error(
    `csharp: methodSignature "${value}" is not supported: use "positional" or "params-object"`,
  );
}

unregisterTemplateFunc("isMethodSignatureParamsObject");
registerTemplateFunc(
  "isMethodSignatureParamsObject",
  isMethodSignatureParamsObject,
);

type MethodSignaturePositional = {
  Field: FieldDef;
  Name: string;
  Type: string;
  NonNull: boolean;
  RequestProperty: string;
  Description: string;
};

type MethodSignatureMemberKind =
  | "body"
  | "param"
  | "security"
  | "serverUrl"
  | "retryConfig"
  | "timeout"
  | "acceptHeaderOverride";

type MethodSignatureMember = {
  Kind: MethodSignatureMemberKind;
  Field: FieldDef | null;
  Name: string;
  Type: string;
  RequestProperty: string;
  Description: string;
};

type MethodSignatureProjection = {
  Operation: Operation;
  OwningClassName: string;
  RequestType: string;
  Security: MethodSignaturePositional | null;
  Positionals: MethodSignaturePositional[];
  Body: MethodSignaturePositional | null;
  Members: MethodSignatureMember[];
  OptionsClassName: string;
  InternalMethodName: string;
};

const METHOD_SIGNATURE_RESERVED_PARAMS = [
  "body",
  "options",
  "cancellationToken",
  "security",
  "request",
];

const METHOD_SIGNATURE_RESERVED_MEMBERS = [
  "Body",
  "RetryConfig",
  "ServerUrl",
  "Security",
  "Timeout",
];

const METHOD_SIGNATURE_BODY_DOC =
  "Unset or null: the request is sent without a body; null is not sent as JSON null.";

function allocateMethodSignatureName(
  candidate: string,
  taken: Set<string>,
): string {
  let name = candidate;
  if (taken.has(name)) {
    name = `${candidate}Param`;
    for (let i = 2; taken.has(name); i++) {
      name = `${candidate}Param${i}`;
    }
  }
  taken.add(name);
  return name;
}

function requireMethodOptions(op: Operation): TypeDef {
  if (!op.MethodOptions) {
    throw new Error(
      `csharp: internal error: method options type missing for operation ${op.ID}`,
    );
  }
  return op.MethodOptions;
}

function checkMethodSignatureConsistency(op: Operation): boolean {
  if (!isMethodSignatureParamsObject()) {
    if (op.MethodOptions) {
      throw new Error(
        `csharp: internal error: method options type present for operation ${op.ID} with methodSignature: positional`,
      );
    }
    return false;
  }
  requireMethodOptions(op);
  if (!context.Global.Config.EnableCancellationToken) {
    throw new Error(
      "csharp: internal error: methodSignature params-object requires enableCancellationToken",
    );
  }
  return true;
}

function hasMethodSignatureDefault(field: FieldDef): boolean {
  return field.Default != null && field.Default.Value != null;
}

function isMethodSignatureGlobal(field: FieldDef): boolean {
  return (context.Global.AST.MainSDK.Globals?.Fields ?? []).some((parameter) =>
    isGlobalParameterField(parameter, field),
  );
}

function methodSignatureFieldDescription(field: FieldDef): string {
  return extractParamDescription(
    field.Comments,
    getFieldFallbackDescription(field, ""),
  );
}

function methodSignatureProjection(
  op: Operation,
  owningClassName: string,
): MethodSignatureProjection {
  const optionsType = requireMethodOptions(op);
  const optionsClassName = sanitizeClassName(optionsType.Name, false);
  const takenParams = new Set<string>(METHOD_SIGNATURE_RESERVED_PARAMS);
  const takenMembers = new Set<string>(METHOD_SIGNATURE_RESERVED_MEMBERS);
  const projection: MethodSignatureProjection = {
    Operation: op,
    OwningClassName: owningClassName,
    RequestType: "",
    Security: null,
    Positionals: [],
    Body: null,
    Members: [],
    OptionsClassName: optionsClassName,
    InternalMethodName: getInternalMethodName(op),
  };

  if (op.Security && !op.Security.Optional) {
    projection.Security = {
      Field: op.Security,
      Name: "security",
      Type: sanitizeType(op.Security.Type, false, ""),
      NonNull: true,
      RequestProperty: "",
      Description: methodSignatureFieldDescription(op.Security),
    };
  }

  const addBody = (
    field: FieldDef,
    requestProperty: string,
    owner: TypeDef | null,
  ) => {
    if (field.Optional) {
      projection.Members.push({
        Kind: "body",
        Field: field,
        Name: "Body",
        Type: owner
          ? templateFieldType(field, true, "", owner)
          : sanitizeType(field.Type, true, ""),
        RequestProperty: requestProperty,
        Description: methodSignatureFieldDescription(field),
      });
      return;
    }
    projection.Body = {
      Field: field,
      Name: "body",
      Type: owner
        ? templateFieldType(field, field.Nullable, "", owner)
        : sanitizeType(field.Type, field.Nullable, ""),
      NonNull: !field.Nullable && canTypeBeNull(field.Type),
      RequestProperty: requestProperty,
      Description: methodSignatureFieldDescription(field),
    };
  };

  const request = op.Request;
  if (request?.IsRequestBody) {
    addBody(request.Field!, "", null);
  } else if (request) {
    const requestType = request.Field!.Type;
    const requestClassName = sanitizeClassName(requestType.Name, false);
    projection.RequestType = sanitizeType(
      requestType,
      false,
      "",
      owningClassName,
    );
    for (const field of requestType.Fields) {
      const requestProperty = sanitizeFieldName(field.Name, requestClassName);
      const requestFieldType = templateFieldType(
        field,
        field.Nullable ||
          (!field.Const && (field.Optional || field.Name == "ContentType")),
        "",
        requestType,
      );
      if (requestFieldType.includes("OptionalNullable<")) {
        throw new Error(
          `csharp: internal error: unexpected OptionalNullable request field ${field.Name}`,
        );
      }
      if (op.Arguments.IsBodyField(field)) {
        addBody(field, requestProperty, requestType);
        continue;
      }
      if (field.Const) {
        continue;
      }
      if (
        isMethodSignatureGlobal(field) ||
        field.Optional ||
        hasMethodSignatureDefault(field)
      ) {
        projection.Members.push({
          Kind: "param",
          Field: field,
          Name: allocateMethodSignatureName(
            sanitizeFieldName(field.Name, optionsClassName),
            takenMembers,
          ),
          Type: templateFieldType(field, true, "", requestType),
          RequestProperty: requestProperty,
          Description: methodSignatureFieldDescription(field),
        });
        continue;
      }
      projection.Positionals.push({
        Field: field,
        Name: allocateMethodSignatureName(
          sanitizeMethodParamName(field.Name),
          takenParams,
        ),
        Type: templateFieldType(field, field.Nullable, "", requestType),
        NonNull: !field.Nullable && canTypeBeNull(field.Type),
        RequestProperty: requestProperty,
        Description: methodSignatureFieldDescription(field),
      });
    }
  }

  if (op.Security && op.Security.Optional) {
    projection.Members.push({
      Kind: "security",
      Field: op.Security,
      Name: "Security",
      Type: sanitizeType(op.Security.Type, true, ""),
      RequestProperty: "",
      Description: "The security requirements to use for the request.",
    });
  }
  if (op.Servers) {
    projection.Members.push({
      Kind: "serverUrl",
      Field: null,
      Name: "ServerUrl",
      Type: "string?",
      RequestProperty: "",
      Description:
        "The server URL to use for this operation. If not provided, the default server URL will be used.",
    });
  }
  if (op.Extensions.Retries) {
    projection.Members.push({
      Kind: "retryConfig",
      Field: null,
      Name: "RetryConfig",
      Type: "RetryConfig?",
      RequestProperty: "",
      Description: "The retry configuration to use for this operation.",
    });
  }
  projection.Members.push({
    Kind: "timeout",
    Field: null,
    Name: "Timeout",
    Type: "global::System.TimeSpan?",
    RequestProperty: "",
    Description: OPERATION_TIMEOUT_DESCRIPTION,
  });

  const accept = acceptHeaderOverride(op);
  if (accept) {
    projection.Members.push({
      Kind: "acceptHeaderOverride",
      Field: null,
      Name: allocateMethodSignatureName("AcceptHeaderOverride", takenMembers),
      Type: `${acceptHeaderEnumReference(accept)}?`,
      RequestProperty: "",
      Description: ACCEPT_HEADER_OVERRIDE_DESCRIPTION,
    });
  }

  return projection;
}

function methodSignatureMemberDescription(member: MethodSignatureMember) {
  return member.Kind === "body"
    ? `${member.Description} ${METHOD_SIGNATURE_BODY_DOC}`.trim()
    : member.Description;
}

function methodSignaturePositionals(
  projection: MethodSignatureProjection,
): MethodSignaturePositional[] {
  return [
    ...(projection.Security ? [projection.Security] : []),
    ...projection.Positionals,
    ...(projection.Body ? [projection.Body] : []),
  ];
}

function methodSignatureArguments(
  projection: MethodSignatureProjection,
): MethodArgument[] {
  const optionsType = sanitizeType(
    projection.Operation.MethodOptions!,
    false,
    "",
    projection.OwningClassName,
  );
  return [
    ...methodSignaturePositionals(projection).map((p) => ({
      Type: p.Type,
      Name: p.Name,
      Optional: false,
      Default: "",
      Description: p.Description,
    })),
    {
      Type: optionsType,
      Name: "options",
      Optional: true,
      Default: "",
      Description: `Optional parameters, see <c>${projection.OptionsClassName}</c>.`,
    },
    {
      Type: "global::System.Threading.CancellationToken",
      Name: "cancellationToken",
      Optional: false,
      Default: "default",
      Description:
        "An optional cancellation token to signal when the operation should be aborted.",
    },
  ];
}

function methodSignatureNonNullNames(
  projection: MethodSignatureProjection,
): string[] {
  return methodSignaturePositionals(projection)
    .filter((p) => p.NonNull)
    .map((p) => p.Name);
}

function templateMethodSignatureForwarderBody(
  projection: MethodSignatureProjection,
): string[] {
  const op = projection.Operation;
  const lines: string[] = methodSignatureNonNullNames(projection).map(
    templateArgumentNullCheck,
  );
  const internalArgs: string[] = [];

  if (op.Request?.IsRequestBody) {
    internalArgs.push(
      `request: ${projection.Body ? projection.Body.Name : "options?.Body"}`,
    );
  } else if (op.Request) {
    const initializers = [
      ...projection.Positionals,
      ...(projection.Body ? [projection.Body] : []),
    ].map((p) => `${p.RequestProperty} = ${p.Name},`);
    if (initializers.length === 0) {
      lines.push(`var request = new ${projection.RequestType}();`);
    } else {
      lines.push(
        `var request = new ${projection.RequestType}`,
        "{",
        indentLines(initializers, 1),
        "};",
      );
    }

    const guarded: string[] = [];
    const unguarded: string[] = [];
    for (const member of projection.Members) {
      const field = member.Field;
      if (!field || member.Kind === "security") {
        continue;
      }
      const target = `request.${member.RequestProperty}`;
      if (member.Kind === "body") {
        unguarded.push(`${target} = options?.Body;`);
      } else if (isDefaultedGlobalParameter(field)) {
        guarded.push(`${target} = options.${member.Name};`);
      } else if (hasMethodBodyDefault(field)) {
        unguarded.push(
          `${target} = options?.${
            member.Name
          }${templateMethodParamDefaultFallback(field)};`,
        );
      } else if (hasMethodSignatureDefault(field)) {
        guarded.push(`${target} = options.${member.Name} ?? ${target};`);
      } else {
        guarded.push(`${target} = options.${member.Name};`);
      }
    }
    if (guarded.length > 0) {
      lines.push("if (options != null)", "{", indentLines(guarded, 1), "}");
    }
    lines.push(...unguarded);
    internalArgs.push("request: request");
  }

  if (op.Security) {
    internalArgs.push(
      `security: ${projection.Security ? "security" : "options?.Security"}`,
    );
  }
  if (op.Servers) {
    internalArgs.push("serverUrl: options?.ServerUrl");
  }
  if (op.Extensions.Retries) {
    internalArgs.push("retryConfig: options?.RetryConfig");
  }
  if (op.Extensions.Pagination && hasPaginationURL(op)) {
    internalArgs.push("urlOverride: null");
  }
  const acceptMember = projection.Members.find(
    (m) => m.Kind === "acceptHeaderOverride",
  );
  if (acceptMember) {
    internalArgs.push(
      `${acceptHeaderOverrideParamName(op)}: options?.${acceptMember.Name}`,
    );
  }
  internalArgs.push("timeout: options?.Timeout");
  internalArgs.push("cancellationToken: cancellationToken");

  const call = `await ${projection.InternalMethodName}(\n${indentLines(
    internalArgs.map((a, i) => (i < internalArgs.length - 1 ? `${a},` : a)),
    1,
  )}\n)${configureAwait()};`;
  lines.push(op.Response.Type ? `return ${call}` : call);
  return lines;
}

function templateInternalMethodSignature(
  projection: MethodSignatureProjection,
  indent: number,
): string {
  const op = projection.Operation;
  let task = "Task";
  if (op.Response.Type) {
    task += `<${sanitizeTypeName(
      op.Response.Type,
      "",
      projection.OwningClassName,
    )}>`;
  }
  const params = getInternalMethodArguments(op)
    .filter((a) => a.Name !== "cancellationToken")
    .map((a) => `${a.Type}${a.Optional ? "?" : ""} ${a.Name}`);
  params.push("global::System.Threading.CancellationToken cancellationToken");
  return indentLines(
    [
      `private async ${task} ${projection.InternalMethodName}(`,
      ...params.map(
        (p, i) => `${templateIndent(1)}${p}${i < params.length - 1 ? "," : ""}`,
      ),
      ")",
    ],
    indent,
  );
}

function templateMethodDefinitionV2(
  op: Operation,
  owningClassName: string,
  indent: number,
  isDeclaration: boolean = false,
): string {
  if (!checkMethodSignatureConsistency(op)) {
    return templateMethodDefinition(op, owningClassName, indent, isDeclaration);
  }

  const projection = methodSignatureProjection(op, owningClassName);
  const signature = templateMethodSignature(
    op,
    owningClassName,
    indent,
    methodSignatureArguments(projection),
    methodSignatureNonNullNames(projection),
    isDeclaration ? "" : "async ",
  );
  if (isDeclaration) {
    return signature;
  }

  return `${signature}
${indentLines(
  ["{", indentLines(templateMethodSignatureForwarderBody(projection), 1), "}"],
  indent,
)}

${templateInternalMethodSignature(projection, indent)}`;
}

unregisterTemplateFunc("templateMethodDefinition");
registerTemplateFunc("templateMethodDefinition", templateMethodDefinitionV2);

function templateMethodArgumentsNullCheckV2(
  op: Operation,
  indent: number,
): string {
  if (isMethodSignatureParamsObject()) {
    return "";
  }
  return templateMethodArgumentsNullCheck(op, indent);
}

unregisterTemplateFunc("templateMethodArgumentsNullCheck");
registerTemplateFunc(
  "templateMethodArgumentsNullCheck",
  templateMethodArgumentsNullCheckV2,
);

// @ts-ignore
function paginationTargetMethod(op: Operation): string {
  if (!isMethodSignatureParamsObject() && !acceptHeaderOverride(op)) {
    return sanitizeMethodName(op, true);
  }
  return getInternalMethodName(op);
}

function collectMethodOptionsOperations(sdk: SDK, ops: Operation[]) {
  ops.push(...sdk.Operations.filter((op) => !!op.MethodOptions));
  for (const sub of sdk.SubSDKs) {
    collectMethodOptionsOperations(sub, ops);
  }
  return ops;
}

// @ts-ignore
function methodOptionsTypes(): TypeDef[] {
  return collectMethodOptionsOperations(context.Global.AST.MainSDK, []).map(
    (op) => op.MethodOptions!,
  );
}

function methodSignatureTypeMarkdown(
  field: FieldDef,
  source: GeneratedDocSource,
  nullable: boolean,
): string {
  const type = templateTypeMarkdown({ fieldDef: field, source });
  return nullable ? csharpNullableTypeMarkdown(type) : type;
}

// @ts-ignore
function methodSignatureParameterDocs(
  op: Operation,
  source: GeneratedDocSource,
): CSharpParameterDoc[] | null {
  if (!isMethodSignatureParamsObject()) {
    return null;
  }
  const projection = methodSignatureProjection(
    op,
    sanitizeSDKName(op.OwningSDK.Type.Name),
  );
  const docs: CSharpParameterDoc[] = methodSignaturePositionals(projection).map(
    (p) => ({
      Name: p.Name,
      Type: methodSignatureTypeMarkdown(p.Field, source, !!p.Field.Nullable),
      Optional: false,
      Description:
        p === projection.Security
          ? "The security requirements to use for the request."
          : templateDocumentationComments(p.Field.Comments),
      Example: formatExamples(p.Field.Type.Examples),
    }),
  );

  docs.push({
    Name: "options",
    Type: `\`${projection.OptionsClassName}\``,
    Optional: true,
    Description: "Optional parameters.",
    Example: "",
  });

  for (const member of projection.Members) {
    const field = member.Field;
    let description =
      member.Kind === "param" || member.Kind === "body"
        ? templateDocumentationComments(field!.Comments)
        : member.Description;
    if (member.Kind === "body") {
      description = `${description} ${METHOD_SIGNATURE_BODY_DOC}`.trim();
    } else if (field && hasMethodSignatureDefault(field)) {
      const value = field.Default!.Value;
      const quoted = `\`${value === "" ? '""' : value}\``;
      const sent = isDefaultedGlobalParameter(field)
        ? `the SDK value is sent, else the default ${quoted}`
        : `the default ${quoted} is sent`;
      description = `${description} Unset or null: ${sent}.`.trim();
    }
    docs.push({
      Name: `options.${member.Name}`,
      Type: field
        ? methodSignatureTypeMarkdown(field, source, true)
        : csharpNullableTypeMarkdown(
            `*${csharpTypeDisplayName(member.Type.replace(/\?$/, ""))}*`,
          ),
      Optional: true,
      Description: description,
      Example:
        member.Kind === "serverUrl"
          ? "http://localhost:8080"
          : field && member.Kind !== "security"
          ? formatExamples(field.Type.Examples)
          : "",
    });
  }

  docs.push({
    Name: "cancellationToken",
    Type: "*CancellationToken*",
    Optional: true,
    Description:
      "An optional cancellation token to signal when the operation should be aborted.",
    Example: "",
  });

  return docs;
}

// Options members are nullable even when the request field is required.
function methodOptionsMemberTarget(field: FieldDef): FieldDef {
  return field.Nullable || field.Optional
    ? field
    : ({ ...field, Optional: true } as FieldDef);
}

// @ts-ignore
function publicCallFields(local: UsageContext): PublicCallField[] | null {
  if (!isMethodSignatureParamsObject()) {
    return null;
  }
  const projection = methodSignatureProjection(
    local.Operation,
    sanitizeSDKName(local.Operation.OwningSDK.Type.Name),
  );
  return [
    ...methodSignaturePositionals(projection).map((p) => ({
      Field: p.Field,
      Target: p.Field,
    })),
    ...projection.Members.filter(
      (m) => m.Kind === "param" || m.Kind === "body",
    ).map((m) => ({
      Field: m.Field!,
      Target: methodOptionsMemberTarget(m.Field!),
    })),
  ];
}

function templateUsageMethodParametersV2(
  local: UsageContext,
  indent: number,
  extraParam: string = "",
): string {
  if (!isMethodSignatureParamsObject()) {
    return templateUsageMethodParameters(local, indent, extraParam);
  }

  const op = local.Operation;
  const ctx: TemplateValueContext = {
    usageContext: local,
    operation: op,
    isTest: local.Test && true,
    test: local.Test,
    isUsage: true,
  };
  const projection = methodSignatureProjection(
    op,
    sanitizeSDKName(op.OwningSDK.Type.Name),
  );

  let securityUsage = "";
  if (op.Security) {
    let securityExample = undefined;
    for (const scope of local.Scopes) {
      if (scope.Feature == "security") {
        if (scope.Value) {
          if ("example" in scope.Value) {
            securityExample = scope.Value.example;
          } else {
            securityExample = getExampleValue(scope.Value, ctx);
          }
        }
        break;
      }
    }
    securityUsage = templateSecurityUsage(
      op.Security.Type,
      indent,
      true,
      false,
      undefined,
      securityExample,
      ctx,
    ).trimStart();
  }

  const methodParams: string[] = [];
  for (const p of methodSignaturePositionals(projection)) {
    if (p === projection.Security) {
      methodParams.push(`security: ${securityUsage}`);
      continue;
    }
    const value = templateValue(
      p.Field,
      getOperationMethodFieldExample(local, p.Field),
      false,
      ctx,
    );
    if (value != "") {
      methodParams.push(`${p.Name}: ${value}`);
    } else if (p.Field.Nullable) {
      methodParams.push(`${p.Name}: null`);
    }
  }

  const members: string[] = [];
  for (const member of projection.Members) {
    switch (member.Kind) {
      case "param":
      case "body": {
        const value = templateValue(
          methodOptionsMemberTarget(member.Field!),
          getOperationMethodFieldExample(local, member.Field!),
          false,
          ctx,
        );
        if (value != "") {
          members.push(`${member.Name} = ${value},`);
        }
        break;
      }
      case "security":
        if (securityUsage) {
          members.push(`Security = ${securityUsage},`);
        }
        break;
      case "serverUrl":
        for (const scope of local.Scopes ?? []) {
          if (!scope.IsGlobal && scope.Feature.toString() == "server_url") {
            members.push(`ServerUrl = ${getUsageServerUrl(local, scope)},`);
          }
        }
        break;
      case "retryConfig":
        if (extraParam) {
          members.push(
            `RetryConfig = ${extraParam.replace(/^retryConfig:\s*/, "")},`,
          );
        }
        break;
      case "acceptHeaderOverride":
        for (const scope of local.Scopes ?? []) {
          if (!scope.IsGlobal && scope.Feature.toString() == "content_type") {
            const choice = templateAcceptHeaderOverrideUsage(
              op,
              scope.OpFilter,
            );
            if (choice) {
              members.push(`${member.Name} = ${choice},`);
            }
          }
        }
        break;
    }
  }
  if (members.length > 0) {
    methodParams.push(`options: new() {\n${indentLines(members, 1)}\n}`);
  }

  if (methodParams.length > 1) {
    return joinParams(methodParams) + "\n";
  }
  return joinParams(methodParams);
}

unregisterTemplateFunc("templateUsageMethodParameters");
registerTemplateFunc(
  "templateUsageMethodParameters",
  templateUsageMethodParametersV2,
);

function templateMethodOptionsImports(op: Operation): string {
  let imports = new Set<string>();
  imports = addImport(imports, "System", false);
  const projection = methodSignatureProjection(
    op,
    sanitizeSDKName(op.OwningSDK.Type.Name),
  );
  for (const member of projection.Members) {
    switch (member.Kind) {
      case "param":
      case "body":
        imports = getTypeImports(imports, member.Field!.Type, "", false);
        break;
      case "security":
        imports = addImportForType(imports, member.Field!.Type);
        break;
      case "retryConfig":
        imports = addImport(imports, "Utils.Retries", true);
        break;
    }
  }
  imports.delete(getModelNamespace(op.MethodOptions!.OutputLocation, true));
  return templateGlobalImports(imports, 1);
}

function templateMethodOptionsMembers(op: Operation): string {
  const projection = methodSignatureProjection(
    op,
    sanitizeSDKName(op.OwningSDK.Type.Name),
  );
  return projection.Members.map((member) => {
    const description = methodSignatureMemberDescription(member);
    const lines = description
      ? [templateCommentElement("summary", null, description, 2)]
      : [];
    const deprecation = member.Field
      ? templateDeprecationAnnotation(
          member.Field.Comments ?? null,
          2,
          "field",
          false,
        )
      : "";
    if (deprecation) {
      lines.push(deprecation);
    }
    lines.push(
      `${templateIndent(2)}public ${member.Type} ${member.Name} { get; set; }`,
    );
    return lines.join("\n");
  }).join("\n\n");
}

function methodOptionsReferencesDeprecated(op: Operation): boolean {
  const projection = methodSignatureProjection(
    op,
    sanitizeSDKName(op.OwningSDK.Type.Name),
  );
  return projection.Members.some(
    (m) =>
      !!m.Field &&
      (!!m.Field.Comments?.Deprecated ||
        typeReferencesDeprecated(m.Field.Type)),
  );
}

registerTemplateFunc(
  "templateMethodOptionsImports",
  templateMethodOptionsImports,
);
registerTemplateFunc(
  "templateMethodOptionsMembers",
  templateMethodOptionsMembers,
);
registerTemplateFunc(
  "methodOptionsReferencesDeprecated",
  methodOptionsReferencesDeprecated,
);

function getMethodOptionsJobs(): Job[] {
  if (!isMethodSignatureParamsObject()) {
    return [];
  }
  return collectMethodOptionsOperations(context.Global.AST.MainSDK, []).map(
    (op) => {
      const type = op.MethodOptions!;
      const location = getModelsLocation(type.OutputLocation);
      return createTemplateFileJob(
        "options.cs.stmpl",
        [
          getModelsTopLevelFolder(),
          location,
          `${sanitizeFileName(type.Name)}.cs`,
        ]
          .filter((s) => s !== "")
          .join("/"),
        {
          Operation: op,
          Name: sanitizeClassName(type.Name, false),
          Namespace: getModelNamespace(type.OutputLocation, true),
        },
      );
    },
  );
}

function methodSignatureBodyVariantTargets(op: Operation): {
  bodyIndex: number;
  conversions: UnionConversion[];
} {
  if (!isMethodSignatureParamsObject()) {
    return bodyVariantOverloadTargets(op);
  }
  const projection = methodSignatureProjection(
    op,
    sanitizeSDKName(op.OwningSDK.Type.Name),
  );
  const conversions = bodyVariantOverloadConversions(projection.Body?.Field);
  if (conversions.length === 0) {
    return { bodyIndex: -1, conversions: [] };
  }
  return {
    bodyIndex: methodSignaturePositionals(projection).indexOf(projection.Body!),
    conversions,
  };
}

function templateMethodOverloadsV2(
  op: Operation,
  owningClassName: string,
  indent: number,
  isDeclaration: boolean = false,
  methodComments: CommentDef | null | undefined = getMethodComments(op),
): string {
  if (!isMethodSignatureParamsObject()) {
    return templateMethodOverloads(
      op,
      owningClassName,
      indent,
      isDeclaration,
      methodComments,
    );
  }
  const { bodyIndex, conversions } = methodSignatureBodyVariantTargets(op);
  if (conversions.length === 0) {
    return "";
  }
  const projection = methodSignatureProjection(op, owningClassName);
  return templateBodyVariantOverloads(
    op,
    owningClassName,
    indent,
    isDeclaration,
    methodComments,
    methodSignatureArguments(projection),
    bodyIndex,
    conversions,
    methodSignatureNonNullNames(projection),
  );
}

unregisterTemplateFunc("templateMethodOverloads");
registerTemplateFunc("templateMethodOverloads", templateMethodOverloadsV2);
