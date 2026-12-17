export {};

// Runtime globals inherited from csharp/includes at runtime but not visible to tsc.

declare global {
  // namespaces.ts
  function getScopePath(scope: string): string;
  function getAccessNamespace(
    outputLocation: string,
    full?: boolean,
    utils?: boolean,
    rootNamespace?: string,
  ): string;
  function getPackageId(): string;
  function getSDKNamespace(): string;
  function getSDKTopLevelFolder(): string;
  function getProjectFilePath(): string;
  function getDefaultHttpClient(): string;
  function getUsageSourceFilePath(sourceDir: string): string;

  // imports.ts
  function addImport(
    imports: Set<string>,
    imp: string,
    local: boolean,
  ): Set<string>;
  function addImportForType(imports: Set<string>, type: TypeDef): Set<string>;
  function templateGlobalImports(imports: Set<string>, indent: number): string;
  function getTypeImports(
    imports: Set<string>,
    typeDef: TypeDef,
    usageLocation: string,
    topLevel: boolean,
    visited?: Record<string, boolean>,
  ): Set<string>;
  function templateImports(imports: Set<string>, indent: number): string;
  function addUsageImport(namespace: string, local?: boolean): string;

  // models.ts
  type CSharpModel = {
    Name: string;
    Type: TypeDef;
    OutputLocation: string;
  };

  // dependencies.ts
  var deps: Record<string, { version: string }>;

  // annotations.ts
  function getFieldAnnotations(fieldDef: FieldDef): Annotation[];
  function templateFieldAnnotation(
    fieldDef: FieldDef,
    annotation: Annotation,
  ): string;
  function templateDeprecationAnnotation(
    comments: CommentDef | null,
    indent: number,
    type: "method" | "field" | "class",
    addLeadingNewLine?: boolean,
  ): string;

  // errors.ts
  function templateDefaultError(full?: boolean): string;
  function schemaValidationLenient(): boolean;

  // compat.ts
  function isNetstandard2(): boolean;
  function requiresNodatime(): boolean;

  // unions.ts
  function hasAnyNullableUnionImplicitConversion(): boolean;

  // dependencies.ts
  function renderDependencies(dependencies: TargetDependency[]): string;

  // responses.ts
  function templateReadAsString(): string;
  function templateErrorUnion(
    typeDef: TypeDef,
    responseFormat: string,
    output: string,
  ): string;
  function templateResponseBuilder(
    subResponse: SubResponse,
    responseFormat: string,
    pagination: boolean,
    responseType: string,
    content?: ResponseBodyContent,
  ): string;
  function templateEmptyResponseBuilder(
    op: Operation,
    responseFormat: string,
    pagination: boolean,
    responseType: string,
  ): string;
  function templateBodyHandler(
    op: Operation,
    subResponse: SubResponse,
    content: ResponseBodyContent,
  ): string;
  function templateEventStreamHandler(
    op: Operation,
    subResponse: SubResponse,
    content: ResponseBodyContent,
  ): string;
  function getResponseUnionName(
    typeDef: TypeDef,
    content: ResponseBodyContent,
  ): string;
  // documentation.ts
  function templateMethodParametersDocsSDKs(operation: Operation): SDKDocType[];
  function templateMethodResponseDocsSDKs(operation: Operation): SDKDocType[];
  function templateTypeMarkdown(params: TemplateTypeMarkdownParams): string;

  // serverusage.ts
  function getServerReadmeContext(): ServerReadmeContext;
  function templateServerVariableSetter(v: ServerVariable): string;

  // enums.ts
  function sanitizeEnumName(name: string): string;

  // sanitization.ts
  function sanitizeFieldName(name: string, className?: string): string;
  function sanitizeOwnedFieldName(name: string, owner?: TypeDef): string;
  function sanitizeUnionVariantFieldName(
    variant: TypeDef,
    union: TypeDef,
  ): string;
  function sanitizeClassName(name: string, isInterface?: boolean): string;
  function sanitizeUnionTypeName(typeDef: TypeDef): string;

  // templating.ts
  function getDataTypeFormat(request: RequestDef): string;
  function canTypeBeNull(typeDef: TypeDef): boolean;
  function canFieldBeNull(field: FieldDef): boolean;
  function getEnumNames(t: TypeDef): string[];
  function bodyVariantOverloadTargets(op: Operation): {
    bodyIndex: number;
    conversions: UnionConversion[];
  };
  interface UnionConversion {
    Member: TypeDef;
    MemberName: string;
    ParamType: string;
    ParamTypeIgnoringNullableReferences: string;
    IsValueType: boolean;
    MutatesArgument: boolean;
    FactoryCall: (arg: string) => string;
  }
  function bodyVariantOverloadConversions(
    body: FieldDef | undefined,
  ): UnionConversion[];
  function getMethodComments(op: Operation): CommentDef | null | undefined;
  function templateMethodOverloads(
    op: Operation,
    owningClassName: string,
    indent: number,
    isDeclaration?: boolean,
    methodComments?: CommentDef | null,
  ): string;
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
  ): string;

  // models.ts (csharp v1, presence-aware serialization)
  function needsOptionalNullableWrapper(fieldDef: FieldDef): boolean;
  function getJsonAnnotation(fieldDef: FieldDef): JSONAnnotation | undefined;

  // annotations.ts (csharp v1)
  function requiredState(
    fieldDef: FieldDef,
  ): "Always" | "AllowNull" | "DisallowNull" | "Default";
  function typeReferencesDeprecated(typeDef: TypeDef | undefined): boolean;

  // sanitization.ts (csharp v1)
  function isValueType(typeDef: TypeDef): boolean;

  // form.ts (csharpv2 v2)
  function templateApplyFormBody(op: Operation): string;
  function jsonTypeInfoRef(typeDef: TypeDef): string;
  function registeredJsonContextType(typeDef: TypeDef): string;
  function csharpTypeForJsonContext(
    typeDef: TypeDef,
    annotateNullableReferenceItems?: boolean,
  ): string;

  // multipart.ts (csharpv2 v2)
  function templateApplyMultipartBody(op: Operation): string;

  // csharp v1 method signatures, documentation and usage
  type MethodArgument = {
    Type: string;
    Name: string;
    Optional: boolean;
    Default: string;
    Description: string;
  };
  type CSharpParameterDoc = {
    Name: string;
    Type: string;
    Optional: boolean;
    Description: string;
    Example: string;
  };
  function sanitizeMethodName(operation: Operation, isAsync?: boolean): string;
  function sanitizeMethodParamName(name: string, op?: Operation): string;
  const OPERATION_TIMEOUT_DESCRIPTION: string;
  function sanitizeSDKName(name: string): string;
  function sanitizeType(
    typeDef: TypeDef,
    optional?: boolean,
    usageLocation?: string,
    containingClass?: string,
  ): string;
  function sanitizeTypeName(
    typeDef: TypeDef,
    usageLocation: string,
    containingClass: string,
  ): string;
  function templateConstName(name: string, prefix: string): string;
  function templateFieldType(
    fieldDef: FieldDef,
    fallbackOptional: boolean,
    usageLocation: string,
    owner: TypeDef,
  ): string;
  function isGlobalParameterField(
    parameter: FieldDef,
    field: FieldDef,
  ): boolean;
  function extractParamDescription(
    comments: CommentDef | null | undefined,
    fallbackDescription?: string,
  ): string;
  function getFieldFallbackDescription(
    fieldDef: FieldDef,
    usageLocation: string,
  ): string;
  function hasMethodBodyDefault(field: FieldDef): boolean;
  function isDefaultedGlobalParameter(field: FieldDef): boolean;
  function templateMethodParamDefaultFallback(field: FieldDef): string;
  function getMethodArguments(operation: Operation): MethodArgument[];
  function templateArgumentNullCheck(name: string): string;
  function templateMethodSignature(
    op: Operation,
    owningClassName: string,
    indent: number,
    args: MethodArgument[],
    nonNullParamNames: string[],
    modifiers: string,
  ): string;
  function templateMethodDefinition(
    op: Operation,
    owningClassName: string,
    indent: number,
    isDeclaration?: boolean,
  ): string;
  function templateMethodArgumentsNullCheck(
    operation: Operation,
    indent: number,
  ): string;
  function getInternalMethodName(op: Operation): string;
  function getInternalMethodArguments(op: Operation): MethodArgument[];

  // acceptheader.ts (csharp v1)
  type AcceptHeaderOverride = {
    EnumName: string;
    Namespace: string;
    MethodName: string;
    Choices: { Name: string; Value: string }[];
  };
  const ACCEPT_HEADER_OVERRIDE_DESCRIPTION: string;
  function acceptHeaderOverride(op: Operation): AcceptHeaderOverride | null;
  function acceptHeaderEnumReference(accept: AcceptHeaderOverride): string;
  function acceptHeaderOverrideParamName(op: Operation): string;
  function templateAcceptHeaderOverrideUsage(
    op: Operation,
    contentType: string,
  ): string;
  function getAcceptHeaderEnumJobs(modelsRoot: string): Job[];
  function templateCommentElement(
    tag: "summary" | "remarks" | "param" | "exception" | "returns",
    attribute: string | null,
    description: string,
    indent: number,
  ): string;
  function configureAwait(): string;
  function systemType(name: string): string;
  function csharpNullableTypeMarkdown(markdown: string): string;
  function csharpTypeDisplayName(type: string): string;
  function templateUsageMethodParameters(
    local: UsageContext,
    indent: number,
    extraParam?: string,
  ): string;
  function joinParams(params: string[]): string;
}
