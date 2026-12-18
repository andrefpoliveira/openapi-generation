type AcceptHeaderChoice = {
  Name: string;
  Value: string;
};

type AcceptHeaderOverride = {
  EnumName: string;
  Namespace: string;
  MethodName: string;
  Choices: AcceptHeaderChoice[];
};

const ACCEPT_HEADER_OVERRIDE_DESCRIPTION =
  "The response content type to request. It is sent as the only Accept header value, in place of the default list of every response content type of the operation.";

const ACCEPT_HEADER_OVERLOAD_DESCRIPTION = `${ACCEPT_HEADER_OVERRIDE_DESCRIPTION} Passing it calls the overload of the method that declares this argument.`;

// @ts-ignore
function isAcceptHeaderOverrideEnabled(): boolean {
  return context.Global.Config.AcceptHeaderOverloads === true;
}

function acceptHeaderMediaType(acceptType: string): string {
  return acceptType.split(";")[0].trim();
}

function acceptHeaderChoiceName(mediaType: string): string {
  if (mediaType === "*/*") {
    return "Any";
  }
  return getEnumName(mediaType.replaceAll("*", " any ")) || "Unknown";
}

function acceptHeaderChoices(op: Operation): AcceptHeaderChoice[] {
  const choices: AcceptHeaderChoice[] = [];
  const values = new Set<string>();
  const names = new Set<string>();

  for (const acceptType of op.GetAcceptTypes()) {
    const value = acceptHeaderMediaType(acceptType);
    if (values.has(value.toLowerCase())) {
      continue;
    }
    values.add(value.toLowerCase());
    choices.push({
      Name: uniqueAcceptHeaderName(acceptHeaderChoiceName(value), names),
      Value: value,
    });
  }

  return choices;
}

function uniqueAcceptHeaderName(candidate: string, taken: Set<string>): string {
  let name = candidate;
  for (let i = 2; taken.has(name); i++) {
    name = `${candidate}${i}`;
  }
  taken.add(name);
  return name;
}

function collectAcceptHeaderSDKs(sdk: SDK, sdks: SDK[]): SDK[] {
  sdks.push(sdk);
  for (const sub of sdk.SubSDKs) {
    collectAcceptHeaderSDKs(sub, sdks);
  }
  return sdks;
}

function acceptHeaderOverrideOperations(): Operation[] {
  if (!isAcceptHeaderOverrideEnabled()) {
    return [];
  }
  const ids = new Set<string>();
  return collectAcceptHeaderSDKs(context.Global.AST.MainSDK, [])
    .flatMap((sdk) => sdk.Operations)
    .filter((op) => {
      if (op.GetAcceptTypes().length < 2 || ids.has(op.ID)) {
        return false;
      }
      ids.add(op.ID);
      return true;
    });
}

let acceptHeaderEnumNames: Map<string, string> | undefined;

function acceptHeaderEnumName(op: Operation): string {
  if (!acceptHeaderEnumNames) {
    const taken = new Set<string>();
    for (const typeDef of [...getAllTypes(), ...methodOptionsTypes()]) {
      taken.add(sanitizeClassName(typeDef.Name));
    }
    for (const sdk of collectAcceptHeaderSDKs(context.Global.AST.MainSDK, [])) {
      const name = sanitizeSDKName(sdk.Type.Name);
      taken.add(name);
      taken.add(`I${name}`);
    }

    acceptHeaderEnumNames = new Map<string, string>();
    for (const o of acceptHeaderOverrideOperations()) {
      const candidate = `${sanitizeClassName(o.ID)}AcceptEnum`;
      let name = candidate;
      for (let i = 2; taken.has(name) || taken.has(`${name}Extension`); i++) {
        name = `${candidate}${i}`;
      }
      taken.add(name);
      taken.add(`${name}Extension`);
      acceptHeaderEnumNames.set(o.ID, name);
    }
  }
  return acceptHeaderEnumNames.get(op.ID)!;
}

// @ts-ignore
function acceptHeaderOverride(op: Operation): AcceptHeaderOverride | null {
  if (!isAcceptHeaderOverrideEnabled() || op.GetAcceptTypes().length < 2) {
    return null;
  }
  return {
    EnumName: acceptHeaderEnumName(op),
    Namespace: getModelNamespace(getScopePath("operations"), true),
    MethodName: sanitizeMethodName(op, true),
    Choices: acceptHeaderChoices(op),
  };
}

// @ts-ignore
function acceptHeaderEnumReference(accept: AcceptHeaderOverride): string {
  return isCsharpV2() && !csharpV2ShortModelReferences
    ? `global::${accept.Namespace}.${accept.EnumName}`
    : accept.EnumName;
}

// @ts-ignore
function acceptHeaderOverrideParamName(op: Operation): string {
  return uniqueParamName(
    "acceptHeaderOverride",
    getMethodArguments(op).map((a) => a.Name),
  );
}

// @ts-ignore
function acceptHeaderOverrideArgument(
  op: Operation,
  accept: AcceptHeaderOverride,
  optional: boolean,
): MethodArgument {
  return {
    Type: acceptHeaderEnumReference(accept),
    Name: acceptHeaderOverrideParamName(op),
    Optional: optional,
    Default: "",
    Description: ACCEPT_HEADER_OVERRIDE_DESCRIPTION,
  };
}

function firstOptionalArgumentIndex(args: MethodArgument[]): number {
  const index = args.findIndex((a) => a.Optional || a.Default !== "");
  return index < 0 ? args.length : index;
}

// @ts-ignore
function optionalMethodArgumentDocNames(op: Operation): Set<string> {
  const args = getMethodArguments(op);
  const first = firstOptionalArgumentIndex(args);
  const owner = op.Request?.Field.Type;
  return new Set([
    ...args.slice(first).map((a) => a.Name),
    ...getMethodParameters(op)
      .slice(first)
      .map((f) => sanitizeOwnedFieldName(f.Name, owner)),
  ]);
}

// @ts-ignore
function insertAcceptHeaderOverrideArgument(
  op: Operation,
  args: MethodArgument[],
  optional: boolean,
): MethodArgument[] {
  const accept = acceptHeaderOverride(op);
  if (!accept) {
    return args;
  }
  const withAccept = [...args];
  withAccept.splice(
    firstOptionalArgumentIndex(args),
    0,
    acceptHeaderOverrideArgument(op, accept, optional),
  );
  return withAccept;
}

// @ts-ignore
function getInternalMethodArguments(op: Operation): MethodArgument[] {
  return insertAcceptHeaderOverrideArgument(op, getMethodArguments(op), true);
}

// @ts-ignore
function templateAcceptHeaderSelection(op: Operation, indent: number): string {
  const accept = acceptHeaderOverride(op);
  if (!accept) {
    return "";
  }
  const name = acceptHeaderOverrideParamName(op);
  const lines = [
    `if (${name} != null)`,
    "{",
    `${templateIndent(1)}httpRequest.Headers.Remove("Accept");`,
    `${templateIndent(
      1,
    )}httpRequest.Headers.Add("Accept", ${acceptHeaderEnumReference(
      accept,
    )}Extension.Value(${name}.Value));`,
    "}",
    "else ",
  ];
  return lines
    .map((line, i) => (i === 0 ? line : `${templateIndent(indent)}${line}`))
    .join("\n");
}

registerTemplateFunc(
  "templateAcceptHeaderSelection",
  templateAcceptHeaderSelection,
);

// @ts-ignore
function templateAcceptHeaderOverrideUsage(
  op: Operation,
  contentType: string,
): string {
  const accept = acceptHeaderOverride(op);
  if (!accept) {
    return "";
  }
  const mediaType = acceptHeaderMediaType(contentType).toLowerCase();
  const choice = accept.Choices.find(
    (c) => c.Value.toLowerCase() === mediaType,
  );
  if (!choice) {
    return "";
  }
  const reference = acceptHeaderEnumReference(accept);
  if (reference === accept.EnumName) {
    addUsageImport(accept.Namespace, false);
  }
  return `${reference}.${choice.Name}`;
}

// @ts-ignore
function getAcceptHeaderEnumJobs(modelsRoot: string): Job[] {
  const location = getModelsLocation(getScopePath("operations"));
  return acceptHeaderOverrideOperations().map((op) => {
    const accept = acceptHeaderOverride(op)!;
    return createTemplateFileJob(
      "acceptenum.cs.stmpl",
      [modelsRoot, location, `${sanitizeFileName(accept.EnumName)}.cs`]
        .filter((s) => s !== "")
        .join("/"),
      {
        Name: accept.EnumName,
        Namespace: accept.Namespace,
        MethodName: accept.MethodName,
        Choices: accept.Choices,
        Extension: {
          Name: accept.EnumName,
          QualifiedName: `global::${accept.Namespace}.${accept.EnumName}`,
          Scopes: accept.Choices.map((c) => ({ Name: c.Value })),
          DedupNames: accept.Choices.map((c) => c.Name),
          Int: false,
          StaticToEnum: true,
        },
      },
    );
  });
}
