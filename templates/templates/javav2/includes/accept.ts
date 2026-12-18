type AcceptChoice = {
  Member: string;
  Value: string;
};

const acceptOverrideReservedBuilderMembers = [
  "_buildRequest",
  "_headers",
  "_setterCalled",
  "buildRequest",
  "call",
  "callAsIterable",
  "callAsPublisher",
  "callAsPublisherUnwrapped",
  "callAsStream",
  "callAsStreamUnwrapped",
  "clone",
  "equals",
  "finalize",
  "getClass",
  "hashCode",
  "header",
  "notify",
  "notifyAll",
  "optionsBuilder",
  "pojoBuilder",
  "request",
  "sdkConfiguration",
  "toString",
  "wait",
];

function acceptMediaType(acceptType: string): string {
  return acceptType.split(";")[0].trim();
}

function acceptOverrideChoices(operation: Operation): AcceptChoice[] {
  const acceptTypes: string[] = operation.GetAcceptTypes();
  if (acceptTypes.length < 2) {
    return [];
  }

  const seen = new Set<string>();
  const values: string[] = [];
  for (const acceptType of acceptTypes) {
    const value = acceptMediaType(acceptType);
    const key = value.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    values.push(value);
  }

  const members = getEnumNamesFromValues(
    values.map((value) => value.replaceAll("*", "any")),
  );
  return values.map((value, i) => ({ Member: members[i], Value: value }));
}

registerTemplateFunc("acceptOverrideChoices", acceptOverrideChoices);

function hasAcceptOverride(operation: Operation): boolean {
  return acceptOverrideChoices(operation).length > 0;
}

function acceptOverrideHasNonJSONChoice(operation: Operation): boolean {
  const jsonTypes = new Set<string>();
  for (const sub of operation.Response?.Responses ?? []) {
    if (sub.Error) {
      continue;
    }
    for (const content of sub.Content ?? []) {
      if (content.SerializationMethod == "json") {
        jsonTypes.add(acceptMediaType(content.ContentType).toLowerCase());
      }
    }
  }
  return acceptOverrideChoices(operation).some(
    (c) => !jsonTypes.has(c.Value.toLowerCase()),
  );
}

function acceptOverrideReachesNonJSONPages(): boolean {
  return getUniqueOperations(context.Global.AST.MainSDK).some(
    (operation) =>
      !!operation.Response?.Type?.Extensions?.Pagination &&
      acceptOverrideHasNonJSONChoice(operation),
  );
}

registerTemplateFunc(
  "acceptOverrideReachesNonJSONPages",
  acceptOverrideReachesNonJSONPages,
);

function acceptOverrideReachesMixedEventStream(): boolean {
  return getUniqueOperations(context.Global.AST.MainSDK).some(
    (operation) => isSSEOperation(operation) && hasAcceptOverride(operation),
  );
}

registerTemplateFunc(
  "acceptOverrideReachesMixedEventStream",
  acceptOverrideReachesMixedEventStream,
);

let acceptEnumClassNamesCache: Map<string, string> | undefined;

function acceptEnumClassNames(): Map<string, string> {
  if (acceptEnumClassNamesCache) {
    return acceptEnumClassNamesCache;
  }

  const operationsDirectory = `${getSourceDirectory()}/${sanitizeOutputLocation(
    getScopePath("operations"),
  )}/`;
  const operations = getUniqueOperations(context.Global.AST.MainSDK);
  const occupied = new Set<string>();
  for (const job of getModelJobs(
    context.Global.AST.BucketedTypes,
    getSourceDirectory(),
    "java",
  )) {
    const file = job.FileName.slice(operationsDirectory.length);
    if (job.FileName.startsWith(operationsDirectory) && !file.includes("/")) {
      occupied.add(file.replace(/\.java$/, "").toLowerCase());
    }
  }
  for (const operation of operations) {
    occupied.add(
      sanitizeFileName(
        templateRequestBuilderSimpleClassName(operation),
      ).toLowerCase(),
    );
  }

  const names = new Map<string, string>();
  for (const operation of operations) {
    if (!hasAcceptOverride(operation)) {
      continue;
    }
    const base = `${sanitizeClassName(operation.ID)}AcceptEnum`;
    let name = base;
    for (
      let suffix = 2;
      occupied.has(sanitizeFileName(name).toLowerCase());
      suffix++
    ) {
      name = `${base}${suffix}`;
    }
    occupied.add(sanitizeFileName(name).toLowerCase());
    names.set(operation.ID, name);
  }

  acceptEnumClassNamesCache = names;
  return names;
}

function acceptEnumClassName(operation: Operation): string {
  return acceptEnumClassNames().get(operation.ID);
}

registerTemplateFunc("acceptEnumClassName", acceptEnumClassName);

function acceptEnumFullClassName(operation: Operation): string {
  return `${getModelNamespace(true, "operations")}.${acceptEnumClassName(
    operation,
  )}`;
}

function acceptOverrideBuilderMethodName(operation: Operation): string {
  const occupied = new Set<string>(acceptOverrideReservedBuilderMembers);
  for (const p of methodParameters(operation, "operations")) {
    occupied.add(sanitizeFieldName(p.Name));
  }
  for (const option of requestBuilderMethodOptions(operation)) {
    occupied.add(option.Name);
  }

  const base = "acceptHeaderOverride";
  let name = base;
  for (let suffix = 2; occupied.has(name); suffix++) {
    name = `${base}${suffix}`;
  }
  return name;
}

registerTemplateFunc(
  "acceptOverrideBuilderMethodName",
  acceptOverrideBuilderMethodName,
);

function templateAcceptOverrideBuilderField(operation: Operation): string {
  if (!hasAcceptOverride(operation)) {
    return "";
  }
  return `
    private ${javaImport(
      acceptEnumFullClassName(operation),
    )} ${acceptOverrideBuilderMethodName(operation)};`;
}

registerTemplateFunc(
  "templateAcceptOverrideBuilderField",
  templateAcceptOverrideBuilderField,
);

function templateAcceptOverrideBuilderMethod(
  operation: Operation,
  builderType: string,
): string {
  if (!hasAcceptOverride(operation)) {
    return "";
  }
  const name = acceptOverrideBuilderMethodName(operation);
  const replaces = context.Global.Config.NullFriendlyParameters
    ? `
     * default {@code Accept} header and any {@code Accept} value set through
     * {@link #header(String, String)}.`
    : `
     * default {@code Accept} header.`;
  return `

    /**
     * Requests a single response media type for this call, replacing the${replaces}
     *
     * @param ${name} the response media type to request
     * @return this builder
     */
    public ${builderType} ${name}(${javaImport(
      acceptEnumFullClassName(operation),
    )} ${name}) {
        this.${name} = ${javaImportUtils()}.checkNotNull(${name}, "${name}");
        return this;
    }`;
}

registerTemplateFunc(
  "templateAcceptOverrideBuilderMethod",
  templateAcceptOverrideBuilderMethod,
);

function templateAcceptOverrideHeadersArg(operation: Operation): string {
  if (!hasAcceptOverride(operation)) {
    return "_headers";
  }
  const name = acceptOverrideBuilderMethodName(operation);
  return `this.${name} == null ? _headers : _headers.copyWith("Accept", this.${name}.value())`;
}

function templateAcceptOverrideUsage(
  operation: Operation,
  contentType: string,
): string {
  const key = acceptMediaType(contentType).toLowerCase();
  const choice = acceptOverrideChoices(operation).find(
    (c) => c.Value.toLowerCase() === key,
  );
  if (!choice) {
    return "";
  }
  return `.${acceptOverrideBuilderMethodName(operation)}(${javaImport(
    acceptEnumFullClassName(operation),
  )}.${choice.Member})`;
}

function templateBuilderOperationInit(
  op: SDKOperation,
  initOptions: boolean = true,
  isAsync: boolean = false,
): string {
  return templateOperationInit(
    op,
    initOptions,
    isAsync,
    templateAcceptOverrideHeadersArg(op.Operation),
  );
}

registerTemplateFunc(
  "templateBuilderOperationInit",
  templateBuilderOperationInit,
);

function acceptOverrideDocDescription(operation: Operation): string {
  const values = acceptOverrideChoices(operation)
    .map((c) => `\`${c.Value}\``)
    .join(", ");
  return `Requests a single response media type for this call instead of the default \`Accept\` header. One of ${values}.`;
}
