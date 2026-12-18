# csharpv2 template

`csharpv2` is template version `v2` of the `csharp` target. It generates C# SDKs that serialize JSON with
System.Text.Json source generation and are trimming- and NativeAOT-safe on net8.0 and later. It is an overlay
template on the `csharp` (v1) base template and only contains the files that differ.

This README is for contributors to the templates. The general inheritance rules (lookup order, `require`
resolution, shared script scope) are in [`internal/templatedir/README.md`](../../../internal/templatedir/README.md).

## How csharpv2 builds on csharp

Selection. The target is still `csharp` and its `gen.yaml` key is still `csharp`. `templateVersion: v2` in that
block selects the `csharpv2` template; `-l csharpv2` on `cmd/generate` selects it directly. Templates test the
version with `isCsharpV2()` (JavaScript) or `isCsharpV2` (Go templates), registered in
[`../csharp/includes/templateVersion.ts`](../csharp/includes/templateVersion.ts). It reads `templateVersion` from
`gen.yaml`: set `templateVersion: v2` in `gen.yaml` also when generating with `-l csharpv2` (the generator only
rewrites the key when it is present), otherwise shared templates render their v1 branches. Every csharpv2 test config
sets it.

[`template.yaml`](template.yaml) contains `baseTemplate: csharp`.

Entry point and include chain. `csharpv2` has no `main.ts`: `csharp/main.ts` runs, and its
`require("includes/includes.ts")` resolves to [`includes/includes.ts`](includes/includes.ts) here. That file first
requires the whole base chain (`../csharp/includes/includes.ts`), then `includes/auxiliary.ts` and the
`includes/v2/*.ts` files. `csharp/main.ts` adds the v2-only jobs (`getCsharpV2Jobs`, `includes/v2/main.ts`) when
`isCsharpV2()` is true.

Overrides live in `includes/v2/`, one file per concern, and replace only what differs:

- a JavaScript function is redefined under the same name, for example `getSDKDependencies` in
  `includes/v2/dependencies.ts` and `templateAuxiliaryFiles` in `includes/auxiliary.ts`;
- a Go template function is re-registered with `unregisterTemplateFunc` + `registerTemplateFunc`, for example
  `getModelsLocation` in `includes/v2/namespaces.ts`.

A new file needs a `require("./v2/<file>.ts")` line in `includes/includes.ts`. `tsc` does not see the base scripts:
declare each base helper you call in `includes/v2/globals.d.ts` and mark a redefined function `// @ts-ignore`. A
function that scripts call and templates use needs both the redefinition and the re-registration.

A file in `includes/` named like a base include does not replace it (the base chain resolves its relative `require`s
in `csharp/includes/`); it runs only if `includes/includes.ts` requires it, after the base file. `includes/auxiliary.ts`
is the one such file.

Top-level `.stmpl` templates that also exist in `csharp` replace the base files; the rest exist only here.

`config.ts` replaces `csharp/config.ts` as a whole, because the executor loads one entry script. It requires the base
file as a module (`require("../csharp/config.ts")`) and declares every entry function again (`getConfigFields`,
`resolveConfig`, `getTemplateDependencies`, ...), delegating to the base where v2 behaves the same. Template scripts
do not see this file: the include chain loads `csharp/config.ts`, so a function templates call
(`getTemplateDependencies`, for example) is the base one during templating. Code both sides need goes into an include
that both require and that exports through `if (typeof module !== "undefined") module.exports = …`, as
`includes/v2/netstandard2.ts` does.

`features.ts` replaces `csharp/features.ts` as a whole and starts as a copy of it. `cmd/changeset/apply` bumps the
versions in `templates/templates/<template>/features.ts` of each target a changeset names and of every template whose
`baseTemplate` is a named target: a `csharp` changeset bumps both files, a `csharpv2` changeset bumps this one only.
Every `csharp` feature is declared here at the same or a higher version: `TestCsharpv2FeatureVersionsNotBehindCsharp`
(`internal/features/`) fails on a `csharp` feature missing here or declared at a lower version, unless
`csharpv2FeatureVersionDifferences` lists it. A README section added to `csharp/features.ts` is added here too once v2
implements it.

Changelogs: a changeset for csharpv2 names the `csharpv2` target and writes its entries to `changelogs/csharpv2/`.
`cmd/changelog` adds every template whose `baseTemplate` is a named target, so a changeset that names `csharp` also
names `csharpv2`. Generation reads `changelogs/csharpv2/`, then `changelogs/csharp/`, and skips an inherited `csharp`
entry whose version is at or above the lowest version `changelogs/csharpv2/` records for the same feature.
Bump a feature in a `csharpv2`-only changeset by patch versions only: after a v2-only minor or major bump, a later
`csharp` entry for that feature has a lower version than the v2 entries, so v2 lists it again, next to the v2 entry
the same changeset adds.
The Speakeasy CLI's fallback that builds an SDK pull request's generator changelog without a generation version
report looks entries up under the `gen.lock` key, `csharp`, so it lists v1 entries for a csharpv2 SDK.

Auxiliary files. `includes/auxiliary.ts` redefines `templateAuxiliaryFiles`. It renders every file under
`auxiliary/v2/` (the path is rendered as a template; an empty path is skipped), then a fixed list of
serializer-agnostic base files. The base `auxiliary/` tree is not walked, so a base auxiliary file reaches v2 output
only through that list. To share one more
base file, add a `templateFile(...)` call there and gate any differing lines in the base file with `isCsharpV2`.

## Shared templates and `isCsharpV2`

Files under `../csharp/` render for both versions. When v2 needs different output:

- Gate in the shared file when the difference is small: a namespace, one expression, an attribute, a few lines of an
  otherwise shared function (`{{if isCsharpV2}}…{{else}}…{{end}}` in `.stmpl`, `if (isCsharpV2())` in `.ts`).
- Copy the file into `csharpv2/` when most of it differs (another serializer, another type hierarchy), so neither
  version reads as two programs interleaved.
- The v1 branch renders exactly what v1 rendered before: shipped v1 SDKs must not change.
- A shared `.stmpl` can only name template functions that are registered for both versions. A function registered in
  `includes/v2/` cannot appear in a shared template, not even inside an `isCsharpV2` branch: the template fails to
  parse for v1.
- `{{- if …}}` trims the newline before it. At the start of a file use `{{- if not isCsharpV2 -}}`.
- A file that renders empty is not written: wrapping a whole shared file in a gate removes it from one version's
  output.

## Tests

`csharp/main.ts` templates `tests/Common` and `tests/<test group>` into `Tests/`. Both walks merge `../csharp/tests/`
with `tests/` here, so every shared test also runs for v2. The rules for shared, v1-only and v2-only tests, and for
the `Compat` members that absorb v1/v2 differences, are in [`../csharp/tests/README.md`](../csharp/tests/README.md).
The v2 `Compat` implementation is [`tests/Common/Compat.cs.stmpl`](tests/Common/Compat.cs.stmpl).

## What is emitted

Only the walked directories are copied into generated output: `tests/Common/` and `tests/<test group>/` (into
`Tests/`), `testproject/` (into the usage test project, when one is generated), `testusage/` (into
`testusages/<template>/<test group>/`, in test-group builds) and `auxiliary/v2/` (into the SDK root, path rendered).
Every file in them is emitted except `*.skip` files, empty renders and, without server-sent events, `Utils/Sse/`;
that includes `.md` files (`AnalyzerReleases.*.md` under `auxiliary/v2/` is emitted on
purpose). Top-level `.stmpl` files and `usage/` are rendered only when a job or helper names them. `README.md`,
`template.yaml`, `config.ts`, `features.ts`, `tsconfig.json`, `HIDDEN` and `includes/` are never emitted.

## Checks

- A change under `../csharp/` must leave v1 output unchanged: run `TARGET=review make test-csharp`, then
  `git status --porcelain zSDKs/sdk-csharp` must be empty. Also run `make check-template-csharp`.
- `make check-template-csharpv2` type-checks the TypeScript templates; `npm run format` formats them.
- `TARGET=<variant> make test-csharpv2` regenerates `testSDKs/sdk-csharpv2-<variant>` and tests it;
  `TARGET=<variant> make test-csharpv2-aot` also publishes the usage test project with NativeAOT: run it for changes
  that can affect trimming or AOT.
- `make build-csharpv2-netstandard2` builds variants with `targetFramework: netstandard2.0` for every target
  framework and fails when the SDK build reports any CS0618.
- After adding, renaming or removing a file under `templates/`, run `go generate ./...` (updates
  `templates/perms.go`).

## Rules for template changes

- No reflection-based serialization. Every JSON read or write goes through a `JsonTypeInfo` from the SDK's
  source-generated `JsonSerializerContext` (`Utils/Json/ModelsJsonContext.cs`, metadata-only), resolved through
  `Utils/Json/JsonOptions.cs` (`json-options.cs.stmpl`). A type that is serialized at run time must be declared with
  `[JsonSerializable]` in that context; [`includes/v2/jsoncontext.ts`](includes/v2/jsoncontext.ts) collects them
  (models, request and response bodies and their shapes, union variants and their collection wrappers, JSON form and
  multipart parts, parameters with `content: application/json`, pagination cursors read through their JSON contract
  (a cursor that is not a string, number or boolean), and the framework values `ObjectJsonConverter` resolves when an
  `object` property holds one: `Uri`, `Version`, `HttpStatusCode`, `HttpMethod`, `HttpVersionPolicy` (not on
  netstandard2.0) and header key/value pairs). Parameter and cursor types are registered even when no body or response
  uses them.
  Operation request and response wrappers, security classes and `HTTPMetadata` are not registered unless a JSON
  payload also uses them. A missing entry compiles and then throws `NotSupportedException` at run time.
- Applications reach the same chain through the public `JsonSerialization.TypeInfoResolver`, with options of their
  own: what `JsonOptions.SerializerOptions` sets at options level (converters, number handling) does not travel with
  it. Union converter factories resolve variant contracts from the caller's options when every member type resolves
  through them to an SDK contract, otherwise from the SDK's strict options (`JsonOptions.UnionMemberOptions`):
  `JsonOptions.StrictSerializerOptions` in an SDK with `schemaValidation: lenient`, `JsonOptions.SerializerOptions`
  otherwise. An application context in the default source generation mode passes its own options to the converter.
  A variant formatted
  by an SDK converter (big-integer, decimal, date-time, free-form `object`, NodaTime `LocalDate`) gets a `JsonTypeInfo`
  built over that converter (`unionVariantTypeInfo` in [`includes/v2/jsoncontext.ts`](includes/v2/jsoncontext.ts)) when
  the converter supports its shape (a value or one list/map level, `FormatJsonConverters.CanConvert`); typed additional
  properties pass the same factory to `AdditionalProperties.Install` (`collectAdditionalPropertiesTypes` in
  [`includes/v2/additionalproperties.ts`](includes/v2/additionalproperties.ts)), and properties name a format factory
  only within that shape (`getFormatConverterFactoryName` in
  [`includes/v2/annotations.ts`](includes/v2/annotations.ts)). Deeper properties use the converters on
  `JsonOptions.SerializerOptions`, except big integers and decimals sent as JSON strings. Known limitation: no
  converter keeps the JSON strings of big integers and decimals (`format: string` wire) more than one list or map deep,
  so such properties and additional property values name `UnsupportedFormatJsonConverterFactory<T>`
  (`getUnsupportedFormatConverterFactory`), which throws `NotSupportedException` when a non-null value, an empty list
  included, is read or written; an absent value, and `null` where the schema allows it, still work (an explicit
  `null` for a non-nullable property is still rejected). The resolver sets the SDK's number handling on SDK object
  contracts only.
- A converter named in `[JsonConverter]` or in `JsonSourceGenerationOptions.Converters` must be template output, that
  is ordinary source of the SDK project. The System.Text.Json source generator does not see the output of other
  source generators: a converter emitted by a Roslyn generator is reported as SYSLIB1220, the attribute is dropped and
  serialization fails at run time. Enum converters, enum extensions, union converter factories and the date, decimal
  and big-integer converters are therefore templates. Each `<Union>ConverterFactory` follows its union in the union's
  model file (`union-converter-factory.cs.stmpl`); the `<Union>Converter` it creates is generator output.
- The `<Package>.Generators` project (`auxiliary/v2/{{getGeneratorsTopLevelFolder}}/`) holds the union and
  security source generators. The SDK project references it as an analyzer (`ReferenceOutputAssembly="false"`): it
  runs at build time only and is not part of the package.
- On net8.0 and later the SDK project sets `IsAotCompatible`, `IsTrimmable` and the trim and AOT analyzers. With
  `SPEAKEASY_DEBUG=true` (`isDebug`) it also sets `TreatWarningsAsErrors`, exempting only CS0618 and NU1901–NU1904,
  so any IL2xxx / IL3xxx warning fails the SDK build. The NativeAOT usage test project is always published with
  `-warnaserror`.
- Target frameworks. `dotnetVersion` is `net8.0` or `net10.0`. By default the SDK targets `dotnetVersion` alone and
  the templates emit no `#if`. `targetFramework: net8.0` with `dotnetVersion: net10.0` targets `net8.0` with the
  `LangVersion` of `dotnetVersion`, as in v1. With `targetFramework: netstandard2.0` it targets
  `netstandard2.0;<dotnetVersion>` with `LangVersion` 10.0. Code that must differ per target framework is wrapped in
  `#if NET8_0_OR_GREATER` … `#else` … `#endif`, emitted only in that mode (`{{- if isNetstandard2}}`, see
  `auxiliary/v2/{{getSDKTopLevelFolder}}/Utils/Sse/SseStreamExtensions.cs.stmpl`). Gate only where netstandard2.0
  lacks an API or would raise a warning; the net8.0+ build must keep its full behaviour. The polyfill for a type
  netstandard2.0 lacks (`NotNullIfNotNullAttribute`) is wrapped in `#if NETSTANDARD2_0`.
- CS0618 from `deprecated: true` stays a warning for code that uses the SDK and is never suppressed project-wide.
  SDK code that names a deprecated model or member is wrapped in `#pragma warning disable 0618` / `restore`, so the
  SDK itself builds without CS0618: the enum converter and extension, each operation method and its interface
  declaration (`operationReferencesDeprecated`), each property whose type is or contains a deprecated model
  (`typeReferencesDeprecated`), a union class and its converter factory when a member is deprecated, an error's
  message helper when its message path crosses a deprecated member (`errorMessageReferencesDeprecated`), and each JSON
  context or `JsonOptions` entry for such a type (`jsonTypeReferencesDeprecated`). The union converters and security
  appliers the `<Package>.Generators` project emits disable CS0618 around the whole generated class.
- Keep types internal unless SDK users need them. A converter named in a model's `[JsonConverter]` attribute
  (`<Union>ConverterFactory`, `<Enum>JsonConverter`, `<Enum>OpenEnumConverter`) stays public: an application that
  declares its own `JsonSerializerContext` over SDK models compiles a reference to it in another assembly. Such an
  application gets the SDK's contracts from `JsonSerialization.TypeInfoResolver`, not from public internals. The
  `<Union>Converter` that a `<Union>ConverterFactory` creates is internal. `OptionalNullableJsonConverter<T>`,
  `OptionalNullableJsonConverter<T, TFactory>` and the `Utils` format factories are public only when a model or error
  payload attribute names them, as the converter or as `TFactory` (`stjConverterVisibility` in
  [`includes/v2/annotations.ts`](includes/v2/annotations.ts)).
- Comments in emitted code (`.stmpl` output) are read by SDK users: XML docs describe what a member does, how to use
  it and what it throws. Implementation notes (AOT, source generation, design) belong in the `.ts` templates.
- Every `await` in SDK code, generator output included, uses `.ConfigureAwait(false)`.
  `TestCsharpv2AwaitsUseConfigureAwaitFalse` (`internal/targetconfig/`) builds an SDK with CA2007 as an error in both
  target framework modes and checks it.

## Differences from v1

What a v2 SDK does differently from the v1 SDK generated from the same spec and `gen.yaml`. Update this list when a
change makes v2 output diverge further from v1. `<Package>` is the configured `packageName`. Switching an existing SDK
from v1 to v2 is a breaking change.

### Configuration

| Key                                      | v1                                                        | v2                                                                                      |
| ---------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `templateVersion`                        | absent                                                    | `v2` selects this template                                                              |
| `dotnetVersion`                          | `net5.0`, `net6.0`, `net8.0`, `net10.0`                   | `net8.0` or `net10.0`                                                                   |
| `targetFramework`                        | any framework up to `dotnetVersion`                       | `netstandard2.0`, `net8.0`, `net10.0` or `dotnetVersion`, up to `dotnetVersion`         |
| `presenceAwareJsonSerialization`         | default `true` for new SDKs                               | fixed `true`                                                                            |
| `optionalNullableScope`                  | `all` or `writable-models`                                | fixed `all`                                                                             |
| `unionStrategy`                          | `left-to-right` or `populated-fields`                     | fixed `populated-fields`                                                                |
| `partialTypes`                           | default `false`                                           | fixed `true`                                                                            |
| `unionImplicitConversions`               | default `false`                                           | fixed `true`                                                                            |
| `enableFormatting`                       | default `true` for new SDKs; `false` runs `dotnet format` | fixed `true`                                                                            |
| `enableCancellationToken`                | default `true` for new SDKs                               | fixed `true`                                                                            |
| `multipartArrayFormat`                   | `legacy` or `standard`, default `standard` for new SDKs   | fixed `standard`                                                                        |
| `inferUnionDiscriminators`               | default `true` for new SDKs                               | fixed `true`                                                                            |
| `methodArguments`                        | `infer-optional-args` (the only valid value)              | fixed `infer-optional-args`                                                             |
| `fixFlags`                               | each flag `true` for new SDKs                             | fixed: `spreadAdditionalProperties`, `parseDecimalStringsInvariant`, `skipAfterSuccessHookOnError` and `errorOnStreamEndBeforeSentinel` are always `true` |
| `preserveUnknownFields`                  | —                                                         | new, default `false`: undeclared JSON fields kept in an `UnknownFields` dictionary      |
| `methodSignature`                        | —                                                         | new, `params-object` (default) or `positional`: see Method signatures under Public API  |
| `acceptHeaderOverloads`                  | default `true` for new SDKs                               | fixed `true`: see Response content type selection under Public API                      |
| `forwardCompatibleUnionsByDefault: true` | rewritten to `tagged-and-untagged`                        | kept as `true`, same behaviour                                                          |

The keys marked fixed come from `getFixedConfig` in [`config.ts`](config.ts); `getConfigFields` also drops `fixes`.
Fixed keys are not listed in a new `gen.yaml` or in the configuration documentation. A fixed key set to another value
logs one warning (`csharp: unionStrategy "left-to-right" is not supported with templateVersion: v2. Using
"populated-fields".`); generation uses the fixed value and saves `gen.yaml` without the key. Every other `csharp` key
keeps its v1 meaning, except that `maxMethodParams` and `flatteningOrder` have no effect with `methodSignature:
params-object`.

`getFixedConfig` also fixes four `generation` keys to `true`, each a v1 default for new SDKs:
`fixes.parameterOrderingFeb2024`, `fixes.securityFeb2025`, `fixes.openSingleValueEnumsOct2026` and
`sdkHooksConfigAccess` (an `SDKInit` hook receives and returns the `SDKConfig`). An explicit other value logs the same
warning. Generation uses `true` in memory. Saving restores each fixed generation field's value from the resolved
configuration before these overrides, because other languages share the `generation` section. Normal configuration
defaults and YAML serialization still apply: missing `fixes.*` keys may be written with defaults, and
`sdkHooksConfigAccess: false` is omitted. With `parameterOrderingFeb2024`, method parameters keep the order in which the
OpenAPI document declares the operation's parameters, required ones before optional ones; with `methodSignature:
positional`, `flatteningOrder` still places the request body. Reordering parameters in the OpenAPI document reorders
the method parameters: callers that pass arguments of the same type by position still compile and send them to the
wrong parameters.

### Build and packaging

- `targetFramework: netstandard2.0`: see Target frameworks under [Rules](#rules-for-template-changes). v1 targeted
  `netstandard2.0` alone with the `LangVersion` of `dotnetVersion`.
- The `<Package>.Generators` analyzer project is new; the package still contains one SDK assembly per target framework.
  The analyzer project targets netstandard2.0, so Visual Studio and `msbuild.exe` can load it.
- The net8.0+ trim and AOT analyzers report reflection-based serialization in hooks or partial classes added to the
  SDK project (IL2026 / IL3050).
- NuGet dependencies:

  | Package                         | v1                                          | v2                                                                |
  | ------------------------------- | ------------------------------------------- | ----------------------------------------------------------------- |
  | `Newtonsoft.Json`               | always                                      | removed                                                           |
  | `System.Text.Json`              | —                                           | netstandard2.0 target only (in-box on net8.0+)                    |
  | `Microsoft.Bcl.AsyncInterfaces` | netstandard2.0 SDKs with server-sent events | netstandard2.0 target only                                        |
  | `NodaTime`                      | always                                      | when `useNodatime` or netstandard2.0, and only with `date` fields |

### Public API

- Method signatures. With `methodSignature: params-object` (default), each operation is one method:
  `OpAsync([security,] <required parameters in spec order>, [body,] <OpId>Options? options = null, CancellationToken
  cancellationToken = default)`. `<OpId>Options` is a generated class in the request models' namespace holding the
  optional and defaulted parameters, global parameters, an optional request body (`Body`), `ServerUrl`, `RetryConfig`,
  `Timeout` and optional security; `maxMethodParams` and `flatteningOrder` have no effect and no request-object method
  is public. v1 optional arguments, `serverUrl:` and `retryConfig:` move to `options: new() { … }`, and `Op(token)`
  becomes `Op(cancellationToken: token)`; `null` or `new()` passed after the required arguments binds `options`. Adding
  an optional parameter changes only the options class, with two exceptions: an operation whose only argument is an
  inline request body gets a renamed body type when its first parameter or a global parameter is added, and a
  parameter whose name normalizes to that of an existing parameter, whatever their locations (`user_id` and `user-id`,
  `id` and `ID`), renames the existing path or query parameter, whether it is a required argument or an options member
  (`id` becomes `idPathParameter`, `First` becomes `FirstQueryParameter`), and the type of an inline enum (`Mode`
  becomes `QueryParamMode`). A header parameter keeps its name, so when the added parameter is a header, the existing
  member's old name now sets the header. A parameter or body that changes between required and optional moves between
  the positional arguments and `<OpId>Options`, which breaks source and binary compatibility. A defaulted parameter
  sends its default when unset or `null`; for a global parameter the SDK value comes first (see below). An optional
  nullable parameter cannot be sent as an explicit `null`: `null` means unset. With `bodyVariantOverloads: true`,
  every required, non-nullable union body gets one overload per union member, whatever `maxMethodParams` is; the
  overload's member-typed parameter is named after the member.
  `methodSignature: positional` keeps the v1 method shape, with a `TimeSpan? timeout = null` argument before the
  cancellation token.
- Global parameters with a schema default. For global parameters, a non-null operation argument overrides the SDK value;
  when neither is provided, the schema default is used. This holds for every parameter type, in both `methodSignature`
  modes and for request objects: a request model leaves such a property unset instead of initializing it to the default.
  v1 sends the schema default of an omitted argument instead of the SDK value; for flattened date and date-time
  arguments it sends the SDK value, and no default when that is unset.
- String path parameters with a schema default. With `methodSignature: positional` the argument is nullable
  (`string? id = "default"`) and `null` sends the default; v1 threw `ArgumentNullException`. With `params-object` the
  parameter is an `<OpId>Options` member like any defaulted parameter. Only `null` means unset: `""` is sent as an
  empty path segment.
- Optional request body. With `methodSignature: params-object`, setting `options.Body` to `null`, or leaving it unset,
  sends the request without a body; v1 and `positional` send JSON `null` when a nullable JSON body is the only argument
  and is `null`. To send JSON `null`, make the body required and nullable in the OpenAPI document, then pass `null` as
  the `body` argument. `requestBody.required` defaults to `false` in OpenAPI, so a body the document does not mark
  `required: true` is `options.Body`, not a positional argument.
- Timeouts. `SDKConfig.Timeout` (also a `timeout` constructor argument and `SDKBuilder.WithTimeout`), and per call
  `<OpId>Options.Timeout` with `params-object` or the `timeout` argument with `positional`, set a deadline for each
  attempt that covers sending the request and reading the response, the whole stream for server-sent events. A call's
  value comes first, then the SDK's, then the operation's and then the document's `x-speakeasy-timeout`
  (milliseconds); `null` falls through and `Timeout.InfiniteTimeSpan` disables the deadline. A timeout throws a
  `TaskCanceledException` whose `InnerException` is a `TimeoutException`, and is retried only while sending, with
  `retryConnectionErrors`. Cancelling the caller's token throws an `OperationCanceledException` that carries the
  caller's token: a `TaskCanceledException` from the HTTP client when no deadline applies, an
  `OperationCanceledException` while one does, so catch `OperationCanceledException` for both. A parameter named
  `timeout` gets another C# name where it would clash: `timeoutParam` with `positional`, the options member
  `TimeoutParam` with `params-object` (a required `timeout` argument keeps its name) and `SDKConfig.TimeoutValue` for a
  global parameter. v1 has none of these.
- Response content type selection. An operation whose responses declare more than one content type sends them all in
  the Accept header with descending weights. The first gets `q=1` and the last gets `q=0`. For three content types,
  the weights are `q=1`, `q=0.7` and `q=0`. Such an operation gets an `<OpId>AcceptEnum` in
  the request models' namespace with one member per content type, named after it (`application/json` is
  `ApplicationJson`, `*/*` is `Any`); media type parameters are dropped, so `text/json` and `text/json; charset=utf-8`
  share one member. A selected member is sent as the only Accept value, without a weight, on every attempt and on
  every page a paginated response fetches; the response is read by its `Content-Type` as before. With
  `params-object` the selection is the last `<OpId>Options` member, `AcceptHeaderOverride`, and no method signature
  changes. With `positional` each such operation gets one more overload of its method, which takes the enum as a
  required argument after the required arguments; body-variant overloads have no such overload. v1 generates the same
  enum and overload with `acceptHeaderOverloads: true`. An operation with a
  single content type gets neither. Names never replace existing ones: the enum gets a numeric suffix when a model has
  its name (`GetReportAcceptEnum2`), and so does the argument when a parameter is named `acceptHeaderOverride`
  (`acceptHeaderOverride2`); the options member becomes `AcceptHeaderOverrideParam`.
- Serialization. Models carry System.Text.Json attributes (`[JsonPropertyName]`, `[JsonRequired]`,
  `[JsonConverter]`) and are serialized through source-generated contracts.
  `<Package>.Utils.Json.JsonSerialization.Serialize` / `Deserialize<T>` replace `JsonConvert` with the SDK's settings;
  `Deserialize<T>` always validates strictly, also with `schemaValidation: lenient`. With `lenient`, the SDK's own
  response reads keep what they can read from a body that does not match its schema: missing required fields get
  default values, fields of the wrong type are skipped and list items or map entries of the wrong type are dropped.
- `JsonSerialization.TypeInfoResolver` resolves SDK models for an application's own `JsonSerializerOptions`, combined
  first: `JsonTypeInfoResolver.Combine(JsonSerialization.TypeInfoResolver, AppJsonContext.Default)`. Combined after the
  application's context, it does not apply to SDK models that context also describes. Reads are strict. What still
  differs from `JsonSerialization`: additional property values other than date-time, big-integer, decimal and NodaTime
  `LocalDate` ones, number members of unions and free-form values inside lists and maps use the options' contracts (no
  numbers from JSON strings, free-form values read as `JsonElement`); properties, union members and additional
  property values with date-time, big-integer, decimal or `LocalDate` values more than one list or map deep use the
  options' contracts too (big integers and `LocalDate` values not read, date-times written in the options' format),
  except big integers and decimals sent as JSON strings in properties and additional property values, which the SDK
  rejects; root values of non-SDK types such as `DateTime` or `decimal` use the options' converters; the options'
  `DefaultIgnoreCondition`, `PropertyNameCaseInsensitive` and `UnmappedMemberHandling` apply to SDK models too, and
  their `NumberHandling` to additional property values and number members of unions that use the options' contracts
  (the SDK's format converters keep their own rules); the options' `Encoder` applies to everything written, and the
  default one escapes non-ASCII and HTML-sensitive characters (`é`, `<`) that the SDK writes as is; a `null`
  union-typed property of an application type throws on write unless it is ignored when null.
- Removed `Utilities` members: `GetDefaultJsonSerializerSettings()`, `GetDefaultJsonDeserializerSettings()`,
  `GetDefaultJsonSerializers()`, `GetDefaultJsonDeserializers()`, `GetJsonSerializers()`, `GetJsonDeserializers()`,
  `SerializeJSON()`, `ParseRawToken()`, `IsEnum()`, `IsPrimitive()`, `IsString()`, `IsSameOrSubclass()`,
  `IsUnionWrapper()`, `UnwrapValue()`, `IsOpenEnum()`. Also removed: `AnyDeserializer` and the nested union
  converters (`<Union>.<Union>Converter`).
- Converters. Unions reference a public `<Union>ConverterFactory`, closed enums `<Enum>JsonConverter`, open enums
  `<Enum>OpenEnumConverter`. These and `Utils.LocalDateJsonConverter` are public. `OptionalNullableJsonConverter<T>`,
  `OptionalNullableJsonConverter<T, TFactory>` and the `Utils` factories (`BigIntegerJsonConverterFactory`,
  `BigIntegerStringJsonConverterFactory`, `DecimalJsonConverterFactory`, `DecimalStringJsonConverterFactory`,
  `DateTimeJsonConverterFactory`, `LocalDateJsonConverterFactory`, `UnsupportedFormatJsonConverterFactory<T>`) are
  public only when a model names them; the converters the factories create are internal.
- Internal types. `Utils.Utilities`, `Utils.Retries.Retries` and the `Utils.Sse` types (`SseStreamParser`,
  `SseEvent`, `SseParseException`, `SseStreamExtensions`) are internal. `Utils.Constants` stays public.
- Model namespaces. Models are always under `<Package>.Models`; v1 used the `imports.paths` values as given, so only
  SDKs whose paths are empty or do not start with `Models/` see their namespaces change. `OptionalNullable<T>`,
  `IOptionalNullable` and `IOpenUnion` move from `<Package>.Utils` to `<Package>.Models`.
- Optional nullable fields. With `presenceAwareJsonSerialization` and `optionalNullableScope: all` fixed, every
  optional nullable field except a `format: decimal` number (see Known limitations) is `OptionalNullable<T>`,
  response-only models included. Assigning `null` sends JSON `null`; `OptionalNullable<T>.Absent` omits the field. The
  `OptionalNullable<T>` → `T?` implicit conversion of `writable-models` is gone.
- Server-sent events. Streaming response properties are `IAsyncEnumerable<T>`. `EventStream<T>` (`Next()`,
  `IsClosed`, `Dispose()` / `DisposeAsync()`) and `SseStreamExtensions.AsServerSentEventStream<T>()` are removed; the
  sequence can be enumerated once and disposes the response stream when enumeration ends.
- Open unions. `UnknownRaw` is `System.Text.Json.JsonElement?` (v1: `Newtonsoft.Json.Linq.JToken?`), `CreateUnknown`
  takes a `JsonElement`, and `IOpenUnion` gains `GetUnknownRaw()`.
- Open enums. `Of` returns the cached instance of a declared value and a new instance for any other value, `Values()`
  returns the declared values only, and `==` / `!=` compare values like `Equals`. v1 cached every value it saw,
  returned the unknown ones from `Values()` too, and had no `==` operator.
- Free-form `object` values hold `Dictionary<string, object?>`, `List<object?>`, `long`, `BigInteger` (integers
  outside the `long` range), `double`, `string`, `bool` or `null`, recursively. v1 held a `JObject` for an object and
  a `List<object>` of each element's JSON text for an array. Written values can also be `JsonElement`, `JsonNode`,
  `JsonDocument`, other dictionaries and lists, framework scalars and SDK models; `DateTime` values are written in UTC
  (`Unspecified` taken as UTC). A value of any other type, such as an application class or an anonymous object, throws
  `NotSupportedException` (v1 serialized it by reflection): convert it to a `JsonElement` first with
  `JsonSerializer.SerializeToElement` and a `JsonTypeInfo<T>` from the application's own source-generated
  `JsonSerializerContext` (the reflection overloads are not available under NativeAOT).
- Additional properties. Free-form `additionalProperties` (`true` or `{}`) generates
  `Dictionary<string, JsonElement>? AdditionalProperties` (v1: `Dictionary<string, object>`); typed ones keep
  `Dictionary<string, T>?`. Each value is read and written with the SDK's converter for date-time, big-integer,
  decimal and NodaTime `LocalDate` values (as a value or in one list or map), otherwise with the contract of `T`. The
  property is `[JsonIgnore]`:
  `JsonSerialization`, `JsonSerialization.TypeInfoResolver` and the SDK's requests and responses handle it, a
  `JsonSerializer` call with other resolvers does not. A `default(JsonElement)` entry cannot be written.
- `ShouldSerialize<Property>()` methods are no longer generated.
- `System.Text.Json.JsonSerializer` with other options or contexts, without `JsonSerialization.TypeInfoResolver`
  combined first, applies the converters named on models, but not what the SDK registers on its own options:
  free-form `object` handling, rejection of explicit `null` for non-nullable fields, numbers read from JSON strings
  and the big-integer, decimal, date-time and NodaTime `LocalDate` converters for values more than one list or map
  deep. Union members are the exception: unless every member type of a union resolves through those options to an
  SDK contract, the union reads and writes all its members with the SDK's contracts and options, and the options'
  own converters and settings (`NumberHandling`, `PropertyNameCaseInsensitive`) do not apply to that union.
- Cancellation. Operation methods, `ISpeakeasyHttpClient.SendAsync` and the `HookContext` constructor take
  `CancellationToken cancellationToken = default` (v1: `CancellationToken? cancellationToken = null`), and
  `HookContext.CancellationToken` is a `CancellationToken`. A custom HTTP client implements
  `SendAsync(HttpRequestMessage request, CancellationToken cancellationToken = default)`. The token also cancels
  reading the response body and opening a server-sent event stream, on every target framework.
- Error classes. Response fields are read through `Payload`. The `[Obsolete]` copies of each field on the exception
  class (`<Error>.<Field>`, `MessageP`) are not generated.
- `SDKConfig` is a sealed class with settable properties (v1: a struct with public fields), and `new SDK(null)`
  throws `ArgumentNullException`. The SDK runs the `ISDKInitHook`s on a copy of the `SDKConfig` it is built with,
  server variables included: hook edits stay out of the caller's object, and later edits to that object do not
  reach the SDK. A hook that returns null throws `InvalidOperationException`. The copy keeps the caller's `Hooks`
  registry: SDKs built from one `SDKConfig` share their hooks; `SDKBuilder.Build()` gives each SDK its own.
- `SDK.SDKConfiguration`, `HookContext.SDKConfiguration` and the sub-SDK constructors use `SDKConfiguration`, a
  read-only view with the same members as `SDKConfig` (v1: the `SDKConfig` struct). Its properties have no setter
  and `ServerVariables` is read-only, so server variables of a built SDK cannot change: build another SDK.
  `Hooks` is the SDK's registry, so hooks can still be registered after construction. Code that stores
  `SDKConfiguration` in an `SDKConfig` variable or parameter uses `var` or the `SDKConfiguration` type instead.
- Closed enums. `<Enum>Extension.ToEnum(value)` is a static method (v1: an extension method on `string` or `long`),
  and enum members no longer carry `[JsonPropertyName]`; the enum converter maps wire values.
- Union type tags. Each `<Union>Type` value, including `Null` and the unknown member, is one cached instance:
  repeated access and `FromString` return the same object, and `Value` is get-only (v1: a new instance per access).

### Runtime behaviour

- Responses are validated for presence: a missing required field or an explicit `null` for a non-nullable field
  raises `ResponseValidationException` (v1 accepted both when `presenceAwareJsonSerialization` was `false`). The inner
  exception of a body that cannot be deserialized is a `System.Text.Json.JsonException`.
- Requests are validated for presence too: serializing a model whose required, non-nullable property is `null` throws
  `JsonException`, so the operation fails before the request is sent. v1 sent the request without the property.
- Schema constants are validated on read: a property with a `const` accepts only that JSON value, and `null` only when
  the property is nullable. A required constant must be present. A lenient SDK (`schemaValidation: lenient`) falls
  back to the constant's value. v1 accepted any value. Date, date-time, decimal, float and big-integer constants
  written as JSON keep the schema's spelling when the value equals the constant, so a model reads back what it
  writes. Date-time constants sent as query or header parameters use the ordinary UTC parameter formatting
  (`2024-01-02T03:04:05.0000000Z`).
- Union scoring follows a nested discriminated union to the member its discriminator selects, and counts each distinct
  undeclared property name once.
- Undiscriminated unions are always resolved by scoring the fields present in the payload. A payload v1 assigned to
  the first member that deserialized (`left-to-right`) may resolve to another member.
- Property names are matched case-sensitively on read: a JSON field whose name differs from the schema's only in case
  is not bound to the property; it is ignored, or kept in `UnknownFields` with `preserveUnknownFields`. v1 matched
  names ignoring case.
- String open enums read only JSON strings: a number or boolean token is rejected. v1 read it as its text (`1` as
  `"1"`, `true` as `"true"`).
- Form-encoded (`application/x-www-form-urlencoded`) arrays with `explode: true` repeat the field name for each item
  (`tags=a&tags=b`), as OpenAPI `style: form` defines. v1 appended `[]` to a field name with more than one value
  (`tags[]=a&tags[]=b`) and not to a one-item array (`tags=a`).
- Union query and header parameters are sent as the member they hold, with the parameter's style (`v=a&v=b` for a
  list member of a `form` query parameter); a `deepObject` union of objects is sent as the object it holds. v1 did not
  send them.
- The default HTTP client has no timeout (`HttpClient.Timeout` is `Timeout.InfiniteTimeSpan`): without a configured
  timeout (see Timeouts under Public API) a call waits until the server responds or the token is cancelled. v1's
  default client limited sending the request and receiving the response headers to 100 seconds.
- When `retryConnectionErrors` retries run out, the original exception (for example `HttpRequestException`) is thrown
  with its stack trace; v1 threw the `RetryableException` that wrapped it. As in v1, a retried request keeps the
  original request's headers, content headers added without validation included.
- As in v1, `allowReserved` values still percent-encode the characters that would end a path (`?`, `#`) or a query
  (`#`).
- Numbers, dates and date-times in parameters and form fields are written with the invariant culture, whatever the
  machine's culture. A `DateTime` of kind `Local` is converted to UTC before it is written; a free-form
  `DateTimeOffset` value keeps its offset.
- JSON strings are written with System.Text.Json's relaxed escaping: non-ASCII text and `<`, `>`, `&`, `'`, `+` are
  written as is, as in v1. Characters outside the Basic Multilingual Plane (emoji), U+007F, the C1 control characters
  U+0080 to U+009F other than U+0085, space separators other than U+0020 (such as U+00A0), U+FEFF, private-use and
  unassigned code points are written as `\uXXXX` escapes; v1 wrote them as is. Both escape characters below U+0020,
  U+0085, U+2028 and U+2029.
- An additional-properties key equal to a declared property's JSON name, ignoring case, is dropped on read; on write
  the declared property wins. v1 bound a case-variant key to the declared property.
- With `preserveUnknownFields`, an `UnknownFields` entry whose key is a declared property's JSON name is written in
  place of that property, which is then not written or checked for presence.
- Server-sent events, cancellation: the operation's `CancellationToken` cancels the enumeration. On net8.0 and later a
  pending read is interrupted (`OperationCanceledException`). On netstandard2.0 a pending read is raced against the
  token: when the token wins, the stream reader is disposed and `OperationCanceledException` is thrown. A read that
  completes at the same moment as the cancellation can be observed first: a line is then discarded and the
  cancellation thrown, while the end of the stream ends the enumeration normally.
- Server-sent events, read errors: an I/O error while the stream is read is thrown from the enumeration as an
  `IOException`. When the operation declares an end-of-stream sentinel, a stream that ends or fails before the
  sentinel throws `EndOfStreamException`, with the `IOException` as inner exception when there is one; a final
  sentinel without a terminating blank line still ends the stream normally, and another final event without one is
  not returned. Without a sentinel, a final event without a terminating blank line is returned when the stream ends.
  v1 ended the stream without an exception; with `fixFlags.errorOnStreamEndBeforeSentinel` (`true` for new SDKs) it
  throws the same `EndOfStreamException` for a stream with a sentinel.
- `AfterSuccess` hooks run only for a response whose status code is not an error: not for an error response, nor for
  a response that an `AfterError` hook returns, even with a success status. v1 does the same with
  `fixFlags.skipAfterSuccessHookOnError` (`true` for new SDKs) and otherwise runs `AfterSuccess` for every response.
- Decimal values sent as JSON strings are read with the invariant culture and accept exponent notation (`"1e-5"`), as
  do decimal JSON numbers. v1 does the same with `fixFlags.parseDecimalStringsInvariant` (`true` for new SDKs) and
  otherwise parses the string with the machine's culture.
- Path parameters that form a dot segment: when a path segment that receives a non-empty parameter value is `.` or
  `..` after encoding, the operation throws `ArgumentException` before the request is sent. `%2e` counts as a dot,
  `/`, `\`, `%2F` and `%5C` separate segments, and each segment is compared up to its first `;` or `%3B`, so `..;x=1`
  is rejected too. v1 sent the request, and `System.Uri` resolved `.` and `..` to another path. The check covers the
  operation's path parameters, not the server URL, which loses one trailing `/` before the path is appended.
- Date-time values: a `DateTime` of kind `Unspecified`, and a date-time default without an offset, is sent as UTC
  with the same date and time; v1 treated it as local time, so the instant sent depended on the machine's time
  zone. Reads accept ISO 8601 date-time text only
  (`2024-01-02`, `2024-01-02T03:04:05`, with optional fraction and `Z` or offset; `T` and `Z` in either case); v1 also
  accepted other formats such as `1/2/2024`.
- Empty final path parameter: when the operation path ends with a `{name}` segment whose parameter has `default: ""`
  and the value is unset, `null` or `""`, the segment and its preceding `/` are omitted (`/files/{path}` sends
  `/files`, or `/files?page_size=10`). Empty segments elsewhere, a literal trailing `/` and segments that mix text and
  placeholders are kept, and an `allowReserved` value keeps its leading `/` (`/files//src`). v1 sends `/files/`.

Unchanged apart from model namespaces and the differences above: request and response envelopes, hook interfaces and
`SDKHooks`, closed enum `Value()` extensions, union factories and implicit conversions, and the members of
`OptionalNullable<T>`. With `methodSignature: positional`, operation signatures change only by the `timeout` argument,
the cancellation token, defaulted string path parameters and defaulted global parameters, whose C# default becomes
`null` (v1 `long? count = 7`, v2 `long? count = null`) because the schema default is applied in the method body.

## Known limitations

- A discriminator value, open-enum value, OAuth2 scope, server variable default, API key parameter name or path,
  query or header parameter name containing `"` or `\` is emitted unescaped in a C# string literal: the SDK can fail
  to compile, or the value can change (`a\b` becomes `a` and a backspace). A line break in any of them, or in a JSON
  property name, does not compile. A JSON property name containing `\` does not compile on net8.0; on net10.0 one
  containing `"` is written as `q\"uote` for `q"uote` and is not bound on read.
- The union and security source generators also process union and security classes written by hand in the SDK project.
  Some nested forms are not supported: a nested union class is referenced without its containing type, two nested
  security classes with the same name produce the same `<Name>Applier` class, and a security class nested in a generic
  type gets an applier that does not compile. Generated SDKs do not nest these classes.
- Generated SDK source uses `global::` model references and roots namespace-qualified framework references, so models
  named `System` or like framework types do not make those references ambiguous. Usage snippets and docs use short model
  names, with existing model-name collision checks and a curated list of common framework and SDK type names selecting
  qualified names. The framework list is not exhaustive: a model with another framework type's name can leave a
  generated snippet ambiguous and require an alias or a qualified model name. The same applies to application code that
  imports the models alongside framework namespaces, including through `ImplicitUsings`. Snippets spell framework types
  such as `System.DateOnly` and `System.Net.Http.HttpResponseMessage` with their namespace.
- Some names do not compile: a model named like a type the SDK declares and `SDK.cs` uses unqualified, such as
  `RetryConfig`, `HookContext`, `BeforeRequestContext`, `AfterErrorContext`, `Utilities`, `SDKHooks` or
  `ResponseValidationException`, is ambiguous there (CS0104); a tag named `Models`, `Utils`, `Utilities`, `SDKConfig`
  or `SDKBuilder` gives a class that clashes with an SDK namespace or type; an error model property named `httpMeta`
  clashes with the error's HTTP metadata (CS0029); a union member named `Type` or `Value` duplicates a member of the
  union or of its type tag (CS0102); a model named like a union's converter factory (`<Union>ConverterFactory`) in the
  same namespace clashes with it (CS0260; CS0101 for an enum); a global parameter named like a reserved C# keyword
  (`event`, `class`, `params`) becomes a parameter name of the `SDKBuilder` methods as is; a union member or
  discriminator mapping key named like a member of `object` (`ReferenceEquals`, `GetHashCode`) hides or duplicates it
  (CS0108, CS0102); with `methodSignature: positional`, a parameter named `cancellationToken` collides with the
  cancellation token (CS0100), and a parameter named like a local of the operation method (`request`, `baseUrl`,
  `urlString`, `httpRequest`, `httpResponse`, `hookCtx`, `contentType`) collides with it (CS0136, CS0841). A model named
  `HTTPMetadata` fails generation. v1 fails the same way for `Exception`, `RetryConfig`, `HTTPMetadata`, the keywords,
  the `object` members and `cancellationToken`.
- With `methodSignature: positional`, the overload that selects a response content type changes how some existing calls
  compile. When the first optional argument is passed positionally and a later optional argument, such as the
  cancellation token, is left out, `default` is ambiguous between the two overloads (CS0121), and so are a constant zero
  (`0`, `0L`) when that argument is numeric or an enum and a target-typed `new()` when it is a class. For an `object`
  argument (a parameter whose schema has no type), a constant zero, `default` and `new()` instead select the enum
  overload without a diagnostic: the call sends the first member of the enum as the only Accept value and drops the
  argument. For other argument types a literal `0` selects the enum overload. Passing the later optional arguments as
  well can resolve to either overload, depending on whether they are passed by position or by name. Name the first
  optional argument (`verbose: default`, `limit: 0`, `filter: new()`) to call the original method. A class written by
  hand that implements an SDK interface must add the overload (CS0535), and one compiled against an earlier version of
  the SDK fails to load (`TypeLoadException`). A method group with no target type (`var call = sdk.GetReportAsync;`) no
  longer compiles (CS8917), and looking the method up by name alone (`GetMethod("GetReportAsync")`) throws
  `AmbiguousMatchException`; code compiled against an earlier version that calls the method keeps working. Adding a
  second response content type to an operation adds the overload, with the same effects.
- The members of an `<OpId>AcceptEnum` follow the order of the operation's response content types and take implicit
  values, so adding a content type ahead of existing ones renumbers them. Code compiled against an earlier version of
  the SDK then sends a different content type until it is rebuilt.
- With `responseFormat: flat`, a paginated operation whose success responses declare more than one content type does
  not compile (CS0103, CS1061). v1 fails the same way.
- Two models whose namespace and class name join to the same text, such as `Models.V1.Shared.Widget` and
  `Models.V1.SharedWidget`, fail generation with `JsonTypeInfo name … maps to both …` when both appear in lists, maps,
  nullable values or optional nullable properties.
- An operation whose parameters are all `const` and that has no request body does not compile, with either
  `methodSignature`. With `positional`, any `const` parameter fails the same way, also next to other parameters or a
  body (CS0200, CS0103): the method assigns it to the read-only request property. v1 fails the same way.
- An operation with a header, or a query parameter with a style other than `deepObject`, whose schema is a list or map
  of lists, maps or objects, or with a `deepObject` parameter that is not an object or a map (including a union with a
  member that is not) or that is a map whose values are not scalars, unions whose members are all scalars, or lists of
  scalars, is skipped with a warning at generation; declare such a query parameter with `content: application/json`.
  A `deepObject` map of lists is sent (`filter[a]=1&filter[a]=2`). v1 generates the operation, sends the CLR type name
  of each inner list (``System.Collections.Generic.List`1[System.Int64]``) and does not send the `deepObject` parameter.
- Integer open enums reject some exact numeric spellings rather than risk rounding, including `0e0` and decimal or
  exponent spellings longer than 28 characters.
- JSON serialization of a response union with an event-stream variant can request stream metadata that is not
  supported, even for a JSON variant.
- JSON-encoded multipart parts are sent with a text content type.
- Some runtime helpers that depend on the OpenAPI document are emitted even when no operation uses them.
- The docs checks do not compile code blocks in indented (non-fenced) Markdown or code inside schema descriptions in
  model docs.
- The model docs check skips a page whose last section it does not recognise, and fails for an SDK without an enum or
  without a union.
- JSON request bodies are always sent as `application/json`; a declared media type such as
  `application/merge-patch+json` is not used. v1 sent the declared type for operations that also take parameters.
- `null` passed as a required JSON request body whose schema is an open enum is sent as JSON `null`; v1 throws
  `ArgumentNullException`.
- An optional, non-nullable constant equal to its type's default value (`false`, `0`, the first enum member) is never
  written. v1 wrote it.
- Pagination reads a string, number or boolean next cursor as the JSON type of the cursor parameter (other cursor
  types through the parameter's JSON contract), the page count as a JSON number and the next URL as a JSON string.
  When the response field has another JSON type (an integer `next` for a string cursor parameter, a page count sent
  as `"3"`), `Next()` throws `InvalidOperationException`. v1 converted between them.
- URL pagination appends a next URL that starts with `/` to the server URL as is: a server URL ending in `/`, from the
  document or passed for the operation, gives `//` (`https://api.example.com//items?page=2`). The SDK-level
  `ServerUrl` loses its trailing `/` first. v1 does the same.
- `apiKey` security in the query rebuilds the whole query string: the other parameters are re-encoded
  (`q=a/b:c+d%20e` becomes `q=a%2fb%3ac+d+e`), which undoes `allowReserved` and turns `%20` into `+`. v1 does the
  same.
- On netstandard2.0, cancelling while a server-sent event stream is being opened does not dispose a stream that
  arrives after the cancellation; it stays open until garbage collection.
- The OAuth2 client credentials hook reads the token response's `expires_in` from a JSON number or a numeric string
  (a fraction is truncated; `null` or an empty string means the token does not expire). A value with more than about
  28 significant digits is rounded to `decimal` precision before it is truncated (`60.99999999999999999999999999999`
  reads as 61). A boolean, object or array fails the token request. v1 read `true` as 1. The token response is read
  with the hook's own JSON context, not the SDK's serializer options, and its failures are reported as `Exception`, as
  in v1.
- In an undiscriminated union of scalars, a JSON string that holds a number (`"123"`) can select an integer or number
  member, because numbers are also read from JSON strings.
- Union selection does not score the value of an undeclared key against a member's typed `additionalProperties`: the
  key counts as undeclared for that member as for a member without additional properties, so on a tie the member
  declared first is selected and can drop the key. A member whose additional property value does not match `T` fails
  to deserialize and is not a candidate.
- A constant property that is required and has a `default` is read as optional, and a nullable constant read as
  `null` keeps its constant value and writes it back (`{"value":null}` is written as `{"value":"eq"}`). An absent
  optional constant is written too when the model is serialized again (`{}` is written as `{"value":"eq"}`).
- An optional nullable number with `format: decimal` is generated as `decimal?`, not `OptionalNullable<decimal>`: an
  unset value and `null` are both omitted. v1 does the same and logs a validation warning; csharpv2 logs none.
- A JSON string holding an unpaired surrogate escape (`"\ud800"`) is rejected when read into a string property; v1
  reads it. Inside an unknown union value or an `UnknownFields` entry it is read, then fails the request when written
  back.
- With `preserveUnknownFields`, the next page of an operation paginated through its request body is requested without
  the body's `UnknownFields`; `AdditionalProperties` are kept.
- Usage examples write a date-time literal without an offset as `DateTime.Parse("…").ToUniversalTime()`, which reads
  it in the machine's time zone, while the SDK sends the same literal as a default in UTC: a copied example can send
  another instant than the default.
- Generated Arazzo tests that assert an optional nullable date or big integer list field of a response model directly
  compare the `OptionalNullable<T>` wrapper instead of its value, and fail.
- Not optimised for allocations: each union level parses its JSON subtree again, request and response bodies pass
  through `string`, each retry copies the request body, and each read of a constant property parses the wire value.
- Generating with `-l csharpv2` into a directory without `gen.yaml` saves a `gen.yaml` without `templateVersion: v2`
  and an SDK that mixes the v2 layout with v1 models and does not compile; seed `templateVersion: v2` first.
- A `templateVersion` that has no template (for example `v3`) generates the v1 SDK without a warning.
- Quickstart cannot select `templateVersion: v2`; set it in `gen.yaml` after the SDK is created.
- An unsupported `dotnetVersion`, `targetFramework` or `methodSignature` stops generation with its error message
  followed by a script stack frame, not with a configuration validation error before generation starts.
- Outside this repository, without the AGPL license election, the SDK project's `PackageLicenseFile` entry depends on
  whether `LICENSE` exists when the project file is rendered, so it can differ from one run to the next. v1 uses the
  same check. With the AGPL election the project sets `PackageLicenseExpression` to `AGPL-3.0-only` and packs `LICENSE`
  and `NOTICE` when they exist.
- A property or additional-properties value holding string-encoded (`type: string`) big integers or decimals more
  than one list or map deep (`List<List<BigInteger>>`, `Dictionary<string, List<decimal>>`) throws
  `NotSupportedException` when a non-null value, an empty list included, is read or written (see Rules for template
  changes).
- An additional-properties key that differs from a declared property's JSON name only by case is dropped on read, and
  the declared property wins on write (see Runtime behaviour).
- On the netstandard2.0 target, a response body read cut short by a timeout or a cancellation disposes the response
  while the read is pending, which can make one later request on the same pooled connection fail with
  `HttpRequestException`. v1 does the same under cancellation.
- A response that an `AfterError` hook returns for an attempt that timed out is read under that attempt's expired
  deadline, so reading its body can throw the timeout again. A response returned for another send failure, such as a
  refused connection, is read normally.
- An operation with an object header parameter, or an object query parameter without `content`, or such a union
  parameter with an object member, that has a property other than a scalar is skipped with a warning at generation,
  union-typed properties included; declare such a query parameter with `content: application/json`. With
  `deepObject`, a property that is a list of scalars is sent (`filter[tags]=1&filter[tags]=2`).
- A query parameter without `content`, or a header parameter, whose list items or map values are a union with a
  member that is not a scalar (an object, map or list) causes the whole operation to be skipped with a warning at
  generation, even when the parameter is optional; declare such a query parameter with `content: application/json`.
- For a top-level open union used as a `form` query parameter without `content`, or as a header parameter, an unknown
  string, number or boolean is sent. An unknown object or array is omitted without an error; a query parameter with
  `allowEmptyValue: true` is sent as `name=` instead. A top-level `deepObject` open-union query parameter throws
  `ArgumentException` for any unknown value before the request is sent. Query parameters declared with
  `content: application/json` serialize unknown values as JSON.
- A JSON response whose top-level schema is nullable (an object, a union or a scalar) rejects a JSON `null` body: it
  throws `ResponseValidationException`, or the configured default API error with `schemaValidation: lenient`.
- Generated tests for an operation with a nullable response assert `null` with `Assert.Equal`, which the xUnit
  analyzers report as warning xUnit2003 (an error with warnings as errors).
- With `methodSignature: positional`, a global parameter with a schema `default` is declared as `= null`, and neither
  its XML documentation nor the operation's parameter table states the default or that an unset argument falls back to
  the SDK value, then to the default.
- A fixed `generation` key set to another YAML spelling of `true`, such as `fixes.parameterOrderingFeb2024: yes`, logs
  the conflict warning although the value already means `true`.
- A generated Arazzo test whose workflow calls another workflow with an output read from a required integer or boolean
  response field does not compile: `Tests/TestHelpers.cs` assigns the nullable response value to the non-nullable
  output property (CS0266). v1 fails the same way.

Not specific to csharpv2 (shared by every target, v1 included):

- An integer `const` or `default` above 2^53 is rounded by the generator (`9007199254740993` becomes
  `9007199254740992`); a strict read then rejects a payload that holds the document's `const` value.
- In OpenAPI 3.1, a `const` next to a `$ref` to an enum is ignored: the property is generated as the enum.
- A form-encoded request body whose `encoding` entry sets `style` or `explode` without a JSON `contentType` is skipped
  with a warning (`unsupported content type for application/x-www-form-urlencoded encoding`).
- Two `x-speakeasy-test-targets` lists in `tests/tests/uber/tests.arazzo.yaml` name `java2`, which matches no target.
