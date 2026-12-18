// @ts-ignore
function templateConstName(name: string, prefix: string) {
  return caser().ToPascal(sanitizeName(`${prefix}${name}`));
}

registerTemplateFunc("templateConstName", templateConstName);

// @ts-ignore
function templatePartialModifier(): string {
  return context.Global.Config.PartialTypes === true ? "partial " : "";
}

registerTemplateFunc("templatePartialModifier", templatePartialModifier);

// @ts-ignore
function preserveUnknownFields(): boolean {
  return false;
}

registerTemplateFunc("preserveUnknownFields", preserveUnknownFields);

// @ts-ignore
function isMethodSignatureParamsObject(): boolean {
  return false;
}

registerTemplateFunc(
  "isMethodSignatureParamsObject",
  isMethodSignatureParamsObject,
);

// @ts-ignore
function paginationTargetMethod(op: Operation): string {
  return acceptHeaderOverride(op)
    ? getInternalMethodName(op)
    : sanitizeMethodName(op, true);
}

// @ts-ignore
function methodOptionsTypes(): TypeDef[] {
  return [];
}

// @ts-ignore
function templateUnknownFieldsMember(
  _typeDef: TypeDef,
  _indent: number,
): string {
  return "";
}

registerTemplateFunc(
  "templateUnknownFieldsMember",
  templateUnknownFieldsMember,
);

// @ts-ignore
function sanitizeScopeName(name: string) {
  return caser().ToPascal(name);
}

registerTemplateFunc("sanitizeScopeName", sanitizeScopeName);

// @ts-ignore
function templateEnums(typeDef: TypeDef): string {
  const lines = [];
  const enumNames = getEnumNames(typeDef);
  const descriptions = typeDef.Enum.Descriptions || {};

  typeDef.Enum.Values.forEach((value, index) => {
    const description = descriptions[`${value}`];
    if (typeof description === "string" && description) {
      lines.push(
        ...templateCommentElement("summary", null, description, 0).split("\n"),
      );
    }

    if (typeDef.Enum.Type.Type.toString() == "string" && !isCsharpV2()) {
      lines.push(templateJsonPropertyAttribute(`${value}`));
    }

    const assignment =
      typeDef.Enum.Type.Type.toString() != "string" ? ` = ${value}` : "";
    lines.push(`${enumNames[index]}${assignment},`);
  });

  return "\n" + indentLines(lines, 2);
}

registerTemplateFunc("templateEnums", templateEnums);

function templateOpenEnumKnownValues(typeDef: TypeDef): string {
  const enumNames = getEnumNames(typeDef);
  const enumType = sanitizeType(typeDef.Enum.Type, false, "");
  const className = sanitizeClassName(typeDef.Name, false);
  const isStringEnum = typeDef.Enum.Type.Type.toString() === "string";

  function formatValue(value: string): string {
    return isStringEnum ? `"${value}"` : value;
  }

  const staticFields = typeDef.Enum.Values.map(
    (v, i) =>
      `public static readonly ${className} ${
        enumNames[i]
      } = new ${className}(${formatValue(v)});`,
  ).join("\n");

  const knownValues = typeDef.Enum.Values.map(
    (v, i) => `${templateIndent(2)}[${formatValue(v)}] = ${enumNames[i]}`,
  ).join(",\n");

  const knownValuesDict = `
private static readonly Dictionary <${enumType}, ${className}> _knownValues =
    new Dictionary <${enumType}, ${className}> ()
    {
${knownValues}
    };`;

  return `\n${staticFields}\n${knownValuesDict}`;
}

registerTemplateFunc(
  "templateOpenEnumKnownValues",
  templateOpenEnumKnownValues,
);

function getMethodParameters(op: Operation): FieldDef[] {
  const fields: FieldDef[] = [];

  const isFlattened = op.Arguments.Flattening != "none";
  const isLegacyOrdering = context.Global.Config.FlatteningOrder == "";

  if (isFlattened && isLegacyOrdering) {
    fields.push(...sortMethodParams(op.Request.Field.Type.Fields));

    if (op.Security) {
      op.Security.Optional
        ? fields.push(op.Security)
        : fields.unshift(op.Security);
    }
  } else {
    fields.push(...op.Arguments.Sorted);
  }

  // Optional parameters must appear after all required parameters
  fields.sort((a, b) => {
    const canAddDefaultValueForA =
      canFieldHaveDefaultValue(a) || a.Optional || a.Nullable;
    const canAddDefaultValueForB =
      canFieldHaveDefaultValue(b) || b.Optional || b.Nullable;
    // if there is a default for A and not for B then A should be after B
    if (canAddDefaultValueForA && !canAddDefaultValueForB) {
      return 1;
    }
    // if there is a default for B and not for A then B should be after A
    if (!canAddDefaultValueForA && canAddDefaultValueForB) {
      return -1;
    }
    // Keep the original order
    return 0;
  });

  return fields;
}

type MethodArgument = {
  Type: string;
  Name: string;
  Optional: boolean;
  Default: string;
  Description: string;
};

function templateMethodArgument(
  arg: MethodArgument,
  definition: boolean,
): string {
  if (!definition) {
    return arg.Name;
  }

  const dfltAssignment =
    arg.Default !== "" ? ` = ${arg.Default}` : arg.Optional ? " = null" : "";

  return `${arg.Type}${arg.Optional ? "?" : ""} ${arg.Name}${dfltAssignment}`;
}

const OPERATION_TIMEOUT_DESCRIPTION =
  "The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline.";

const SDK_TIMEOUT_DESCRIPTION =
  "The deadline of each attempt of operations called without a timeout. Null uses the API's default for each operation; Timeout.InfiniteTimeSpan disables it.";

// @ts-ignore
function templateOperationTimeout(op: Operation): string {
  const fallback = op.Extensions.Timeout;
  if (fallback == null) {
    return "timeout ?? SDKConfiguration.Timeout";
  }
  if (fallback > 2147483647) {
    throw new Error(
      `csharp: x-speakeasy-timeout of operation ${op.ID} is ${fallback} ms; the maximum is 2147483647 ms`,
    );
  }
  return `timeout ?? SDKConfiguration.Timeout ?? global::System.TimeSpan.FromMilliseconds(${fallback})`;
}

registerTemplateFunc("templateOperationTimeout", templateOperationTimeout);

// @ts-ignore
function getMethodArguments(operation: Operation): MethodArgument[] {
  const args: MethodArgument[] = [];

  getMethodParameters(operation).forEach((field) => {
    const bodyDefault =
      hasMethodBodyDefault(field) || isDefaultedGlobalParameter(field);
    args.push({
      Type: sanitizeType(field.Type, false, ""),
      Name: sanitizeMethodParamName(field.Name, operation),
      Optional:
        field.Optional ||
        field.Nullable ||
        bodyDefault ||
        hasNullablePathParamDefault(field),
      Default:
        canFieldHaveDefaultValue(field) && !bodyDefault
          ? templateConstOrDefaultValue(field)
          : "",
      Description: extractParamDescription(
        field.Comments,
        getFieldFallbackDescription(field, ""),
      ),
    });
  });

  if (operation.Servers) {
    args.push({
      Type: "string",
      Name: "serverUrl",
      Optional: true,
      Default: "",
      Description:
        "The server URL to use for this operation. If not provided, the default server URL will be used.",
    });
  }

  if (operation.Extensions.Retries) {
    args.push({
      Type: "RetryConfig",
      Name: "retryConfig",
      Optional: true,
      Default: "",
      Description: "The retry configuration to use for this operation.",
    });
  }

  if (operation.Extensions.Pagination && hasPaginationURL(operation)) {
    args.push({
      Type: "string",
      Name: "urlOverride",
      Optional: true,
      Default: "",
      Description: "The URL to use for the next page of results.",
    });
  }

  if (isCsharpV2()) {
    args.push({
      Type: "global::System.TimeSpan",
      Name: "timeout",
      Optional: true,
      Default: "",
      Description: OPERATION_TIMEOUT_DESCRIPTION,
    });
  }

  if (context.Global.Config.EnableCancellationToken) {
    args.push({
      Type: systemType("Threading.CancellationToken"),
      Name: "cancellationToken",
      Optional: !isCsharpV2(),
      Default: isCsharpV2() ? "default" : "null",
      Description:
        "An optional cancellation token to signal when the operation should be aborted.",
    });
  }

  return args;
}

function nonNullMethodParamNames(op: Operation): string[] {
  return getMethodParameters(op)
    .filter(
      (f) =>
        !f.Optional &&
        !f.Nullable &&
        canTypeBeNull(f.Type) &&
        !hasNullablePathParamDefault(f),
    )
    .map((f) => sanitizeMethodParamName(f.Name, op));
}

const textFreePathValueKinds = new Set([
  "integer",
  "int32",
  "bigint",
  "number",
  "float32",
  "decimal",
  "boolean",
  "date",
  "date-time",
]);

function pathValueCanFormDotSegment(
  t: TypeDef | undefined,
  visited: Set<TypeDef> = new Set(),
): boolean {
  if (!t) return true;
  if (visited.has(t)) return false;
  visited.add(t);
  const kind = t.Type?.toString() ?? "";
  if (textFreePathValueKinds.has(kind)) return false;
  switch (kind) {
    case "enum":
      return t.Enum?.Type?.Type?.toString() === "string";
    case "array":
    case "set":
      return pathValueCanFormDotSegment(t.ItemType, visited);
    case "class":
      return (t.Fields ?? []).some((f) =>
        pathValueCanFormDotSegment(f.Type, visited),
      );
    case "union":
      return (t.AssociatedTypes ?? []).some((a) =>
        pathValueCanFormDotSegment(a, visited),
      );
    default:
      return true;
  }
}

function templateMethodExceptionComments(
  op: Operation,
  nonNullFieldNames: string[] = nonNullMethodParamNames(op),
): string[] {
  const exceptions: Record<string, { codes: string[]; description: string }> =
    {};
  let isDefaultExceptionOverridden = false;
  const defaultExceptionCodes: string[] = [];

  switch (nonNullFieldNames.length) {
    case 0:
      break;
    case 1:
      exceptions["ArgumentNullException"] = {
        codes: [],
        description: `The required parameter <paramref name="${nonNullFieldNames[0]}"/> is null.`,
      };
      break;
    default:
      const paramrefs = nonNullFieldNames
        .map((name) => `<paramref name="${name}"/>`)
        .join(", ")
        .replace(/, ([^,]*)$/, " or $1");

      exceptions["ArgumentNullException"] = {
        codes: [],
        description: `One of ${paramrefs} is null.`,
      };
      break;
  }

  if (
    isCsharpV2() &&
    (op.Request?.Params?.PathParams ?? []).some((p) =>
      pathValueCanFormDotSegment(p.Field?.Type),
    )
  ) {
    exceptions["ArgumentException"] = {
      codes: [],
      description:
        "A path parameter value forms a <c>.</c> or <c>..</c> path segment.",
    };
  }

  // Cancellation token (if enabled)
  if (context.Global.Config.EnableCancellationToken) {
    exceptions[systemType("OperationCanceledException")] = {
      codes: [],
      description: isCsharpV2()
        ? 'The operation was aborted via the provided cancellation token, or an attempt exceeded its timeout: a <see cref="global::System.Threading.Tasks.TaskCanceledException"/> whose <see cref="global::System.Exception.InnerException"/> is a <see cref="global::System.TimeoutException"/>.'
        : "The operation was aborted via the provided cancellation token.",
    };
  }

  // HttpClient.SendAsync()
  exceptions["HttpRequestException"] = {
    codes: [],
    description: "The HTTP request failed due to network issues.",
  };

  // Deserialization failures
  const hasResponseBody = op.Response.Responses.some(
    (subResp) => subResp.Content.length > 0,
  );
  const defaultErrorOnDeserializationFailure =
    hasResponseBody && isCsharpV2() && schemaValidationLenient();
  if (hasResponseBody && !defaultErrorOnDeserializationFailure) {
    exceptions["ResponseValidationException"] = {
      codes: [],
      description: "The response body could not be deserialized.",
    };
  }

  // Collect exceptions from error responses
  op.Response.Responses.filter((r) => r.Error).forEach((subResp) => {
    if (subResp.Content.length === 0) {
      defaultExceptionCodes.push(...subResp.Code);
    } else {
      if ("default" in subResp.Code) {
        isDefaultExceptionOverridden = true;
      }
      subResp.Content.forEach((content) => {
        if (content.Content) {
          let errorType = "";
          if (content.Content.Type.Type.toString() == "union") {
            errorType = sanitizeClassName(
              sanitizeUnionTypeName(content.Content.Type),
            );
          } else {
            errorType = sanitizeType(
              content.Content.Type,
              false,
              content.Content.Type.OutputLocation,
              sanitizeClassName(op.OwningSDK.Type.Name),
            );
          }

          if (!exceptions[errorType]) {
            exceptions[errorType] = { codes: [], description: "" };
          }
          const entry = exceptions[errorType];
          entry.codes.push(...subResp.Code);

          const errorDesc = content.Content.Comments?.Description || "";
          if (errorDesc != "" && !entry.description) {
            entry.description = sanitizeComments(errorDesc) + " ";
          }
        }
      });
    }
  });

  // Default Exception
  if (!isDefaultExceptionOverridden) {
    exceptions[getDefaultErrorClassName()] = {
      codes: defaultExceptionCodes,
      description: "Default API Exception. ",
    };
  }
  if (defaultErrorOnDeserializationFailure) {
    const defaultError = getDefaultErrorClassName();
    if (!exceptions[defaultError]) {
      exceptions[defaultError] = {
        codes: [],
        description: "Default API Exception. ",
      };
    }
    exceptions[defaultError].description +=
      "Thrown when the response body could not be deserialized. ";
  }

  // Format <exception> tags
  const comments: string[] = [];
  for (const e in exceptions) {
    let { codes, description } = exceptions[e];

    function codeText(codes: string[]): string {
      return codes.length === 1
        ? codes[0]
        : `${codes.slice(0, -1).join(", ")} or ${codes[codes.length - 1]}`;
    }

    if (codes.includes("default")) {
      description += `Thrown when the response status code is none of ${codeText(
        getNonErrorStatusCodes(op.Response),
      )}.`;
    } else if (codes.length > 0) {
      description += `Thrown when the API returns a ${codeText(
        sanitizeStatusCodes(codes),
      )} response.`;
    }
    comments.push(templateExceptionComment(e, description, 0));
  }

  return comments;
}

const internalMethodNames = new Map<string, Map<string, string>>();

// @ts-ignore
function getInternalMethodName(op: Operation): string {
  const sdk = op.OwningSDK;
  const className = sanitizeSDKName(sdk.Type.Name);
  let names = internalMethodNames.get(className);
  if (!names) {
    names = new Map<string, string>();
    const taken = new Set<string>([
      className,
      "SDKConfiguration",
      "SDKBuilder",
      "Builder",
      "InitHooks",
    ]);
    for (const o of sdk.Operations) {
      taken.add(sanitizeMethodName(o, true));
      if (o.Servers) {
        taken.add(`${sanitizeClassName(o.ID)}Servers`);
        taken.add(templateConstName("ServerMap", o.ID));
        taken.add(templateConstName("ServerList", o.ID));
      }
    }
    for (const sub of sdk.SubSDKs) {
      if (sub.Type.Name !== "") {
        taken.add(sanitizeFieldName(sub.FieldName));
      }
    }
    for (const o of sdk.Operations) {
      const candidate = `${sanitizeMethodName(o, false)}InternalAsync`;
      let name = candidate;
      for (let i = 2; taken.has(name); i++) {
        name = `${candidate}${i}`;
      }
      taken.add(name);
      names.set(o.ID, name);
    }
    internalMethodNames.set(className, names);
  }
  return names.get(op.ID)!;
}

function templateInternalMethodForwarder(
  op: Operation,
  args: MethodArgument[],
  indent: number,
): string {
  const named = args.map(
    (a, i) => `${a.Name}: ${a.Name}${i < args.length - 1 ? "," : ""}`,
  );
  const call =
    named.length === 0
      ? `await ${getInternalMethodName(op)}()${configureAwait()};`
      : `await ${getInternalMethodName(op)}(\n${indentLines(
          named,
          1,
        )}\n)${configureAwait()};`;
  return indentLines(
    ["{", indentLines([op.Response.Type ? `return ${call}` : call], 1), "}"],
    indent,
  );
}

function templatePositionalInternalMethodSignature(
  op: Operation,
  owningClassName: string,
  indent: number,
): string {
  let task = "Task";
  if (op.Response.Type) {
    task += `<${sanitizeTypeName(op.Response.Type, "", owningClassName)}>`;
  }
  const params = getInternalMethodArguments(op).map((a) =>
    templateMethodArgument(a, true),
  );
  return indentLines(
    [
      ...(op.Comments?.Deprecated
        ? [templateDeprecationAnnotation(op.Comments, 0, "method", false)]
        : []),
      `private async ${task} ${getInternalMethodName(op)}(`,
      ...params.map(
        (p, i) => `${templateIndent(1)}${p}${i < params.length - 1 ? "," : ""}`,
      ),
      ")",
    ],
    indent,
  );
}

function templateMethodDefinition(
  op: Operation,
  owningClassName: string,
  indent: number,
  isDeclaration: boolean = false,
): string {
  const args = getMethodArguments(op);
  const signature = templateMethodSignature(
    op,
    owningClassName,
    indent,
    args,
    nonNullMethodParamNames(op),
    isDeclaration ? "" : "async ",
  );
  if (isDeclaration || !acceptHeaderOverride(op)) {
    return signature;
  }

  return `${signature}
${templateInternalMethodForwarder(op, args, indent)}

${templatePositionalInternalMethodSignature(op, owningClassName, indent)}`;
}

function templateMethodSignature(
  op: Operation,
  owningClassName: string,
  indent: number,
  args: MethodArgument[],
  nonNullParamNames: string[],
  modifiers: string,
): string {
  const methodName = sanitizeMethodName(op, true);

  let resultTypeName = "";
  let task = "Task";
  if (op.Response.Type) {
    resultTypeName = sanitizeTypeName(op.Response.Type, "", owningClassName);
    task += `<${resultTypeName}>`;
  }

  const definition = `public ${modifiers} ${task} ${methodName}(`;

  const params: string[] = args.map((a) => templateMethodArgument(a, true));
  const returns = templateReturnsComment(resultTypeName, op.Response.Type, 0);
  const exceptions = templateMethodExceptionComments(op, nonNullParamNames);
  const comments = indentLines(
    [
      "",
      ...args.map((a) => templateParamComment(a, 0)),
      ...returns.split("\n"),
      ...exceptions,
      ...(op.Comments?.Deprecated
        ? [templateDeprecationAnnotation(op.Comments, 0, "method", false)]
        : []),
    ],
    indent,
  );

  const flatLength =
    templateIndent(indent).length +
    definition.length +
    params.join(", ").length;
  if (flatLength > 120) {
    const multiLineParams = params.map(
      (a, i) => `${templateIndent(1)}${a}${i < params.length - 1 ? "," : ""}`,
    );

    return `${comments}
${indentLines([definition, ...multiLineParams, ")"], indent)}`;
  }

  return `${comments}
${templateIndent(indent)}${definition}${params.join(", ")})`;
}

registerTemplateFunc("templateMethodDefinition", templateMethodDefinition);

function uniqueParamName(candidate: string, taken: string[]): string {
  let name = candidate;
  for (let i = 2; taken.includes(name); i++) {
    name = `${candidate}${i}`;
  }
  return name;
}

// Optional bodies are skipped: the variant parameter would be required and sit among optional ones (CS1737).
// @ts-ignore
function bodyVariantOverloadTargets(op: Operation): {
  bodyIndex: number;
  conversions: UnionConversion[];
} {
  const params = getMethodParameters(op);
  const bodyIndex = params.findIndex((f) => op.Arguments.IsBodyField(f));
  const conversions = bodyVariantOverloadConversions(params[bodyIndex]);
  if (conversions.length === 0) {
    return { bodyIndex: -1, conversions: [] };
  }
  return { bodyIndex, conversions };
}

// @ts-ignore
function bodyVariantOverloadConversions(
  body: FieldDef | undefined,
): UnionConversion[] {
  if (
    context.Global.Config.BodyVariantOverloads !== true ||
    !body ||
    body.Optional ||
    body.Nullable ||
    body.Type.Type.toString() !== "union" ||
    isUnionOfErrors(body.Type)
  ) {
    return [];
  }
  return directUnionConversions(body.Type).conversions;
}

// @ts-ignore
function templateMethodOverloads(
  op: Operation,
  owningClassName: string,
  indent: number,
  isDeclaration: boolean = false,
  methodComments: CommentDef | null | undefined = getMethodComments(op),
): string {
  const { bodyIndex, conversions } = bodyVariantOverloadTargets(op);
  const bodyVariantOverloads =
    conversions.length === 0
      ? ""
      : templateBodyVariantOverloads(
          op,
          owningClassName,
          indent,
          isDeclaration,
          methodComments,
          getMethodArguments(op),
          bodyIndex,
          conversions,
          nonNullMethodParamNames(op),
        );

  return (
    bodyVariantOverloads +
    templateAcceptHeaderOverload(
      op,
      owningClassName,
      indent,
      isDeclaration,
      methodComments,
    )
  );
}

function templateAcceptHeaderOverload(
  op: Operation,
  owningClassName: string,
  indent: number,
  isDeclaration: boolean,
  methodComments: CommentDef | null | undefined,
): string {
  if (!acceptHeaderOverride(op)) {
    return "";
  }
  const args = insertAcceptHeaderOverrideArgument(
    op,
    getMethodArguments(op),
    false,
  );
  const comments = templateComments(methodComments, indent, "method");
  const signature = templateMethodSignature(
    op,
    owningClassName,
    indent,
    args,
    nonNullMethodParamNames(op),
    isDeclaration ? "" : "async ",
  );
  if (isDeclaration) {
    return `${comments}${signature};`;
  }
  return `${comments}${signature}
${templateInternalMethodForwarder(op, args, indent)}`;
}

// @ts-ignore
function templateBodyVariantOverloads(
  op: Operation,
  owningClassName: string,
  indent: number,
  isDeclaration: boolean,
  methodComments: CommentDef | null | undefined,
  canonical: MethodArgument[],
  bodyIndex: number,
  conversions: UnionConversion[],
  nonNullNames: string[],
): string {
  const methodName = sanitizeMethodName(op, true);
  const bodyArg = canonical[bodyIndex];
  const otherNames = canonical
    .filter((_, i) => i !== bodyIndex)
    .map((a) => a.Name);
  const comments = templateComments(methodComments, indent, "method");

  return conversions
    .map((c) => {
      const name = uniqueParamName(
        sanitizePrivateClassName(c.MemberName),
        otherNames,
      );
      const description = extractParamDescription(
        c.Member.Comments,
        getTypeFallbackDescription(c.Member, ""),
      );
      const args = canonical.map((a, i) =>
        i === bodyIndex
          ? {
              Type: sanitizeType(c.Member, false, ""),
              Name: name,
              Optional: false,
              Default: "",
              Description: c.MutatesArgument
                ? `${description} The discriminator property is set on the passed instance.`
                : description,
            }
          : a,
      );
      const nullable = !c.IsValueType;
      const nonNull = nullable
        ? nonNullNames.map((n) => (n === bodyArg.Name ? name : n))
        : nonNullNames.filter((n) => n !== bodyArg.Name);
      const signature = templateMethodSignature(
        op,
        owningClassName,
        indent,
        args,
        nonNull,
        isDeclaration ? "" : "async ",
      );
      if (isDeclaration) {
        return `${comments}${signature};`;
      }

      const forwarded = args
        .map((a, i) =>
          i === bodyIndex ? `${bodyArg.Type}.${c.FactoryCall(name)}` : a.Name,
        )
        .join(", ");
      const call = `await ${methodName}(${forwarded})${configureAwait()};`;
      const bodyLines = [
        ...(nullable ? [templateArgumentNullCheck(name)] : []),
        op.Response.Type ? `return ${call}` : call,
      ];
      return `${comments}${signature}
${indentLines(["{", indentLines(bodyLines, 1), "}"], indent)}`;
    })
    .join("");
}

registerTemplateFunc("templateMethodOverloads", templateMethodOverloads);

function canFieldHaveDefaultValue(field: FieldDef): boolean {
  return (
    field.Default &&
    !["date", "date-time", "bytes", "biginteger"].includes(
      field.Type.Type.toString(),
    )
  );
}

// v2: default arguments must be compile-time constants (CS1736), so these defaults are applied in the method body.
// Required date parameters stay required arguments.
function hasMethodBodyDefault(field: FieldDef): boolean {
  if (!isCsharpV2() || field.Default?.Value == null) {
    return false;
  }
  const type = field.Type.Type.toString();
  if (type === "enum") {
    return !!field.Type.Enum?.Open && getEnumFormat(field.Type) !== "union";
  }
  if (type === "bigint") {
    return true;
  }
  return (
    ["date", "date-time"].includes(type) && (field.Optional || field.Nullable)
  );
}

function isDefaultedGlobalParameter(field: FieldDef): boolean {
  return (
    isCsharpV2() &&
    field.Default?.Value != null &&
    (context.Global.AST.MainSDK.Globals?.Fields ?? []).some((parameter) =>
      isGlobalParameterField(parameter, field),
    )
  );
}

function hasNullablePathParamDefault(field: FieldDef): boolean {
  return (
    isCsharpV2() &&
    typeof field.Default?.Value === "string" &&
    field.Type.Type.toString() === "string" &&
    (field.Annotations.Get("param") as ParamAnnotation | null)?.ParamType ===
      "pathParam"
  );
}

// @ts-ignore
function templateMethodParamDefaultFallback(field: FieldDef): string {
  if (
    (!hasMethodBodyDefault(field) && !hasNullablePathParamDefault(field)) ||
    isDefaultedGlobalParameter(field)
  ) {
    return "";
  }
  return ` ?? ${templateConstOrDefaultValue(field)}`;
}

registerTemplateFunc(
  "templateMethodParamDefaultFallback",
  templateMethodParamDefaultFallback,
);

function canTypeBeNull(typeDef: TypeDef): boolean {
  return ![
    "date", // LocalDate or DateOnly
    "date-time", // DateTime
    "integer", // long
    "int32", // int
    "bigint", // BigInteger
    "number", // double
    "float32", // float
    "decimal", // decimal
    "boolean", // bool
    "enum", // enum
  ].includes(typeDef.Type.toString());
}

function canFieldBeNull(field: FieldDef): boolean {
  return field.Optional || field.Nullable || canTypeBeNull(field.Type);
}

registerTemplateFunc("canFieldBeNull", canFieldBeNull);

function templateArgumentNullCheck(name: string): string {
  return `if (${name} == null) throw new ${systemType(
    "ArgumentNullException",
  )}(nameof(${name}));`;
}

// @ts-ignore
function templateMethodArgumentsNullCheck(
  operation: Operation,
  indent: number,
): string {
  const lines = nonNullMethodParamNames(operation).map(
    templateArgumentNullCheck,
  );

  if (lines.length > 0) {
    return "\n" + indentLines(lines, indent);
  }

  return "";
}

registerTemplateFunc(
  "templateMethodArgumentsNullCheck",
  templateMethodArgumentsNullCheck,
);

// @ts-ignore
function joinParams(params: string[]): string {
  switch (params.length) {
    case 0:
      return "";
    case 1:
      return params[0];
    default:
      const indentedParams = params.map((p) => indentString(p, 1));
      return `\n${indentedParams.join(",\n")}`;
  }
}

// @ts-ignore
function templateUsageSDKParams(
  local: UsageContext,
  useBuilderInit: boolean = false,
  indent: number = 0,
): string {
  const params = [];
  let hasSecurity = local.Operation.Security != undefined;

  const ctx: TemplateValueContext = {
    isTest: local.Test && true,
    usageContext: local,
    operation: local.Operation,
    test: local.Test,
  };

  if (local.Scopes != undefined) {
    local.Scopes.forEach((scope) => {
      if (scope.IsGlobal && scope.Feature != "") {
        const feature = scope.Feature.toString();

        switch (feature) {
          case "security":
            if (!hasSecurity) {
              const globalSecurity = getGlobalSecurity(scope.Value, ctx);
              if (globalSecurity) {
                params.push(
                  useBuilderInit
                    ? `.With${
                        isCsharpV2()
                          ? sanitizeFieldName(globalSecurity.fieldName)
                          : globalSecurity.fieldName
                      }(${globalSecurity.value})`
                    : `${globalSecurity.fieldName}: ${globalSecurity.value}`,
                );
                hasSecurity = true;
              }
            }
            break;
          case "server_url": {
            const hasOperationServers =
              local.Operation?.Servers?.Servers?.length > 0;
            if (!hasOperationServers) {
              const serverUrl = getUsageServerUrl(local, scope);
              params.push(
                useBuilderInit
                  ? `.WithServerUrl(${serverUrl})`
                  : `serverUrl: ${serverUrl}`,
              );
            }
            break;
          }
          case "server_selection": {
            const server: UsageGlobalServer = getUsageGlobalServer(
              !!scope.Value,
            );

            if (server.ID) {
              const serverName = `SDKConfig.Server.${sanitizeClassName(
                server.ID,
              )}`;
              params.push(
                useBuilderInit
                  ? `.WithServer(${serverName})`
                  : `server: ${serverName}`,
              );
            } else if (server.Index !== undefined) {
              params.push(
                useBuilderInit
                  ? `.WithServerIndex(${server.Index})`
                  : `serverIndex: ${server.Index}`,
              );
            }

            if (server.Variables) {
              server.Variables.forEach((v: ServerVariable) => {
                const fieldName = sanitizeSDKArgumentName(v.Name);
                const exampleValue = templateUsageServerVariableValue(v);
                params.push(
                  useBuilderInit
                    ? `.With${sanitizeFieldName(v.Name)}(${exampleValue})`
                    : `${fieldName}: ${exampleValue}`,
                );
              });
            }

            break;
          }
          case "retries": {
            const retries = templateString("usage/retries.stmpl", {});
            params.push(
              useBuilderInit ? `.WithRetryConfig(${retries})` : retries,
            );
            break;
          }
          case "parameter": {
            const parameter = scope.Value as ParameterUsage;
            const value = templateValueAsRequired(
              parameter.field,
              getExampleValue(parameter.example),
              ctx,
            );

            if (value == "") {
              return;
            }
            const fieldName = sanitizeSDKArgumentName(parameter.field.Name);

            params.push(
              useBuilderInit
                ? `.With${sanitizeFieldName(parameter.field.Name)}(${value})`
                : `${fieldName}: ${value}`,
            );

            break;
          }
          case "http_client": {
            params.push(
              useBuilderInit
                ? `.WithClient(${templateHTTPClient(scope.Value)})`
                : `client: ${templateHTTPClient(scope.Value)}`,
            );
            break;
          }
        }
      }
    });
  }

  if (!hasSecurity && opUsesGlobalSecurity(local.Operation)) {
    const globalSecurity = getGlobalUsageSecurity(local);
    if (globalSecurity) {
      params.push(
        useBuilderInit
          ? `.With${sanitizeFieldName(globalSecurity.fieldName)}(${
              globalSecurity.value
            })`
          : `${globalSecurity.fieldName}: ${globalSecurity.value}`,
      );
    }
  }

  if (useBuilderInit) {
    return params.map((p) => indentString(p, indent)).join("\n");
  }

  return joinParams(params) + (params.length > 1 ? "\n" : "");
}

registerTemplateFunc("templateUsageSDKParams", templateUsageSDKParams);

// @ts-ignore
function templateHTTPClient(value: HTTPClientUsage): string {
  switch (value.type) {
    case "test":
      return `testHttpClient`;
    default:
      throw new Error(`unsupported http client type: ${value.type}`);
  }
}

// @ts-ignore
function getOptionalUsageMethodParameters(
  local: UsageContext,
  indent: number,
): string[] {
  const params = [];

  if (local.Scopes != undefined) {
    local.Scopes.forEach((scope) => {
      if (!scope.IsGlobal && scope.Feature != "") {
        switch (scope.Feature.toString()) {
          case "server_url": {
            const url = getUsageServerUrl(local, scope);
            params.push(`serverUrl: ${url}`);
            break;
          }
          case "content_type": {
            const choice = templateAcceptHeaderOverrideUsage(
              local.Operation,
              scope.OpFilter,
            );
            if (choice) {
              params.push(
                `${acceptHeaderOverrideParamName(local.Operation)}: ${choice}`,
              );
            }
            break;
          }
        }
      }
    });
  }

  return params;
}

// @ts-ignore
function templateUsageMethodParameters(
  local: UsageContext,
  indent: number,
  extraParam: string = "",
): string {
  const operation = local.Operation;

  const ctx: TemplateValueContext = {
    usageContext: local,
    operation: local.Operation,
    isTest: local.Test && true,
    test: local.Test,
    isUsage: true,
  };

  const methodParams: string[] = [];
  if (extraParam) {
    methodParams.push(extraParam);
  }

  if (operation.Security) {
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
    methodParams.push(
      `security: ${templateSecurityUsage(
        operation.Security.Type,
        indent,
        true,
        false,
        undefined,
        securityExample,
        ctx,
      ).trimStart()}`,
    );
  }

  if (operationParametersFlattened(operation)) {
    methodParams.push(...getOptionalUsageMethodParameters(local, indent));

    if (operation.Request) {
      for (const field of sortMethodParams(
        operation.Request.Field.Type.Fields,
      )) {
        const fieldExample = getOperationMethodFieldExample(local, field);

        const value = templateValue(field, fieldExample, false, ctx);

        if (value == "") {
          continue;
        }

        methodParams.push(
          `${sanitizeMethodParamName(field.Name, operation)}: ${value}`,
        );
      }
    }
  } else {
    const optionalParams = getOptionalUsageMethodParameters(local, indent);

    if (operation.Request) {
      const reqVar = getRequestVariableName(local.StepID);
      if (methodParams.length + optionalParams.length == 0) {
        methodParams.push(reqVar);
      } else {
        methodParams.push(
          `${sanitizeMethodParamName(operation.Request.Field.Name)}: ${reqVar}`,
        );
      }
    }

    methodParams.push(...optionalParams);
  }

  if (methodParams.length > 1) {
    return joinParams(methodParams) + "\n";
  }
  return joinParams(methodParams);
}

registerTemplateFunc(
  "templateUsageMethodParameters",
  templateUsageMethodParameters,
);

// @ts-ignore
function templateFieldDeclaration(
  fieldDef: FieldDef,
  parent?: TypeDef,
  additionalContext?: TemplateValueContext,
): string {
  return `${sanitizeField(fieldDef, parent)} = `;
}

// @ts-ignore
function templateMethodArgumentDeclaration(
  fieldDef: FieldDef,
  op?: Operation,
): string {
  return `${sanitizeMethodParamName(fieldDef.Name, op)}: `;
}

// @ts-ignore
function templateAccessOperator(fieldDef: FieldDef): string {
  const optional = fieldDef.Optional || fieldDef.Nullable;
  return optional ? "?." : ".";
}

// @ts-ignore
function templateNullValue(fieldDef: FieldDef): string {
  return "null";
}

// @ts-ignore
function templateFieldDelimiter(): string {
  return ",";
}

// @ts-ignore
function templateIndent(indent: number): string {
  return "    ".repeat(indent);
}

// @ts-ignore
function templateType(
  typeDef: TypeDef,
  additionalContext?: TemplateValueContext,
): string {
  const type = sanitizeType(typeDef, false, "", "", additionalContext?.isUsage);
  return `new ${type}() `;
}

function isConstOrDefaultDefinition(
  fieldDef: FieldDef,
  additionalContext?: TemplateValueContext,
): boolean {
  return !!(fieldDef.Const || fieldDef.Default) && !additionalContext?.isUsage;
}

// v2: a model property may share the first identifier of a name used in its initializer.
function qualifyInitializerName(
  fieldDef: FieldDef,
  additionalContext: TemplateValueContext | undefined,
  name: string,
  fullName: string = name,
): string {
  if (!isCsharpV2()) {
    return name;
  }
  return isConstOrDefaultDefinition(fieldDef, additionalContext) &&
    !fullName.startsWith("global::")
    ? `global::${fullName}`
    : fullName;
}

function invariantCultureArgument(
  fieldDef: FieldDef,
  additionalContext?: TemplateValueContext,
): string {
  return isCsharpV2() && isConstOrDefaultDefinition(fieldDef, additionalContext)
    ? ", global::System.Globalization.CultureInfo.InvariantCulture"
    : "";
}

// @ts-ignore
function templateIntValue(
  val: number,
  fieldDef: FieldDef,
  additionalContext?: TemplateValueContext,
): string {
  let t = fieldDef.Type.Type.toString();
  if (t == "any") {
    t = "integer";
  }

  switch (t) {
    case "bigint":
      addUsageImport("System.Numerics");
      return `${qualifyInitializerName(
        fieldDef,
        additionalContext,
        "BigInteger",
        "System.Numerics.BigInteger",
      )}.Parse("${val}"${invariantCultureArgument(
        fieldDef,
        additionalContext,
      )})`;
    default:
      return `${val}`;
  }
}

// @ts-ignore
function templateBoolValue(
  val: boolean,
  fieldDef: FieldDef,
  additionalContext?: TemplateValueContext,
): string {
  return val ? "true" : "false";
}

// @ts-ignore
function templateByteValue(
  val: string,
  fieldDef: FieldDef,
  additionalContext?: TemplateValueContext,
): string {
  addUsageImport("System");
  return `System.Text.Encoding.UTF8.GetBytes("${val.replace(/"/g, '\\"')}")`;
}

// @ts-ignore
function templateDateValue(
  val: string,
  fieldDef: FieldDef,
  additionalContext?: TemplateValueContext,
): string {
  if (useNodatime()) {
    addUsageImport("NodaTime");
    return `${qualifyInitializerName(
      fieldDef,
      additionalContext,
      "LocalDate",
      "NodaTime.LocalDate",
    )}.FromDateTime(${qualifyInitializerName(
      fieldDef,
      additionalContext,
      "System.DateTime",
    )}.Parse("${val}"${invariantCultureArgument(
      fieldDef,
      additionalContext,
    )}))`;
  } else {
    addUsageImport("System");
    return `${qualifyInitializerName(
      fieldDef,
      additionalContext,
      "DateOnly",
      "System.DateOnly",
    )}.Parse("${val}"${invariantCultureArgument(fieldDef, additionalContext)})`;
  }
}

// @ts-ignore
function templateDateTimeValue(
  val: string,
  fieldDef: FieldDef,
  additionalContext?: TemplateValueContext,
): string {
  addUsageImport("System");
  const dateTime = qualifyInitializerName(
    fieldDef,
    additionalContext,
    "System.DateTime",
  );
  if (isCsharpV2() && isConstOrDefaultDefinition(fieldDef, additionalContext)) {
    const styles = "global::System.Globalization.DateTimeStyles";
    return `${dateTime}.Parse("${val}", global::System.Globalization.CultureInfo.InvariantCulture, ${styles}.AdjustToUniversal | ${styles}.AssumeUniversal)`;
  }
  return `${dateTime}.Parse("${val}").ToUniversalTime()`;
}

// @ts-ignore
function templateFloatValue(
  value: number,
  fieldDef: FieldDef,
  additionalContext?: TemplateValueContext,
): string {
  let t = fieldDef.Type.Type.toString();
  if (t == "any") {
    t = "number";
  }

  switch (t) {
    case "float32":
      return `${value}F`;
    case "decimal":
      return `${value}M`;
    case "number":
      return `${value}D`;
  }
}

// @ts-ignore
function getEnumNames(t: TypeDef): string[] {
  let names;
  if (t.Enum?.Names.length > 0) {
    names = disambiguateEnumNames(t.Enum.Names, getEnumName);
  } else {
    names = getEnumNamesFromValues(t.Enum?.Values);
  }

  // Open enums are classes, where a member sharing the class name is CS0542;
  // closed enums stay untouched since enum members may legally shadow the type.
  // v2 also reserves the names the open-enum class declares (CS0102).
  if (t.Enum?.Open) {
    const className = sanitizeClassName(t.Name, false);
    const reserved = new Set([
      className,
      ...(isCsharpV2() ? cSharpOpenEnumMemberNames : []),
    ]);
    const taken = new Set([...names, ...reserved]);
    names = names.map((n) => {
      if (!reserved.has(n)) {
        return n;
      }
      let candidate = `${n}Value`;
      let suffix = 1;
      while (taken.has(candidate)) {
        candidate = `${n}Value${suffix++}`;
      }
      taken.add(candidate);
      return candidate;
    });
  }

  return names;
}

// @ts-ignore
function templateEnumValue(
  fieldDef: FieldDef,
  idx: number,
  additionalContext?: TemplateValueContext,
): string {
  const enumType = sanitizeClass(
    fieldDef.Type,
    "",
    isConstOrDefaultDefinition(fieldDef, additionalContext),
    additionalContext?.isUsage,
  );

  return `${qualifyInitializerName(fieldDef, additionalContext, enumType)}.${
    getEnumNames(fieldDef.Type)[idx]
  }`;
}

// @ts-ignore
function templateStringValue(
  val: string,
  fieldDef: FieldDef,
  additionalContext?: TemplateValueContext,
): string {
  const multiline = `${val}`.includes("\n");

  if (multiline && additionalContext?.isTest) {
    // For test context, avoid verbatim strings (@"...") because template
    // indentation becomes part of the string literal. Use regular escaped
    // strings with explicit \n instead.
    val = val.replaceAll(/\\/g, "\\\\");
    val = val.replaceAll(/"/g, '\\"');
    val = escapeTemplateDelimiters(val);
    val = val.replaceAll(/\r/g, "\\r");
    val = val.replaceAll(/\n/g, "\\n");
    return `"${val}"`;
  }

  // In multi-line strings, we need to escape the double quotes with double quotes
  if (multiline) {
    val = val.replaceAll(/"/g, '""');
  } else {
    // For regular strings, escape backslashes first, then quotes
    val = val.replaceAll(/\\/g, "\\\\");
    val = val.replaceAll(/"/g, '\\"');
  }

  if (additionalContext?.isUsage || additionalContext?.isTest) {
    val = escapeTemplateDelimiters(val);
  }

  val = val.replaceAll(/\r/g, "\\r");

  return multiline ? `@"${val}"` : `"${val}"`;
}

// @ts-ignore
function templateBracket(
  typeDef: TypeDef,
  opening: boolean,
  additionalContext?: TemplateValueContext,
): string {
  return opening ? "{" : "}";
}

// @ts-ignore
function templateMapValue(key: string, val: any): string {
  addUsageImport("System.Collections.Generic");
  return `{ "${key}", ${val} }`;
}

// @ts-ignore
function templateArrayValue(val: any): string {
  addUsageImport("System.Collections.Generic");
  return val;
}

function templateCommentElement(
  tag: "summary" | "remarks" | "param" | "exception" | "returns",
  attribute: string | null,
  description: string,
  indent: number,
): string {
  const descriptionLines = sanitizeComments(description)
    .split("\n")
    .filter((l) => l.trim() !== "");

  let attr = "";
  if (attribute) {
    attr = ` ${sanitizeXMLAttribute(attribute)}`;
  }

  if (["summary", "remarks"].includes(tag) || descriptionLines.length > 1) {
    return indentLines(
      [
        `/// <${tag}${attr}>`,
        ...descriptionLines.map((line) => `/// ${line}`),
        `/// </${tag}>`,
      ],
      indent,
    );
  }

  return `${templateIndent(indent)}/// <${tag}${attr}>${
    descriptionLines[0] || "Description not available."
  }</${tag}>`;
}

// @ts-ignore
function templateParamComment(arg: MethodArgument, indent: number): string {
  return templateCommentElement(
    "param",
    `name="${arg.Name}"`,
    arg.Description,
    indent,
  );
}

// @ts-ignore
function templateReturnsComment(
  returnTypeName: string,
  typeDef: TypeDef | undefined,
  indent: number,
): string {
  const getDescription = () => {
    if (!returnTypeName || !typeDef) {
      return "A task that represents the asynchronous operation.";
    }

    if (typeDef.Comments?.Description) {
      return typeDef.Comments.Description;
    }

    if (getResponseFormat() !== "flat") {
      return `An awaitable task that returns a <see cref="${returnTypeName}"/> response envelope when completed.`;
    }

    switch (typeDef.Type.toString()) {
      case "class":
      case "enum":
      case "union":
        return `An awaitable task that returns a <see cref="${returnTypeName}"/> object when completed.`;
      default:
        return `An awaitable task that returns a ${returnTypeName} when completed.`;
    }
  };

  return templateCommentElement("returns", null, getDescription(), indent);
}

// @ts-ignore
function templateExceptionComment(
  exceptionType: string,
  description: string,
  indent: number,
): string {
  return templateCommentElement(
    "exception",
    `cref="${exceptionType}"`,
    description,
    indent,
  );
}

// @ts-ignore
function getMethodComments(op: Operation): CommentDef | null | undefined {
  const securityRemark = getHoistedSecurityRemark(op);
  if (!securityRemark) {
    return op.Comments;
  }

  const description = op.Comments?.Description
    ? `${op.Comments.Description}
<para>${securityRemark}</para>`
    : securityRemark;

  return {
    ...op.Comments,
    Description: description,
  } as CommentDef;
}

registerTemplateFunc("getMethodComments", getMethodComments);

// @ts-ignore
function templateComments(
  comments: CommentDef | null | undefined,
  indent: number,
  _type: "method" | "field" | "class",
  addLeadingNewLine: boolean = true,
): string {
  let docstring: string = addLeadingNewLine ? "\n" : "";

  // Note only the <summary> element shows in IntelliSense tooltips
  let summary = "";
  function appendToSummary(content: string) {
    summary += (summary ? "\n" : "") + content;
  }

  if (comments) {
    if (comments.Summary) {
      summary = comments.Summary;
    } else if (comments.Description) {
      summary = comments.Description;
    }

    if (comments.ExternalDocs) {
      if (comments.ExternalDocs.URL != "") {
        appendToSummary(
          `<see href="${comments.ExternalDocs.URL}">${
            comments.ExternalDocs.Description || comments.ExternalDocs.URL
          }</see>`,
        );
      } else if (comments.ExternalDocs.Description != "") {
        appendToSummary(comments.ExternalDocs.Description);
      }
    }
  }

  if (!summary) {
    return docstring;
  }

  // <summary> element
  docstring += `
${templateCommentElement("summary", null, summary, indent)}`;

  // <remarks> element is only added if both Summary and Description are provided.
  if (comments?.Summary && comments?.Description) {
    docstring += `
${templateCommentElement("remarks", null, comments.Description, indent)}`;
  }

  return docstring;
}

registerTemplateFunc("templateComments", templateComments);

// @ts-ignore
function getSDKArguments(sdk: SDK): MethodArgument[] {
  const params: MethodArgument[] = [];

  // Security parameters
  if (sdk.Security) {
    const secParam = getSecurityParam(sdk);
    params.push({
      Type: secParam.Type,
      Name: secParam.Name,
      Optional: true,
      Default: "null",
      Description:
        "The security configuration to use for API requests. If provided, this will be used as a static security configuration.",
    });
    params.push({
      Type: `Func<${secParam.Type}>`,
      Name: secParam.Source,
      Optional: true,
      Default: "null",
      Description:
        "A function that returns the security configuration dynamically. This takes precedence over the static security parameter if both are provided.",
    });
  }

  // Global parameters
  if (sdk.Globals) {
    for (const parameter of sdk.Globals.Fields) {
      params.push({
        Type: sanitizeType(parameter.Type, false, ""),
        Name: sanitizeSDKParamName(parameter.Name),
        Optional: true,
        Default: "null",
        Description: extractParamDescription(
          parameter.Comments,
          `Global parameter for ${parameter.Name}.`,
        ),
      });
    }
  }

  // Server selection
  if (sdk.Servers) {
    if (sdk.Servers.ServerMap) {
      params.push({
        Type: "SDKConfig.Server",
        Name: "server",
        Optional: true,
        Default: "null",
        Description: "The server to use from the predefined server list.",
      });
    } else {
      params.push({
        Type: "int",
        Name: "serverIndex",
        Optional: true,
        Default: "null",
        Description:
          "The index of the server to use from the predefined server list. Must be between 0 and the length of the server list. Defaults to 0 if not specified.",
      });
    }
  }

  // Server variables
  for (const variable of sdk.Servers.GetVariables()) {
    params.push({
      Type: `${sanitizeType(variable.Type)}`,
      Name: sanitizeSDKParamName(variable.Name),
      Optional: true,
      Default: "null",
      Description: extractParamDescription(
        variable.Server?.Comments,
        `Server variable for ${variable.Name}. This will replace the {${variable.Name}} placeholder in server URLs.`,
      ),
    });
  }

  params.push(
    ...[
      {
        Type: "string",
        Name: "serverUrl",
        Optional: true,
        Default: "null",
        Description:
          "A custom server URL to use instead of the predefined server list. If provided with urlParams, the URL will be templated with the provided parameters.",
      },
      {
        Type: "Dictionary<string, string>",
        Name: "urlParams",
        Optional: true,
        Default: "null",
        Description:
          "A dictionary of parameters to use for templating the serverUrl. Only used when serverUrl is provided.",
      },
      {
        Type: `I${getDefaultHttpClient()}`,
        Name: "client",
        Optional: true,
        Default: "null",
        Description: `A custom HTTP client implementation to use for making API requests. If not provided, the default ${getDefaultHttpClient()} will be used.`,
      },
      {
        Type: "RetryConfig",
        Name: "retryConfig",
        Optional: true,
        Default: "null",
        Description:
          "Configuration for retry behavior when API requests fail. Defines retry strategies, backoff policies, and maximum retry attempts.",
      },
    ],
  );

  if (isCsharpV2()) {
    params.push({
      Type: "global::System.TimeSpan",
      Name: "timeout",
      Optional: true,
      Default: "null",
      Description: SDK_TIMEOUT_DESCRIPTION,
    });
  }

  return params;
}

// @ts-ignore
function templateSDKConstructor(sdk: SDK): string {
  let output = "\n\n";

  const sdkName = sanitizeSDKName(sdk.Type.Name);
  const args = getSDKArguments(sdk);
  const params = args
    .map(
      (arg) => `
${templateIndent(3)}${templateMethodArgument(arg, true)}`,
    )
    .join(",");

  output += templateCommentElement(
    "summary",
    null,
    "Initializes a new instance of the SDK with optional configuration parameters.",
    2,
  );

  output += "\n" + args.map((p) => templateParamComment(p, 2)).join("\n");

  if (sdk.Servers && !sdk.Servers.ServerMap) {
    output +=
      "\n" +
      templateExceptionComment(
        "ArgumentOutOfRangeException",
        `Invalid value provided for <paramref name="serverIndex"/>: must be between 0 (inclusive) and ${sdk.Servers.Servers.length} (exclusive).`,
        2,
      );
  }

  if (sdk.Security && !sdk.Security.Optional) {
    const secParam = getSecurityParam(sdk);
    output +=
      "\n" +
      templateExceptionComment(
        "ArgumentException",
        `None of <paramref name="${secParam.Name}"/> and <paramref name="${secParam.Source}"/> were provided.`,
        2,
      );
  }

  output += `
        public ${sdkName}(${params}
        )`;

  return output;
}
registerTemplateFunc("templateSDKConstructor", templateSDKConstructor);

// Helper function for extracting description from comments with fallback logic
function extractParamDescription(
  comments: CommentDef | null | undefined,
  fallbackDescription: string = "",
): string {
  // Priority 1: Use Summary if available
  if (comments?.Summary && comments.Summary.trim() != "") {
    return comments?.Summary;
  }

  // Priority 2: Use Description if available and no Summary
  if (comments?.Description && comments.Description.trim() != "") {
    return comments.Description;
  }

  // Priority 3: Use fallback if provided
  return fallbackDescription;
}

// @ts-ignore
function getFieldFallbackDescription(
  fieldDef: FieldDef,
  usageLocation: string,
): string {
  return getTypeFallbackDescription(fieldDef.Type, usageLocation);
}

function getTypeFallbackDescription(
  typeDef: TypeDef,
  usageLocation: string,
): string {
  switch (typeDef.Type.toString()) {
    case "class":
    case "enum":
      const className = sanitizeType(
        typeDef,
        false,
        usageLocation,
        "",
        typeDef.OutputLocation != usageLocation,
      );

      return `A <see cref="${className}"/> parameter.`;
  }

  return "";
}

function isGlobalParameterField(parameter: FieldDef, field: FieldDef): boolean {
  return (
    parameter.Name == field.Name &&
    parameter.Type.Type == field.Type.Type &&
    (!isCsharpV2() ||
      (field.Annotations.Get("param") as ParamAnnotation | null)?.HasGlobal ===
        true)
  );
}

// @ts-ignore
function getGlobalParametersToSet(
  request?: RequestDef,
): { Field: string; ConfigField: string; Fallback: string }[] {
  let params: { Field: string; ConfigField: string; Fallback: string }[] = [];

  if (
    !context.Global.AST.MainSDK.Globals ||
    context.Global.AST.MainSDK.Globals.Fields.length == 0 ||
    !request ||
    request.Field.Type.Fields.length == 0
  ) {
    return params;
  }

  for (const parameter of context.Global.AST.MainSDK.Globals.Fields) {
    for (const field of sortMethodParams(request.Field.Type.Fields)) {
      if (isGlobalParameterField(parameter, field)) {
        params.push({
          Field: sanitizeOwnedFieldName(field.Name, request.Field.Type),
          ConfigField: sanitizeSDKConfigFieldName(parameter.Name),
          Fallback: isDefaultedGlobalParameter(field)
            ? ` ?? ${templateConstOrDefaultValue(field)}`
            : "",
        });
      }
    }
  }

  return params;
}

registerTemplateFunc("getGlobalParametersToSet", getGlobalParametersToSet);

//@ts-ignore
function getDataTypeFormat(request: RequestDef): string {
  if (request.Field.Type.Format != "") {
    return request.Field.Type.Format;
  }

  switch (request.Field.Type.Type.toString()) {
    case "array":
    case "map":
      return request.Field.Type.ItemType.Format;
    default:
      return "";
  }
}

registerTemplateFunc("getDataTypeFormat", getDataTypeFormat);

// @ts-ignore
function isPrimitive(type: TypeDef): boolean {
  const primitives = [
    "boolean",
    "integer",
    "int32",
    "number",
    "float32",
    "boolean",
    "string",
  ];
  if (primitives.includes(type.Type.toString())) {
    return true;
  }
  return false;
}

registerTemplateFunc("isPrimitive", isPrimitive);

// @ts-ignore
function primitiveConvertFunction(type: TypeDef): string {
  switch (type.Type.toString()) {
    case "integer":
      return "ToInt64";
    case "int32":
      return "ToInt32";
    case "number":
      return "ToDouble";
    case "float32":
      return "ToSingle";
    case "boolean":
      return "ToBoolean";
  }
}

registerTemplateFunc("primitiveConvertFunction", primitiveConvertFunction);

// @ts-ignore
function templateZero(
  typeDef: TypeDef,
  optional: boolean,
  scope: string,
  explicitNumberTypes = false,
): string {
  if (optional) {
    return "nil";
  }

  switch (typeDef.Type.toString()) {
    case "string":
      return '""';
    case "date":
      if (useNodatime()) {
        return "DateTime.Today";
      } else {
        addUsageImport("System");
        return "DateOnly.FromDateTime(DateTime.Today)";
      }
    case "date-time":
      return "DateTime.Now";
    case "float32":
      return "0.0f";
    case "integer":
      return "0L";
    case "int32":
      return "0";
    case "bigint":
      addUsageImport("System.Numerics");
      return 'BigInteger.Parse("0")';
    case "decimal":
      return `0.0M`;
    case "number":
      return "0.0f";
    case "boolean":
      return "false";
    case "any":
      return "null";
    case "enum":
      return `${sanitizeType(
        typeDef,
        false,
        getScopePath(scope),
      )}(${templateZero(typeDef.Enum.Type, false, scope)})`;
    case "response":
      return "null";
  }
  return `new ${sanitizeType(typeDef, false, getScopePath(scope))}()`;
}

registerTemplateFunc("templateZero", templateZero);

// @ts-ignore
function templateDefaultValue(fieldDef: FieldDef): string {
  let defaultValue = "";

  if (fieldDef.Const || fieldDef.Default) {
    defaultValue = `${templateConstOrDefaultValue(fieldDef)}`;
  } else if (!fieldDef.Optional && !fieldDef.Nullable) {
    defaultValue = fieldDef.IsResponseHeaders
      ? "new Dictionary<string, List<string>>()"
      : "default!";
  } else if (fieldDef.Optional && fieldDef.Nullable) {
    defaultValue = "null";
  }
  return defaultValue != "" ? ` = ${defaultValue};` : "";
}
registerTemplateFunc("templateDefaultValue", templateDefaultValue);

// @ts-ignore
function getProjectIdentifier(): string {
  return caser()
    .ToKebab(context.Global.Config.PackageName.split(".").join("-"))
    .toLowerCase();
}

// @ts-ignore
function templateReadmeTitle(): string {
  return getPackageId();
}
unregisterTemplateFunc("templateReadmeTitle");
registerTemplateFunc("templateReadmeTitle", templateReadmeTitle);

// @ts-ignore
function templateReadmeFieldName(fieldDef: FieldDef): string {
  return sanitizePrivateFieldName(fieldDef.Name);
}
unregisterTemplateFunc("templateReadmeFieldName");
registerTemplateFunc("templateReadmeFieldName", templateReadmeFieldName);

// @ts-ignore
function templateFileToByteArrayValue(
  fieldDef: FieldDef,
  filePath: string,
  example: any,
  additionalContext?: TemplateValueContext,
): string {
  if (additionalContext?.isTest || additionalContext?.usageContext?.Test) {
    // Tests run from Tests/bin/Debug/net8.0, need to go up to project root for .speakeasy/testfiles/
    filePath = `../../../../.speakeasy/testfiles/${filePath}`;
  }
  return `System.IO.File.ReadAllBytes("${filePath}")`;
}

// @ts-ignore
function templateFileToStringValue(
  fieldDef: FieldDef,
  filePath: string,
  example: any,
  additionalContext?: TemplateValueContext,
): string {
  if (additionalContext?.isTest || additionalContext?.usageContext?.Test) {
    // Tests run from Tests/bin/Debug/net8.0, need to go up to project root for .speakeasy/testfiles/
    filePath = `../../../../.speakeasy/testfiles/${filePath}`;
  }
  return `System.IO.File.ReadAllText("${filePath}")`;
}

// @ts-ignore
function templateAllowEmptyValue(op: Operation): string {
  const paramNames = getAllowEmptyValueQueryParamNames(op);

  if (paramNames.length === 0) {
    return "null";
  }

  return `new List<string> { ${paramNames
    .map((name) => `"${name}"`)
    .join(", ")} }`;
}

registerTemplateFunc("templateAllowEmptyValue", templateAllowEmptyValue);

// @ts-ignore
function templateSerializeRequestBody(op: Operation): string {
  if (!op.Request || !op.SerializationMethod) return "";
  const req = op.Request;
  const fieldName = sanitizeFieldName(
    req.RequestBody!.Name,
    sanitizeClassName(req.Field!.Type!.Name, false),
  );
  const method = `${op.SerializationMethod}`;
  const nullable = req.RequestBody!.Nullable ? "true" : "false";
  const optional = req.RequestBody!.Optional ? "true" : "false";
  const format = getDataTypeFormat(req);
  const formatArg = format ? `, "${format}"` : "";
  return `var serializedBody = RequestBodySerializer.Serialize(request, "${fieldName}", "${method}", ${nullable}, ${optional}${formatArg});`;
}

registerTemplateFunc(
  "templateSerializeRequestBody",
  templateSerializeRequestBody,
);
