// @ts-ignore
const csharpv1 = require("../csharp/config.ts");
// @ts-ignore
const netstandard2 = require("./includes/v2/netstandard2.ts");

const TARGET_FRAMEWORK_PATTERN =
  /^(netstandard2\.0|net8\.0|net10\.0|dotnetVersion)$/;
const TARGET_FRAMEWORK_MESSAGE =
  "netstandard2.0, net8.0, net10.0 or dotnetVersion";

// @ts-ignore
function getCompileDependencies(
  config: GeneratorInitialConfiguration,
): RunnerCommandDependencies {
  const majorVersion =
    config.LangCfg["dotnetVersion"].match(/^net(8|10)\.0$/)?.[1];
  if (!majorVersion) {
    throw new Error(
      `dotnetVersion: ${config.LangCfg["dotnetVersion"]} incompatible with templateVersion: v2. net8.0 or net10.0 required.`,
    );
  }
  const targetFramework = config.LangCfg["targetFramework"];
  if (targetFramework && !TARGET_FRAMEWORK_PATTERN.test(targetFramework)) {
    throw new Error(
      `targetFramework: ${targetFramework} incompatible with templateVersion: v2. ${TARGET_FRAMEWORK_MESSAGE} required.`,
    );
  }
  return [
    {
      command: "dotnet",
      version: {
        args: ["--list-sdks"],
        regex: `(?m).*?(${majorVersion}\\.\\d+\\.\\d+).*?`,
        minVersion: `${majorVersion}.0.0`,
      },
      installDocumentation: `Install .NET by following the instructions at https://dotnet.microsoft.com/download.`,
    },
  ];
}

// @ts-ignore
function getCompileCommands(
  config: GeneratorInitialConfiguration,
): RunnerCommands {
  const commands = [];

  if (!config.LangCfg["enableFormatting"]) {
    commands.push({
      command: "dotnet",
      args: ["format", "whitespace"],
    });
  }

  // Note: Usage is set to "true" in testprojects/ (see g.compileTestProject())
  commands.push({
    command: "dotnet",
    args: [
      '{{if eq .Usage "true"}}publish{{else}}build{{end}}',
      "-c",
      `{{if eq .Usage "true"}}Release{{else}}${
        config.Publish ? "Release" : "Debug"
      }{{end}}`,
      '{{if eq .Usage "true"}}--use-current-runtime{{end}}',
      // <TreatWarningsAsErrors> does not reliably catch IL2xxx/IL3xxx on .NET 8.
      // CS0618/CS1591 are in the testproject.csproj NoWarn.
      '{{if eq .Usage "true"}}-warnaserror{{end}}',
      // Leftover MSBuild node workers inherit stdout and can hang the generator.
      "-nodeReuse:false",
    ],
  });

  return commands;
}

// @ts-ignore
function getConfigFields(
  commonFields: SDKGenConfigFields,
  newSDK: boolean,
): SDKGenConfigFields {
  // v1 fix flags select Newtonsoft-specific output.
  const {
    fixes: _fixes,
    acceptHeaderOverloads: _acceptHeaderOverloads,
    ...v1Fields
  } = csharpv1.getConfigFields(commonFields, newSDK);
  const fixedConfig = getFixedLanguageConfig();
  return {
    ...Object.fromEntries(
      Object.entries(v1Fields).filter(([key]) => !(key in fixedConfig)),
    ),
    targetFramework: {
      ...v1Fields.targetFramework,
      ValidationRegex: TARGET_FRAMEWORK_PATTERN.source,
      ValidationMessage: TARGET_FRAMEWORK_MESSAGE,
      Description:
        "The compile target framework moniker emitted as <TargetFramework>. Must not exceed the configured dotnetVersion. netstandard2.0 builds one package for netstandard2.0 and dotnetVersion. Set 'dotnetVersion' to use the same value as dotnetVersion.",
    },
    methodSignature: {
      Name: "methodSignature",
      Required: false,
      DefaultValue: "params-object",
      ValidationRegex: /^(positional|params-object)$/.source,
      ValidationMessage: '"positional" or "params-object" only',
      Description:
        "How SDK method arguments are generated. params-object (default): required parameters, required per-operation security and a required request body are positional arguments in spec order, followed by an optional <OperationId>Options object holding every optional or defaulted parameter, global parameters, an optional request body (Body), ServerUrl, RetryConfig, Timeout and optional security, then a CancellationToken. Unlike typescriptv2 params-object, required parameters stay positional and the request body is never spread into the options object. Adding or removing optional parameters changes only the options class, so method signatures stay stable, with two exceptions: an operation whose only argument is an inline request body schema gets a renamed body type when its first parameter or a global parameter is added (use a component schema for the body to avoid it), and an optional parameter whose name matches a required parameter in another location, ignoring case, renames that required argument (id becomes idPathParameter) and the type of an inline enum (Mode becomes QueryParamMode). Breaking changes remain when a parameter or body changes between required and optional, required parameters are reordered, a required parameter changes nullability, or the options class is renamed because a type with the same name is added. A defaulted optional parameter sends its default when unset or null (for global parameters, a non-null operation argument overrides the SDK value; when neither is provided, the schema default is used), an optional Body that is unset or null sends the request without a body (positional sends JSON null for a nullable JSON body that is the only argument), and Op(token) must be written Op(cancellationToken: token). Passing null or new() as the options argument binds the options parameter. positional: the v1 method shape, controlled by maxMethodParams and flatteningOrder. methodArguments has no effect with params-object.",
    },
    maxMethodParams: {
      ...v1Fields.maxMethodParams,
      Description: `${v1Fields.maxMethodParams.Description} No effect with methodSignature: params-object.`,
    },
    flatteningOrder: {
      ...v1Fields.flatteningOrder,
      Description: `${v1Fields.flatteningOrder.Description} No effect with methodSignature: params-object.`,
    },
    bodyVariantOverloads: {
      ...v1Fields.bodyVariantOverloads,
      Description: `${v1Fields.bodyVariantOverloads.Description} With methodSignature: params-object every required request body is a method parameter, so every operation whose required, non-nullable body is a union gets the overloads, whatever maxMethodParams is; each overload takes the same options and cancellation token as the main method.`,
    },
    dotnetVersion: {
      Name: "dotnetVersion",
      Required: false,
      DefaultValue: newSDK ? "net10.0" : "net8.0",
      ValidationRegex: /^(net8\.0|net10\.0)$/.source,
      ValidationMessage: "net8.0 or net10.0 only",
      Description:
        "The version of .NET to target. net10.0 (default) or net8.0. AOT-safety requires net8.0+. https://learn.microsoft.com/en-us/dotnet/standard/frameworks",
    },
    preserveUnknownFields: {
      Name: "preserveUnknownFields",
      Required: false,
      DefaultValue: false,
      Description:
        "Preserve undeclared fields of JSON models: request and response bodies, webhook and callback payloads, nested models, error payloads, server-sent event data and JSON-encoded parameters, including schemas with additionalProperties: false. Each such model gets an UnknownFields dictionary that holds the undeclared fields it received (null when there are none) and writes them back when the model is serialized; a JSON null value is sent as null. Models whose schema declares additionalProperties keep their AdditionalProperties member and get no UnknownFields. With methodSignature: positional, flattened operation arguments accept only declared fields, so undeclared top-level request fields require maxMethodParams: 0; with params-object the request body is passed whole, and nested models passed as arguments keep theirs. Requests for later pages of a paginated operation rebuild the top-level request body from its declared fields. The member name UnknownFields is reserved in generated models. Disabled by default.",
      ValidationRegex: /^(true|false)$/.source,
      ValidationMessage: "true or false only",
    },
  };
}

// Re-export wrappers — same body as csharp, but top-level decls here become
// globals on the entry-script VM so executor.Run can resolve them.

// @ts-ignore
function getTemplateDependencies() {
  // Newtonsoft.Json is reflection-based and not AOT-safe.
  const { ["newtonsoft.json"]: _drop, ...rest } =
    csharpv1.getTemplateDependencies();
  return { ...rest, ...netstandard2.getNetstandard2Dependencies() };
}

// @ts-ignore
function upgradeConfig(oldVersion, newVersion, cfg, defaults) {
  return csharpv1.upgradeConfig(oldVersion, newVersion, cfg, defaults);
}

// @ts-ignore
function getFixedConfig(): Record<string, any> {
  return {
    unionStrategy: "populated-fields",
    optionalNullableScope: "all",
    // Without it, optional nullable fields collapse to T? and lose absent vs explicit null.
    presenceAwareJsonSerialization: true,
    partialTypes: true,
    unionImplicitConversions: true,
    enableFormatting: true,
    enableCancellationToken: true,
    multipartArrayFormat: "standard",
    inferUnionDiscriminators: true,
    methodArguments: "infer-optional-args",
    fixFlags: {
      spreadAdditionalProperties: true,
      parseDecimalStringsInvariant: true,
      skipAfterSuccessHookOnError: true,
      errorOnStreamEndBeforeSentinel: true,
    },
    "generation.fixes.parameterOrderingFeb2024": true,
    "generation.fixes.securityFeb2025": true,
    "generation.fixes.openSingleValueEnumsOct2026": true,
    "generation.sdkHooksConfigAccess": true,
  };
}

function getFixedLanguageConfig(): Record<string, any> {
  return Object.fromEntries(
    Object.entries(getFixedConfig()).filter(
      ([key]) => !key.startsWith("generation."),
    ),
  );
}

function conflictsWithFixedValue(configured: any, fixed: any): boolean {
  if (typeof fixed !== "object") {
    return configured !== fixed;
  }
  return (
    typeof configured !== "object" ||
    Object.entries(fixed).some(
      ([key, value]) =>
        configured[key] !== undefined && configured[key] !== value,
    )
  );
}

// @ts-ignore
function resolveConfig(cfg: Record<string, any>) {
  for (const [key, value] of Object.entries(getFixedLanguageConfig())) {
    if (
      cfg[key] != null &&
      cfg[key] !== "" &&
      conflictsWithFixedValue(cfg[key], value)
    ) {
      console.warn(
        `csharp: ${key} ${JSON.stringify(
          cfg[key],
        )} is not supported with templateVersion: v2. Using ${JSON.stringify(
          value,
        )}.`,
      );
    }
    cfg[key] =
      typeof value === "object" && typeof cfg[key] === "object"
        ? { ...cfg[key], ...value }
        : value;
  }
}

// @ts-ignore
function getTestingConfiguration(genConfig): TestingConfiguration {
  return csharpv1.getTestingConfiguration(genConfig);
}

// @ts-ignore
function getCompileConfiguration(
  genConfig: GeneratorInitialConfiguration,
): CompileConfiguration {
  return {
    runner: {
      commands: getCompileCommands(genConfig),
      dependencies: {
        commands: getCompileDependencies(genConfig),
      },
    },
  };
}

// @ts-ignore
function getGeneratorConfig(
  genConfig: GeneratorInitialConfiguration,
): TargetInitialConfiguration {
  return {
    compile: getCompileConfiguration(genConfig),
    testing: getTestingConfiguration(genConfig),
  };
}
