//https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/keywords/
// @ts-ignore
const cSharpReservedKeywords = [
  "abstract",
  "as",
  "base",
  "bool",
  "break",
  "byte",
  "case",
  "catch",
  "char",
  "checked",
  "class",
  "const",
  "continue",
  "decimal",
  "default",
  "delegate",
  "do",
  "double",
  "else",
  "enum",
  "event",
  "explicit",
  "extern",
  "false",
  "finally",
  "fixed",
  "float",
  "for",
  "foreach",
  "goto",
  "if",
  "implicit",
  "in",
  "int",
  "interface",
  "internal",
  "is",
  "lock",
  "long",
  "namespace",
  "new",
  "null",
  "object",
  "operator",
  "out",
  "override",
  "params",
  "private",
  "protected",
  "public",
  "readonly",
  "ref",
  "return",
  "sbyte",
  "sealed",
  "short",
  "sizeof",
  "stackalloc",
  "static",
  "string",
  "struct",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "uint",
  "ulong",
  "unchecked",
  "unsafe",
  "ushort",
  "using",
  "virtual",
  "void",
  "volatile",
  "while",
  "add",
  "and",
  "alias",
  "ascending",
  "args",
  "async",
  "await",
  "by",
  "descending",
  "dynamic",
  "equals",
  "file",
  "from",
  "get",
  "global",
  "group",
  "init",
  "into",
  "join",
  "let",
  "managed",
  "nameof",
  "nint",
  "not",
  "notnull",
  "nuint",
  "on",
  "or",
  "orderby",
  "partial",
  "record",
  "remove",
  "required",
  "scoped",
  "select",
  "set",
  "unmanaged",
  "value",
  "var",
  "when",
  "where",
  "with",
  "yield",
  // reserved for our serialization/deserialization methods
  "BuildHttpRequestMessage",
];

const cSharpObjectMemberNames = [
  "Equals",
  "GetHashCode",
  "GetType",
  "MemberwiseClone",
  "ReferenceEquals",
  "ToString",
];

const cSharpSDKConfigMemberNames = [
  ...cSharpObjectMemberNames,
  "Clone",
  "Create",
  "Timeout",
];

const cSharpV2SDKParamNames = ["timeout"];

const cSharpOpenEnumMemberNames = [
  ...cSharpObjectMemberNames,
  "IsKnown",
  "Of",
  "Value",
  "Values",
];

const cSharpAllowedXMLInlineTags = [
  "see",
  "paramref",
  "b",
  "i",
  "u",
  "br/",
  "a",
  "para",
  "list",
  "listheader",
  "term",
  "description",
  "item",
  "c",
  "code",
  "example",
];

// @ts-ignore
function getSDKReservedKeywords() {
  // TODO: implement reservedNamespaces instead
  return [
    getScopeNamespace("shared"),
    getScopeNamespace("operations"),
    getScopeNamespace("hooks"),
    "utils",
    "url",
  ];
}

// @ts-ignore
function sanitizeItemType(
  typeDef: TypeDef,
  usageLocation: string,
  containingClass: string,
  isUsage: boolean,
) {
  return sanitizeType(
    typeDef.ItemType,
    typeDef.ContainsNull,
    usageLocation,
    containingClass,
    isUsage,
  );
}

// @ts-ignore
function sanitizeSDKAccess(sdk: SDK): string {
  const group = sdk.Group;

  if (!group) {
    return "";
  }

  let formattedName = "";
  if (group.includes(".") && ".".repeat(group.length) !== group) {
    const pieces = group.split(".");
    formattedName = sanitizeFieldName(pieces[0]);
    for (const i of pieces.slice(1)) {
      formattedName += "." + sanitizeFieldName(i);
    }
  } else {
    formattedName = sanitizeFieldName(group);
  }

  if (formattedName != "") {
    formattedName = `.${formattedName}`;
  }

  return formattedName;
}

registerTemplateFunc("sanitizeSDKAccess", sanitizeSDKAccess);

// @ts-ignore
function getUnionTypeName(className: string, outputLocation: string): string {
  let suffixes = ["Type", "Union", "OneOf"];

  const allTypes = getAllTypes();

  var findBestName = undefined;
  findBestName = (suffix: string): string => {
    if (suffixes.length == 0) {
      throw new Error(
        "Unable to find a suitable union type name. Contact Speakeasy for support.",
      );
    }

    const newSuffix = suffixes.shift();
    let unionTypeName = `${className}${newSuffix}${suffix}`;

    const foundConflict = allTypes.find((type) => {
      if (type.OutputLocation != outputLocation) {
        return false;
      }

      const otherClassName = sanitizeClassName(type.Name);

      if (otherClassName != unionTypeName) {
        return false;
      }

      return true;
    });

    if (foundConflict) {
      return findBestName(newSuffix);
    }

    return unionTypeName;
  };

  return findBestName("");
}

registerTemplateFunc("getUnionTypeName", getUnionTypeName);

// @ts-ignore
function sanitizeClassName(name: string, isInterface?: boolean): string {
  name = sanitizeName(name);
  name = caser().ToPascal(name);

  if (isInterface) {
    name = `I${name}`;
  }

  return name;
}

registerTemplateFunc("sanitizeClassName", sanitizeClassName);

// @ts-ignore
function sanitizeSDKName(name: string): string {
  name = sanitizeName(name);
  name = caser().ToPascal(name);

  if (name == getSDKNamespace() || getSDKReservedKeywords().includes(name)) {
    name = `${name}SDK`;
  }

  return name;
}

registerTemplateFunc("sanitizeSDKName", sanitizeSDKName);

// @ts-ignore
function sanitizeMethodName(operation: Operation, isAsync?: boolean): string {
  let id = operation.GetID();
  if (isAsync) {
    id = `${id}Async`;
  }

  return caser().ToPascal(sanitizeName(id));
}

registerTemplateFunc("sanitizeMethodName", sanitizeMethodName);

function truncateName(
  name: string,
  maxLength: number,
  separator: string = "_",
): string {
  if (name.length <= maxLength) return name;
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
  }
  const hashStr = Math.abs(hash).toString(16).padStart(8, "0").substring(0, 8);
  const suffixLen = separator.length + 8;
  return name.substring(0, maxLength - suffixLen) + separator + hashStr;
}

// @ts-ignore
function sanitizeFileName(name: string): string {
  name = sanitizeName(name);
  name = caser().ToPascal(name);

  name = truncateName(name, 250);

  return name;
}

registerTemplateFunc("sanitizeFileName", sanitizeFileName);

// @ts-ignore
function sanitizeOutputLocation(outputLocation: string): string {
  if (!outputLocation) return outputLocation;
  return outputLocation
    .split("/")
    .map((segment) => caser().ToPascal(sanitizeName(segment)))
    .join("/");
}

// @ts-ignore
function sanitizeFieldName(name: string, className: string = ""): string {
  name = sanitizeName(name);
  name = caser().ToPascal(name);

  if (isCsharpV2() && cSharpObjectMemberNames.includes(name)) {
    name = `${name}Value`;
  }

  if (className == name) {
    name = `${name}Value`;
  }

  return name;
}

registerTemplateFunc("sanitizeFieldName", sanitizeFieldName);

// @ts-ignore
function sanitizeSDKConfigFieldName(name: string): string {
  const fieldName = sanitizeClassName(name);
  if (!isCsharpV2() || !cSharpSDKConfigMemberNames.includes(fieldName)) {
    return sanitizeFieldName(name);
  }

  const fields = context.Global.AST.MainSDK.Globals?.Fields ?? [];
  const occupied = new Set(
    fields.map((field) => sanitizeClassName(field.Name)),
  );
  const allocated = new Map<string, string>();

  for (const original of fields.map((field) => field.Name).sort()) {
    const sanitized = sanitizeClassName(original);
    if (!cSharpSDKConfigMemberNames.includes(sanitized)) continue;

    const baseName = `${sanitized}Value`;
    let candidate = baseName;
    let suffix = 2;
    while (occupied.has(candidate)) {
      candidate = `${baseName}${suffix++}`;
    }
    occupied.add(candidate);
    allocated.set(original, candidate);
  }

  return allocated.get(name) ?? `${fieldName}Value`;
}

registerTemplateFunc("sanitizeSDKConfigFieldName", sanitizeSDKConfigFieldName);

// @ts-ignore
function sanitizeSDKConfigFieldType(typeDef: TypeDef): string {
  if (typeDef.IsCustomType()) {
    return `${sanitizeClass(typeDef, "", true)}?`;
  }

  return sanitizeType(typeDef, true, "");
}

registerTemplateFunc("sanitizeSDKConfigFieldType", sanitizeSDKConfigFieldType);

// @ts-ignore
function sanitizeField(field: FieldDef, parent?: TypeDef): string {
  return sanitizeFieldName(field.Name, sanitizeClassName(parent?.Name ?? ""));
}

registerTemplateFunc("sanitizeField", sanitizeField);

// @ts-ignore
function sanitizeOwnedFieldName(name: string, owner?: TypeDef): string {
  return sanitizeFieldName(
    name,
    isCsharpV2() ? sanitizeClassName(owner?.Name ?? "") : "",
  );
}

registerTemplateFunc("sanitizeOwnedFieldName", sanitizeOwnedFieldName);

// @ts-ignore
function sanitizeUnionVariantFieldName(
  variant: TypeDef,
  union: TypeDef,
): string {
  const name = sanitizeUnionTypeName(variant);
  if (!isUnionOfErrors(union)) {
    return sanitizeOwnedFieldName(name, union);
  }

  const fieldName = `${sanitizeFieldName(name)}Payload`;
  return isCsharpV2() && fieldName == sanitizeClassName(union.Name)
    ? `${fieldName}Value`
    : fieldName;
}

registerTemplateFunc(
  "sanitizeUnionVariantFieldName",
  sanitizeUnionVariantFieldName,
);

// @ts-ignore
function sanitizePrivateFieldName(name: string): string {
  name = sanitizeName(name);
  name = caser().ToCamel(name);

  return name;
}

registerTemplateFunc("sanitizePrivateFieldName", sanitizePrivateFieldName);

function sanitizeWireParamName(name: string): string {
  name = sanitizePrivateFieldName(name);

  if (cSharpReservedKeywords.includes(name)) {
    name = `${name}P`;
  }

  return name;
}

function allocateV2SDKParamName(name: string, siblings: string[]): string {
  if (!isCsharpV2() || !cSharpV2SDKParamNames.includes(name)) {
    return name;
  }

  const occupied = new Set(siblings.map(sanitizeWireParamName));
  let candidate = `${name}Param`;
  for (let i = 2; occupied.has(candidate); i++) {
    candidate = `${name}Param${i}`;
  }
  return candidate;
}

// @ts-ignore
function sanitizeMethodParamName(name: string, op?: Operation): string {
  const sanitized = sanitizeWireParamName(name);
  if (!op) {
    return sanitized;
  }

  return allocateV2SDKParamName(
    sanitized,
    getMethodParameters(op).map((field) => field.Name),
  );
}

registerTemplateFunc("sanitizeMethodParamName", sanitizeMethodParamName);

// @ts-ignore
function sanitizeSDKParamName(name: string): string {
  const sdk = context.Global.AST.MainSDK;
  return allocateV2SDKParamName(sanitizeWireParamName(name), [
    ...(sdk.Globals?.Fields ?? []).map((field) => field.Name),
    ...(sdk.Servers?.GetVariables() ?? []).map((variable) => variable.Name),
  ]);
}

registerTemplateFunc("sanitizeSDKParamName", sanitizeSDKParamName);

// @ts-ignore
function sanitizeSDKArgumentName(name: string): string {
  return isCsharpV2()
    ? sanitizeSDKParamName(name)
    : sanitizePrivateFieldName(name);
}

registerTemplateFunc("sanitizeSDKArgumentName", sanitizeSDKArgumentName);

// @ts-ignore
function sanitizeType(
  typeDef: TypeDef,
  optional: boolean = false,
  usageLocation: string = "",
  containingClass: string = "",
  isUsage: boolean = false,
): string {
  const typeName = sanitizeTypeName(
    typeDef,
    usageLocation,
    containingClass,
    isUsage,
  );

  return `${typeName}${optional ? "?" : ""}`;
}

registerTemplateFunc("sanitizeType", sanitizeType);

// @ts-ignore
function sanitizeTypeName(
  typeDef: TypeDef,
  usageLocation: string,
  containingClass: string,
  isUsage: boolean = false,
): string {
  switch (typeDef.Type.toString()) {
    case "enum":
    case "error":
    case "class":
    case "union":
      return sanitizeClass(
        typeDef,
        usageLocation,
        false,
        isUsage,
        containingClass,
      );
    case "string":
      return "string";
    case "date":
      if (useNodatime()) {
        addUsageImport("NodaTime");
        return isCsharpV2() && !csharpV2ShortModelReferences
          ? "global::NodaTime.LocalDate"
          : "LocalDate";
      } else {
        addUsageImport("System");
        return systemType("DateOnly");
      }
    case "date-time":
      return systemType("DateTime");
    case "event-stream":
      if (isCsharpV2()) {
        addUsageImport("System.Collections.Generic");
        return `IAsyncEnumerable<${sanitizeItemType(
          typeDef,
          usageLocation,
          containingClass,
          isUsage,
        )}>`;
      }

      addUsageImport("Utils.Sse", true);
      return `EventStream<${sanitizeItemType(
        typeDef,
        usageLocation,
        containingClass,
        isUsage,
      )}>`;
    case "integer":
      return "long";
    case "int32":
      return "int";
    case "bigint":
      addUsageImport("System.Numerics");
      return systemType("Numerics.BigInteger");
    case "number":
      return "double";
    case "float32":
      return "float";
    case "decimal":
      return "decimal";
    case "boolean":
      return "bool";
    case "bytes":
      return "byte[]";
    case "map":
      addUsageImport("System.Collections.Generic");
      return `Dictionary<string, ${sanitizeItemType(
        typeDef,
        usageLocation,
        containingClass,
        isUsage,
      )}>`;
    case "array":
      addUsageImport("System.Collections.Generic");
      return `List<${sanitizeItemType(
        typeDef,
        usageLocation,
        containingClass,
        isUsage,
      )}>`;
    case "any":
      // "dynamic" would work _better_ for end-users because properties can be accessed
      // easily, but "dynamic" is harder to serialize than "object"
      return "object";
    case "response":
      return systemType("Net.Http.HttpResponseMessage");
    case "request":
      return systemType("Net.Http.HttpRequestMessage");
    default:
      throw new Error(`Unknown type: ${typeDef.Type.toString()}`);
  }
}

// @ts-ignore
function templateStatusCodeCheck(
  varName: string,
  statusCodes: string[],
  inverted: boolean = false,
): string {
  if (statusCodes.length === 0) {
    return inverted ? "true" : "false";
  }

  statusCodes = sanitizeStatusCodes(
    statusCodes.filter((code) => code !== "default"),
  );

  const checks: string[] = [];
  let reduce = statusCodes.length > 1;
  for (const statusCode of statusCodes) {
    if (statusCode.toUpperCase().includes("X")) {
      const codeRange = parseInt(statusCode[0], 10);
      const lower = `${codeRange}00`;
      const upper = `${codeRange + 1}00`;

      checks.push(
        inverted
          ? `(${varName} < ${lower} || ${varName} >= ${upper})`
          : `${varName} >= ${lower} && ${varName} < ${upper}`,
      );
      reduce = false;
    } else {
      checks.push(`${varName} ${inverted ? "!=" : "=="} ${statusCode}`);
    }
  }

  if (reduce) {
    return `${inverted ? "!" : ""}new List<int>{${statusCodes.join(
      ", ",
    )}}.Contains(${varName})`;
  }

  return checks.join(` ${inverted ? "&&" : "||"} `);
}

registerTemplateFunc("templateStatusCodeCheck", templateStatusCodeCheck);

// @ts-ignore
function getEnumName(value: string): string {
  let name = value.trim();

  if (name === "") {
    name = "Unknown";
  }

  name = sanitizeName(name);
  name = caser().ToPascal(name);
  if (/^[0-9]/.test(name)) {
    name = caser().ToPascal(sanitizeName(name));
  }
  return name;
}

registerTemplateFunc("getEnumName", getEnumName);

// @ts-ignore
function getEnumNamesFromValues(values: string[]): string[] {
  if (!values) return [];
  return disambiguateEnumNames(values, getEnumName).map((name) =>
    sanitizeClassName(name),
  );
}

function disambiguateEnumNames(
  values: string[],
  deriveName: (value: string) => string,
): string[] {
  const baseNames = values.map(deriveName);
  const counts = new Map<string, number>();
  for (const name of baseNames) {
    counts.set(name, (counts.get(name) || 0) + 1);
  }

  const used = new Set(baseNames.filter((name) => counts.get(name) === 1));
  return values.map((value, i) => {
    let name = baseNames[i];
    if (counts.get(name) > 1) {
      const candidate = `${name}${caser().ToPascal(getCasing(value))}`;
      name = candidate;
      for (let suffix = 1; used.has(name); suffix++) {
        name = `${candidate}${suffix}`;
      }
      used.add(name);
    }
    return name;
  });
}

registerTemplateFunc("getEnumNamesFromValues", getEnumNamesFromValues);

// @ts-ignore
function sanitizeClass(
  typeDef: TypeDef,
  _usageLocation: string = "",
  definition: boolean = false, // set to true to use fully qualified namespace
  isUsage: boolean = false,
  containingClass: string = "",
  suffix: string = "",
): string {
  let className = sanitizeClassName(typeDef.Name);
  if (suffix) {
    className += sanitizeClassName(suffix);
  }

  if (isCsharpV2() && !csharpV2ShortModelReferences) {
    return `global::${csharpV2ModelNamespace(typeDef)}.${className}`;
  }

  if (definition) {
    return `${getModelNamespace(typeDef.OutputLocation, true)}.${className}`;
  }

  if (
    !typeDef.Truncated &&
    (className == containingClass ||
      doesTypeConflict(className, typeDef.OutputLocation))
  ) {
    const useFQN =
      isUsage || usingGlobalImports() || hasNamespaceConflict() || isCsharpV2();
    return `${getModelNamespace(typeDef.OutputLocation, useFQN)}.${className}`;
  }

  if (isShadowedByErrorPayload(className, typeDef)) {
    return `${getModelNamespace(typeDef.OutputLocation, true)}.${className}`;
  }

  addUsageImportForType(typeDef);
  return className;
}

registerTemplateFunc("sanitizeClass", sanitizeClass);

// C# v1 error files declare <Error>Payload next to the error class; a model of
// the same name in another namespace binds to it, or is ambiguous, in files
// that share or import the errors namespace.
const fileScopes = new Map<
  string,
  { namespace: string; imports: Set<string> }
>();

function recordFileScope(namespace: string, imports: Set<string>) {
  if (!isCsharpV2() && context.OutFile) {
    fileScopes.set(context.OutFile, { namespace, imports: new Set(imports) });
  }
}

function isShadowedInFile(
  typeNamespace: string,
  otherNamespace: string,
): boolean {
  const scope = fileScopes.get(context.OutFile || "");
  if (!scope || scope.namespace == typeNamespace) {
    return false;
  }
  return (
    scope.namespace == otherNamespace ||
    (scope.imports.has(typeNamespace) && scope.imports.has(otherNamespace))
  );
}

interface ModelNamespaces {
  byClassName: Map<string, Set<string>>;
  byErrorPayloadName: Map<string, Set<string>>;
}

let cachedModelNamespaces: ModelNamespaces | undefined;

function modelNamespaces(): ModelNamespaces {
  if (cachedModelNamespaces) {
    return cachedModelNamespaces;
  }
  const index: ModelNamespaces = {
    byClassName: new Map(),
    byErrorPayloadName: new Map(),
  };
  const add = (names: Map<string, Set<string>>, name: string, ns: string) => {
    const namespaces = names.get(name);
    if (namespaces) {
      namespaces.add(ns);
    } else {
      names.set(name, new Set([ns]));
    }
  };
  for (const [outputLocation, models] of sequencedMapEntries(
    context.Global.AST.BucketedTypes,
  )) {
    const ns = getModelNamespace(outputLocation, true);
    for (const [, types] of sequencedMapEntries(models)) {
      for (const t of types) {
        const className = sanitizeClassName(t.Name, false);
        add(index.byClassName, className, ns);
        if (t.Type.toString() == "error") {
          add(index.byErrorPayloadName, `${className}Payload`, ns);
        }
      }
    }
  }
  cachedModelNamespaces = index;
  return index;
}

function isShadowedByAny(
  namespaces: Set<string> | undefined,
  typeNamespace: string,
): boolean {
  for (const ns of namespaces ?? []) {
    if (ns != typeNamespace && isShadowedInFile(typeNamespace, ns)) {
      return true;
    }
  }
  return false;
}

function isShadowedByErrorPayload(
  className: string,
  typeDef: TypeDef,
): boolean {
  if (
    isCsharpV2() ||
    typeDef.Truncated ||
    !className.endsWith("Payload") ||
    !fileScopes.has(context.OutFile || "")
  ) {
    return false;
  }
  return isShadowedByAny(
    modelNamespaces().byErrorPayloadName.get(className),
    getModelNamespace(typeDef.OutputLocation, true),
  );
}

function errorPayloadType(typeDef: TypeDef, typeName: string): string {
  const payloadType = `${typeName}Payload`;
  if (
    isCsharpV2() ||
    typeName.includes(".") ||
    !fileScopes.has(context.OutFile || "")
  ) {
    return payloadType;
  }
  const errorNamespace = getModelNamespace(typeDef.OutputLocation, true);
  const shadowed = isShadowedByAny(
    modelNamespaces().byClassName.get(payloadType),
    errorNamespace,
  );
  return shadowed ? `${errorNamespace}.${payloadType}` : payloadType;
}

// @ts-ignore
function sanitizeXMLAttribute(attribute: string): string {
  return attribute.replace(
    /(\s+\w+)=(["'])(.*?)\2/g,
    (_match, key, quote, value) => {
      const sanitized = value
        .replaceAll(/&/g, "&amp;")
        .replaceAll(/"/g, "&quot;")
        .replaceAll(/'/g, "&apos;")
        .replaceAll(/</g, "&lt;")
        .replaceAll(/>/g, "&gt;");
      return `${key}=${quote}${sanitized}${quote}`;
    },
  );
}

// @ts-ignore
function sanitizeComments(comment: string): string {
  // escape illegal XML characters
  comment = comment
    .replaceAll(/&/g, "&amp;")
    .replaceAll(/</g, "&lt;")
    .replaceAll(/>/g, "&gt;")
    .replace(/&lt;(\/*)(\w+)(.*?)&gt;/g, (_match, slash, tagName, attrs) =>
      cSharpAllowedXMLInlineTags.includes(tagName)
        ? `<${slash}${tagName}${sanitizeXMLAttribute(attrs)}>`
        : `&lt;${slash}${tagName}${attrs}&gt;`,
    );

  // convert markdown links to HTML links
  comment = comment.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, desc, url) => {
    return `<a href="${url}">${desc}</a>`;
  });

  // sanitize whitespace
  comment = comment
    .replaceAll("*/", "* /")
    .replaceAll("\uFEFF", "")
    .replaceAll(/\u00A0/g, " ")
    .replaceAll(/\u200b/g, " ")
    .trim()
    .replaceAll("\r\n", "\n")
    .replaceAll(/<br>/g, "<br/>")
    .replaceAll(/(?<!>)\n/g, "<br/>\n");

  // add missing trailing period
  if (/[\w)]$/.test(comment)) {
    comment += ".";
  }

  return comment;
}

registerTemplateFunc("sanitizeComments", sanitizeComments);

// @ts-ignore
function sanitizeJsonPath(jsonpath: string): string {
  const path = jsonpath
    // Note (alexa): couldn't find a library that correctly parses this expression
    // This is not a long-term solution
    .replaceAll(/\(\@\.length ?- ?1\)/gi, "-1:");
  return path;
}

registerTemplateFunc("sanitizeJsonPath", sanitizeJsonPath);

// @ts-ignore
function sanitizeGlobalSecurityFieldName(fieldName: string): string {
  return sanitizePrivateFieldName(fieldName);
}

// @ts-ignore
function sanitizeSecurityFieldName(fieldName: string): string {
  return sanitizeFieldName(fieldName, "Security");
}

// @ts-ignore
function sanitizeUnionTypeName(typeDef: TypeDef): string {
  if (typeDef.Name) {
    return typeDef.Name;
  }

  switch (typeDef.Type.toString()) {
    case "string":
      return "str";
    case "map":
    case "array":
      return (
        typeDef.Type.toString() +
        "Of" +
        caser().ToPascal(sanitizeUnionTypeName(typeDef.ItemType))
      );
    default:
      return typeDef.Type.toString();
  }
}

registerTemplateFunc("sanitizeUnionTypeName", sanitizeUnionTypeName);

// @ts-ignore
function sanitizePrivateClassName(name: string): string {
  name = sanitizeName(name);
  name = caser().ToGoCamel(name);

  if (
    cSharpReservedKeywords.includes(name) ||
    getSDKReservedKeywords().includes(name)
  ) {
    name = `${name}T`;
  }

  return name;
}

registerTemplateFunc("sanitizePrivateClassName", sanitizePrivateClassName);

// @ts-ignore
function sanitizeUnionCast(typeDef: TypeDef, outputLocation: string): string {
  switch (typeDef.Type.toString()) {
    case "string":
      return "string";
    case "enum":
      return sanitizeClass(typeDef, outputLocation, false);
    default:
      throw new Error(`Unsupported type: ${typeDef.Type.toString()}`);
  }
}

registerTemplateFunc("sanitizeUnionCast", sanitizeUnionCast);

// @ts-ignore
function sanitizeVariableName(name: string): string {
  name = sanitizeName(name);

  name = caser().ToGoCamel(name);

  if (
    cSharpReservedKeywords.includes(name) ||
    getSDKReservedKeywords().includes(name)
  ) {
    name = `${name}Var`;
  }

  return name;
}

registerTemplateFunc("sanitizeVariableName", sanitizeVariableName);

// @ts-ignore
function isReferenceType(typeDef: TypeDef): boolean {
  return [
    "bytes",
    "map",
    "array",
    "object",
    "union",
    "class",
    "string",
  ].includes(typeDef.Type.toString());
}

registerTemplateFunc("isReferenceType", isReferenceType);

// @ts-ignore
function isValueType(typeDef: TypeDef): boolean {
  return !canTypeBeNull(typeDef) && !typeDef.Enum?.Open;
}

// @ts-ignore
function sanitizePackageId(name: string): string {
  if (!context.Global.Config.DisableNamespacePascalCasingApr2024) {
    return name
      .split(".")
      .map((part) => {
        return sanitizeFileName(part);
      })
      .join(".");
  }

  // ValidationRegex for `packageName` used to allow `-`
  return name.replace(/-/g, "_");
}

function sanitizeDotnetVersion(dotnetVersion: string) {
  // "netX.0" -> "X.0.0"
  return dotnetVersion.replace(/^net/, "") + ".0";
}

registerTemplateFunc("sanitizeDotnetVersion", sanitizeDotnetVersion);
