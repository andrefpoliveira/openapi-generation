// @ts-ignore
function addCSharpSecurityParamDocumentation(
  contents: string[][],
  operation: Operation,
) {
  if (!operation.Security) {
    return;
  }
  let description = "The security requirements to use for the request.";

  const comments = templateDocumentationComments(operation.Security.Comments);

  if (comments) {
    description += "\n\n" + comments;
  }

  const link = `../../${getModelsLocation(
    operation.Security.Type.OutputLocation,
  )}/${sanitizeFileName(sanitizeClassName(operation.Security.Type.Name))}.md`;

  contents.push([
    "`security`",
    `[${sanitizeClass(operation.Security.Type, "", false)}](${link})`,
    ":heavy_check_mark:",
    description,
    "",
  ]);
}

type CSharpParameterDoc = {
  Name: string;
  Type: string;
  Optional: boolean;
  Description: string;
  Example: string;
};

function csharpNullableTypeMarkdown(markdown: string): string {
  const emphasized = markdown.match(/^\*(.*)\*$/);
  return emphasized ? `*${emphasized[1]}?*` : `${markdown}?`;
}

function csharpTypeDisplayName(type: string): string {
  return type.replace(/^(?:global::)?System\.(?:\w+\.)*/, "");
}

// @ts-ignore
function templateTypeMarkdown(params: TemplateTypeMarkdownParams): string {
  return withShortModelReferences(() => typeMarkdown(params));
}

// @ts-ignore
function templateMethodParametersDocsSDKs(operation: Operation): SDKDocType[] {
  return withShortModelReferences(() => methodParametersDocsSDKs(operation));
}

// @ts-ignore
function templateMethodParametersDocs(operation: Operation): string {
  return withShortModelReferences(() => methodParametersDocs(operation));
}

// @ts-ignore
function templateMethodResponseDocsSDKs(operation: Operation): SDKDocType[] {
  return withShortModelReferences(() => methodResponseDocsSDKs(operation));
}

// @ts-ignore
function templateMethodResponseDocs(operation: Operation): string {
  return withShortModelReferences(() => methodResponseDocs(operation));
}

// @ts-ignore
function templateEnumDocs(type: TypeDef): string {
  return withShortModelReferences(() => enumTypeDocs(type));
}

// @ts-ignore
function templateModelSnippet(typeDef: TypeDef): string {
  return withShortModelReferences(() => modelSnippet(typeDef));
}

// @ts-ignore
function templateUnionDocs(typeDef: TypeDef): string {
  return withShortModelReferences(() => unionTypeDocs(typeDef));
}

// @ts-ignore
function templateCSharpObjectFieldDocs(type: TypeDef): string {
  return withShortModelReferences(() => csharpObjectFieldDocs(type));
}

// @ts-ignore
function methodSignatureParameterDocs(
  _operation: Operation,
  _source: GeneratedDocSource,
): CSharpParameterDoc[] | null {
  return null;
}

function getCSharpMethodParameterDocs(
  operation: Operation,
  source: GeneratedDocSource,
): CSharpParameterDoc[] {
  const fields = getMethodParameters(operation);
  const args = getMethodArguments(operation);

  const docs = args.map((arg, i): CSharpParameterDoc => {
    const field: FieldDef | undefined = fields[i];
    const optional = arg.Optional || arg.Default !== "";

    if (!field) {
      const type = `*${csharpTypeDisplayName(arg.Type)}*`;
      return {
        Name: arg.Name,
        Type: arg.Optional ? csharpNullableTypeMarkdown(type) : type,
        Optional: optional,
        Description: arg.Description,
        Example: arg.Name === "serverUrl" ? "http://localhost:8080" : "",
      };
    }

    const type = templateTypeMarkdown({ fieldDef: field, source });
    const comments = templateDocumentationComments(field.Comments);
    let description = comments;
    if (operation.Security && field.Name === operation.Security.Name) {
      description = "The security requirements to use for the request.";
      if (comments) {
        description += "\n\n" + comments;
      }
    } else if (
      !comments &&
      operation.Arguments.Flattening === "none" &&
      operation.Request &&
      field.Name === operation.Request.Field.Name
    ) {
      description = "The request object to use for the request.";
    }

    return {
      Name: arg.Name,
      Type: arg.Optional ? csharpNullableTypeMarkdown(type) : type,
      Optional: optional,
      Description: description,
      Example: formatExamples(field.Type.Examples),
    };
  });

  const accept = acceptHeaderOverride(operation);
  if (accept) {
    docs.splice(firstOptionalArgumentIndex(args), 0, {
      Name: acceptHeaderOverrideParamName(operation),
      Type: `*${accept.EnumName}*`,
      Optional: true,
      Description: ACCEPT_HEADER_OVERLOAD_DESCRIPTION,
      Example: "",
    });
  }

  return docs;
}

function methodParametersDocsSDKs(operation: Operation): SDKDocType[] {
  if (isCsharpV2()) {
    return (
      methodSignatureParameterDocs(operation, GeneratedDocSource.SDKDOCS) ??
      getCSharpMethodParameterDocs(operation, GeneratedDocSource.SDKDOCS)
    ).map((p) => ({
      Name: p.Name,
      Type: p.Type,
      Optional: p.Optional,
      Description: p.Description !== "" ? p.Description : undefined,
      Example: p.Example !== "" ? p.Example : undefined,
    }));
  }

  let contents: SDKDocType[] = [];

  if (operationParametersFlattened(operation)) {
    if (operation.Security) {
      addSecurityParamDocumentationForSDKDocs(contents, operation);
    }

    const parameters = sortMethodParams(operation.Request.Field.Type.Fields);

    for (const parameter of parameters) {
      const description = templateDocumentationComments(parameter.Comments);

      let example = "";
      if (parameter.Type.Examples.length > 0) {
        example = formatExamples(parameter.Type.Examples);
      }

      contents.push({
        Name: `${sanitizeOwnedFieldName(
          parameter.Name,
          operation.Request.Field.Type,
        )}`,
        Type: templateTypeMarkdown({
          fieldDef: parameter,
          source: GeneratedDocSource.SDKDOCS,
        }),
        Optional: parameter.Optional,
        Description: description != "" ? description : undefined,
        Example: example != "" ? example : undefined,
      });
    }
  } else {
    if (operation.Request) {
      let reqType: string;
      if (operation.Request.Field.Type.Name == "") {
        reqType = templateTypeMarkdown({
          fieldDef: operation.Request.Field,
          source: GeneratedDocSource.SDKDOCS,
        });
      } else {
        const link = `../../${getModelsLocation(
          operation.Request.Field.Type.OutputLocation,
        )}/${sDKDocsFileFunc(
          sanitizeClassName(operation.Request.Field.Type.Name),
        )}.md`;
        reqType = `[${sanitizeType(operation.Request.Field.Type)}](${link})`;
      }
      contents.push({
        Name: "request",
        Type: reqType,
        Optional: false,
        Description: "The request object to use for the request.",
      });
    }

    if (operation.Security) {
      addSecurityParamDocumentationForSDKDocs(contents, operation);
    }
  }

  const accept = acceptHeaderOverride(operation);
  if (accept) {
    const optionalArgs = optionalMethodArgumentDocNames(operation);
    const firstOptional = contents.findIndex(
      (p) => p.Optional || optionalArgs.has(p.Name),
    );
    contents.splice(firstOptional < 0 ? contents.length : firstOptional, 0, {
      Name: acceptHeaderOverrideParamName(operation),
      Type: accept.EnumName,
      Optional: true,
      Description: ACCEPT_HEADER_OVERLOAD_DESCRIPTION,
    });
  }

  if (operation.Servers) {
    contents.push({
      Name: "serverURL",
      Type: `string`,
      Optional: true,
      Description: "An optional server URL to use.",
      Example: "http://localhost:8080",
    });
  }

  return contents;
}

function methodParametersDocs(operation: Operation): string {
  if (isCsharpV2()) {
    const params =
      methodSignatureParameterDocs(operation, GeneratedDocSource.README) ??
      getCSharpMethodParameterDocs(operation, GeneratedDocSource.README);
    if (params.length === 0) {
      return "";
    }
    const withExamples = params.some((p) => p.Example !== "");
    return createMarkdownTable([
      [
        "Parameter",
        "Type",
        "Required",
        "Description",
        ...(withExamples ? ["Example"] : []),
      ],
      ...params.map((p) => [
        `\`${p.Name}\``,
        p.Type,
        p.Optional ? ":heavy_minus_sign:" : ":heavy_check_mark:",
        p.Description || "N/A",
        ...(withExamples ? [p.Example] : []),
      ]),
    ]);
  }

  let contents: string[][] = [
    ["Parameter", "Type", "Required", "Description", "Example"],
  ];

  let validExamplesAdded = false;

  if (operationParametersFlattened(operation)) {
    if (operation.Security) {
      addCSharpSecurityParamDocumentation(contents, operation);
    }

    const parameters = sortMethodParams(operation.Request.Field.Type.Fields);

    for (const parameter of parameters) {
      const comments = templateDocumentationComments(parameter.Comments);

      let description = comments || "N/A";

      let example = "";

      if (parameter.Type.Examples.length > 0) {
        example = formatExamples(parameter.Type.Examples);
        validExamplesAdded = true;
      }

      contents.push([
        `\`${sanitizeOwnedFieldName(
          parameter.Name,
          operation.Request.Field.Type,
        )}\``,
        templateTypeMarkdown({
          fieldDef: parameter,
        }),
        parameter.Optional ? ":heavy_minus_sign:" : ":heavy_check_mark:",
        description,
        example,
      ]);
    }
  } else {
    if (operation.Request) {
      contents.push([
        "`request`",
        templateTypeMarkdown({
          fieldDef: operation.Request.Field,
        }),
        ":heavy_check_mark:",
        "The request object to use for the request.",
        "",
      ]);
    }

    if (operation.Security) {
      addCSharpSecurityParamDocumentation(contents, operation);
    }
  }

  const accept = acceptHeaderOverride(operation);
  if (accept) {
    const optionalArgs = optionalMethodArgumentDocNames(operation);
    const firstOptional = contents.findIndex(
      (row, i) =>
        i > 0 &&
        (row[2] === ":heavy_minus_sign:" ||
          optionalArgs.has(row[0].slice(1, -1))),
    );
    contents.splice(firstOptional < 0 ? contents.length : firstOptional, 0, [
      `\`${acceptHeaderOverrideParamName(operation)}\``,
      `*${accept.EnumName}*`,
      ":heavy_minus_sign:",
      ACCEPT_HEADER_OVERLOAD_DESCRIPTION,
      "",
    ]);
  }

  if (operation.Servers) {
    contents.push([
      "`serverURL`",
      `*string*`,
      ":heavy_minus_sign:",
      "An optional server URL to use.",
      "http://localhost:8080",
    ]);
  }

  if (!validExamplesAdded) {
    contents = contents.map((row) => {
      row.pop();
      return row;
    });
  }

  if (contents.length == 1) {
    return "";
  }

  return createMarkdownTable(contents);
}

registerTemplateFunc(
  "templateMethodParametersDocs",
  templateMethodParametersDocs,
);

function methodResponseDocsSDKs(operation: Operation): SDKDocType[] {
  const link = `../../${getModelsLocation(
    operation.Response.Type.OutputLocation,
  )}/${sDKDocsFileFunc(sanitizeClassName(operation.Response.Type.Name))}.md`;

  let contents: SDKDocType[] = [
    {
      Name: "",
      Type: `[${sanitizeType(operation.Response.Type)}](${link})`,
      Optional: false,
    },
  ];

  return contents;
}

function methodResponseDocs(operation: Operation): string {
  if (!operation.Response.Type) {
    return "";
  }

  const link = `../../${getModelsLocation(
    operation.Response.Type.OutputLocation,
  )}/${sanitizeFileName(sanitizeClassName(operation.Response.Type.Name))}.md`;

  return `**[${sanitizeType(operation.Response.Type)}](${link})**`;
}
registerTemplateFunc("templateMethodResponseDocs", templateMethodResponseDocs);

function typeMarkdown({
  fieldDef,
  docsRoot = "../..",
  source = GeneratedDocSource.README,
  owner,
}: TemplateTypeMarkdownParams): string {
  const markdown = templateUndeclaredTypeMarkdown(fieldDef, docsRoot, source);
  if (!isCsharpV2() || !owner) {
    return markdown;
  }
  if (needsOptionalNullableWrapper(fieldDef, owner)) {
    return `OptionalNullable\<${csharpNullableTypeMarkdown(markdown)}>`;
  }

  const optionalOrContentType =
    fieldDef.Optional || fieldDef.Name === "ContentType";
  const optional =
    owner.Type.toString() === "error"
      ? optionalOrContentType || fieldDef.Nullable
      : fieldDef.Nullable || (!fieldDef.Const && optionalOrContentType);
  const declared = templateFieldType(
    fieldDef,
    optional,
    owner.OutputLocation,
    owner,
  );
  return declared.endsWith("?")
    ? csharpNullableTypeMarkdown(markdown)
    : markdown;
}

function templateUndeclaredTypeMarkdown(
  fieldDef: FieldDef,
  docsRoot: string,
  source: GeneratedDocSource,
): string {
  if (
    isCsharpV2() &&
    fieldDef.IsAdditionalProperties &&
    fieldDef.Type.ItemType?.Type.toString() === "any"
  ) {
    return `Dictionary\<String, *JsonElement*>`;
  }
  let itemMarkdown = "";
  if (fieldDef.Type.ItemType != undefined) {
    itemMarkdown = templateTypeMarkdown({
      fieldDef: typeDefToFieldDef(
        fieldDef.Type.ItemType,
        undefined,
        undefined,
        fieldDef.Type.ContainsNull,
      ),
      docsRoot: docsRoot,
      source: source,
    });
    if (isCsharpV2() && fieldDef.Type.ContainsNull) {
      itemMarkdown = csharpNullableTypeMarkdown(itemMarkdown);
    }
  }

  switch (fieldDef.Type.Type.toString()) {
    case "class":
    case "enum":
    case "union": {
      const filename = classDocsFileName(fieldDef.Type.Name, source);
      const modelDir = getModelsLocation(fieldDef.Type.OutputLocation);
      const dir = `${docsRoot}/${modelDir}`.replace(/\/+$/, "");
      const link = `${dir}/${filename}`;

      return `[${sanitizeType(fieldDef.Type)}](${link})`;
    }
    case "array":
      return `List\<${itemMarkdown}>`;
    case "map":
      return `Dictionary\<String, ${itemMarkdown}>`;
    case "date-time": {
      return `[DateTime](https://learn.microsoft.com/en-us/dotnet/api/system.datetime?view=net-5.0)`;
    }
    case "date": {
      if (useNodatime()) {
        return `[LocalDate](https://nodatime.org/3.1.x/api/NodaTime.LocalDate.html)`;
      } else {
        return `[DateOnly](https://learn.microsoft.com/en-us/dotnet/api/system.dateonly?view=net-6.0)`;
      }
    }
    case "response":
      return `[HttpResponseMessage](https://learn.microsoft.com/en-us/dotnet/api/system.net.http.httpresponsemessage?view=net-5.0)`;
    default:
      return `*${csharpTypeDisplayName(sanitizeType(fieldDef.Type))}*`;
  }
}

function enumTypeDocs(type: TypeDef): string {
  const contents: string[][] = [["Name", "Value"]];

  let enumNames = getEnumNames(type);

  type.Enum.Values.forEach((value, index) => {
    contents.push(["`" + enumNames[index] + "`", value]);
  });

  return createMarkdownTable(contents);
}

registerTemplateFunc("templateEnumDocs", templateEnumDocs);

function modelSnippet(typeDef: TypeDef): string {
  if (typeDef.Type.toString() !== "enum") {
    return "";
  }

  const enumNames = getEnumNames(typeDef);
  if (enumNames.length === 0) {
    return "";
  }

  const isOpen = typeDef.Enum?.Open;
  const isString = typeDef.Enum?.Type.Type.toString() === "string";
  const modelsNs = getModelNamespace(typeDef.OutputLocation);
  const className = isCsharpV2()
    ? `global::${modelsNs}.${sanitizeClassName(typeDef.Name)}`
    : sanitizeClassName(typeDef.Name);
  const imports = isCsharpV2() ? "" : `using ${modelsNs};\n\n`;

  let code = `${imports}var value = ${className}.${enumNames[0]};`;
  if (isOpen) {
    const exampleValue = isString ? '"custom_value"' : "999";
    code += `\n\n// Open enum: use .Of() to create instances from custom ${
      isString ? "string" : "integer"
    } values`;
    code += `\nvar custom = ${className}.Of(${exampleValue});`;
  }

  return code;
}

registerTemplateFunc("templateModelSnippet", templateModelSnippet);

// @ts-ignore
function templateOptionalSymbol() {
  return "";
}

function templateCSharpUnionFactoryDocs(typeDef: TypeDef): string {
  const className = sanitizeClassName(typeDef.Name);
  const payloadSuffix = isUnionOfErrors(typeDef) ? "Payload" : "";

  const members = typeDef.Discriminator
    ? typeDef.Discriminator.Mapping.map((m) => ({
        Heading: getDiscriminatorDisplayName(m),
        Name: m.Name,
        Type: m.Type,
      }))
    : typeDef.AssociatedTypes.map((t) => ({
        Heading: sanitizeUnionTypeName(t),
        Name: sanitizeUnionTypeName(t),
        Type: t,
      }));

  const factories = members.map((m) => {
    const factory = `Create${sanitizeClassName(m.Name)}`;
    const paramType =
      sanitizeType(m.Type, false, m.Type.OutputLocation) + payloadSuffix;
    const paramName = sanitizePrivateClassName(m.Name) + payloadSuffix;
    return `### ${sanitizeClassName(m.Heading)}

\`\`\`csharp
public static ${className} ${factory}(${paramType} ${paramName})
\`\`\`
`;
  });

  return [
    `Create a \`${className}\` with one of these factory methods (signatures, not runnable examples):\n`,
    ...factories,
  ].join("\n");
}

function unionTypeDocs(typeDef: TypeDef): string {
  if (isCsharpV2()) {
    return templateCSharpUnionFactoryDocs(typeDef);
  }

  const className = sanitizeClassName(typeDef.Name);

  function templateUnionOption(typeName: string): string {
    const optionName = sanitizeClassName(typeName);
    return `### ${optionName}

\`\`\`csharp
${className}.Create${optionName}(/* values here */);
\`\`\`
`;
  }

  const options = typeDef.Discriminator
    ? typeDef.Discriminator.Mapping.map((m) =>
        templateUnionOption(getDiscriminatorDisplayName(m)),
      )
    : typeDef.AssociatedTypes.map((subType) =>
        templateUnionOption(sanitizeUnionTypeName(subType)),
      );

  return options.join("\n");
}

registerTemplateFunc("templateUnionDocs", templateUnionDocs);

const csharpOptionalNullableNote =
  "`OptionalNullable<T>` fields have three states: absent (the default, `OptionalNullable<T>.Absent`, omitted from the JSON), explicit `null` (sent as JSON `null`, also what assigning `null` does) or a value. Read them with `.ValueOrDefault`, or check `.IsSet` and `.IsNull`.";

function csharpObjectFieldDocs(type: TypeDef): string {
  const table = templateObjectFieldDocs(type);
  if (!isCsharpV2() || type.Fields.length === 0) {
    return table;
  }

  const sections = [table];
  if (type.Type.toString() === "error") {
    const className = sanitizeClassName(type.Name);
    const example =
      type.Fields.find((f) => {
        const json = getJsonAnnotation(f);
        return json !== undefined && !json.Ignore;
      }) ?? type.Fields[0];
    const field = sanitizeField(example, type);
    sections.unshift(
      `These are the fields of \`${className}Payload\`, which \`${className}\` exposes as its \`Payload\` property, for example \`error.Payload.${field}\`.`,
    );
  }
  if (type.Fields.some((f) => needsOptionalNullableWrapper(f, type))) {
    sections.push(csharpOptionalNullableNote);
  }
  return sections.join("\n\n");
}

unregisterTemplateFunc("templateObjectFieldDocs");
registerTemplateFunc("templateObjectFieldDocs", templateCSharpObjectFieldDocs);

const commonTemplateErrorsTable = templateErrorsTable;
unregisterTemplateFunc("templateErrorsTable");
registerTemplateFunc(
  "templateErrorsTable",
  (operation: Operation, header?: string, uniformCellWidth?: boolean) =>
    withShortModelReferences(() =>
      commonTemplateErrorsTable(operation, header, uniformCellWidth),
    ),
);

// @ts-ignore
function templateGlobalType(field: FieldDef): string {
  return csharpTypeDisplayName(sanitizeType(field.Type));
}
unregisterTemplateFunc("templateGlobalType");
registerTemplateFunc("templateGlobalType", templateGlobalType);

const commonTemplateGlobalsTable = templateGlobalsTable;
unregisterTemplateFunc("templateGlobalsTable");
registerTemplateFunc("templateGlobalsTable", () =>
  withShortModelReferences(() => commonTemplateGlobalsTable()),
);

const commonTemplateReadmeGlobalValue = templateReadmeGlobalValue;
unregisterTemplateFunc("templateReadmeGlobalValue");
registerTemplateFunc("templateReadmeGlobalValue", (fieldDef: FieldDef) =>
  withShortModelReferences(() => commonTemplateReadmeGlobalValue(fieldDef)),
);
