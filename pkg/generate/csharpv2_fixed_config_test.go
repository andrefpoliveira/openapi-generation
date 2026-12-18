package generate

import (
	"bytes"
	"context"
	"log"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	generationaccess "github.com/speakeasy-api/generation-context/access"
	"github.com/speakeasy-api/openapi-generation/v2/internal/types"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/logging"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/templates"
	config "github.com/speakeasy-api/sdk-gen-config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
	"go.uber.org/zap/zaptest/observer"
	"go.yaml.in/yaml/v3"
)

var csharpV2FixedConfig = map[string]any{
	"unionStrategy":                  "populated-fields",
	"optionalNullableScope":          "all",
	"presenceAwareJsonSerialization": true,
	"partialTypes":                   true,
	"unionImplicitConversions":       true,
	"acceptHeaderOverloads":          true,
	"enableFormatting":               true,
	"enableCancellationToken":        true,
	"multipartArrayFormat":           "standard",
	"inferUnionDiscriminators":       true,
	"methodArguments":                "infer-optional-args",
	"fixFlags": map[string]any{
		"spreadAdditionalProperties":     true,
		"parseDecimalStringsInvariant":   true,
		"skipAfterSuccessHookOnError":    true,
		"errorOnStreamEndBeforeSentinel": true,
	},
}

var csharpLegacyConfig = map[string]any{
	"unionStrategy":                  "left-to-right",
	"optionalNullableScope":          "writable-models",
	"presenceAwareJsonSerialization": false,
	"partialTypes":                   false,
	"unionImplicitConversions":       false,
	"acceptHeaderOverloads":          false,
	"enableFormatting":               false,
	"enableCancellationToken":        false,
	"multipartArrayFormat":           "legacy",
	"inferUnionDiscriminators":       false,
	"methodArguments":                "require-security-and-request",
	"fixFlags": map[string]any{
		"spreadAdditionalProperties":     true,
		"parseDecimalStringsInvariant":   false,
		"skipAfterSuccessHookOnError":    false,
		"errorOnStreamEndBeforeSentinel": false,
	},
}

var csharpV2FixedGenerationConfig = map[string]any{
	"generation.fixes.parameterOrderingFeb2024":    true,
	"generation.fixes.securityFeb2025":             true,
	"generation.fixes.openSingleValueEnumsOct2026": true,
	"generation.sdkHooksConfigAccess":              true,
}

func csharpV2FixFlagsWith(key string, value any) map[string]any {
	flags := maps.Clone(csharpV2FixedConfig["fixFlags"].(map[string]any))
	flags[key] = value
	return flags
}

func TestCsharpV2FixedConfigKeysAreNotConfigFields(t *testing.T) {
	t.Parallel()

	target := types.NewTargetFromTemplate("csharpv2")
	fixed, err := templates.GetFixedConfig(target)
	require.NoError(t, err)
	want := maps.Clone(csharpV2FixedConfig)
	maps.Copy(want, csharpV2FixedGenerationConfig)
	assert.Equal(t, want, fixed)

	for _, newSDK := range []bool{true, false} {
		fields, err := templates.GetLanguageConfigFields(target, newSDK)
		require.NoError(t, err)
		for _, field := range fields {
			assert.NotContains(t, csharpV2FixedConfig, field.Name, "newSDK=%t", newSDK)
		}

		defaults, err := GetLanguageConfigDefaults("csharpv2", newSDK)
		require.NoError(t, err)
		for key := range csharpV2FixedConfig {
			assert.NotContains(t, defaults.Cfg, key, "newSDK=%t", newSDK)
		}
	}
}

func TestCsharpAcceptHeaderOverloadsIsAV1ConfigField(t *testing.T) {
	t.Parallel()

	isField := func(field config.SDKGenConfigField) bool { return field.Name == "acceptHeaderOverloads" }

	for _, newSDK := range []bool{true, false} {
		defaults, err := GetLanguageConfigDefaults("csharp", newSDK)
		require.NoError(t, err)
		assert.Equal(t, newSDK, defaults.Cfg["acceptHeaderOverloads"], "newSDK=%t", newSDK)

		fields, err := templates.GetLanguageConfigFields(types.NewTargetFromTemplate("csharpv2"), newSDK)
		require.NoError(t, err)
		assert.False(t, slices.ContainsFunc(fields, isField), "newSDK=%t", newSDK)

		defaults, err = GetLanguageConfigDefaults("csharpv2", newSDK)
		require.NoError(t, err)
		assert.NotContains(t, defaults.Cfg, "acceptHeaderOverloads", "newSDK=%t", newSDK)
	}
}

func TestCsharpV2FixesEveryV1FixFlag(t *testing.T) {
	t.Parallel()

	fixed, err := templates.GetFixedConfig(types.NewTargetFromTemplate("csharpv2"))
	require.NoError(t, err)
	v2Flags, ok := fixed["fixFlags"].(map[string]any)
	require.True(t, ok, "csharpv2 fixed fixFlags")

	fields, err := templates.GetLanguageConfigFields(types.NewTargetFromTemplate("csharp"), true)
	require.NoError(t, err)
	idx := slices.IndexFunc(fields, func(field config.SDKGenConfigField) bool { return field.Name == "fixFlags" })
	require.NotEqual(t, -1, idx, "csharp fixFlags config field")
	require.NotNil(t, fields[idx].DefaultValue, "csharp fixFlags default")
	v1Flags, ok := (*fields[idx].DefaultValue).(map[string]any)
	require.True(t, ok, "csharp fixFlags default")

	assert.Equal(t, slices.Sorted(maps.Keys(v1Flags)), slices.Sorted(maps.Keys(v2Flags)))
}

// Not parallel: captures the standard logger that receives console.warn from config.ts.
func TestCsharpFixedConfigInitAndSave(t *testing.T) {
	tests := []struct {
		name            string
		templateVersion string
		seed            map[string]any
		wantResolved    map[string]any
		wantWarnings    []string
		wantSaved       map[string]any
	}{
		{
			name:            "v2 replaces legacy values with a warning and does not save them",
			templateVersion: "v2",
			seed:            csharpLegacyConfig,
			wantResolved:    csharpV2FixedConfig,
			wantWarnings:    slices.Sorted(maps.Keys(csharpV2FixedConfig)),
			wantSaved:       map[string]any{},
		},
		{
			name:            "v2 drops fixed values silently",
			templateVersion: "v2",
			seed:            csharpV2FixedConfig,
			wantResolved:    csharpV2FixedConfig,
			wantSaved:       map[string]any{},
		},
		{
			name:            "v2 treats empty values as unset",
			templateVersion: "v2",
			seed: map[string]any{
				"unionStrategy":         nil,
				"optionalNullableScope": "",
			},
			wantResolved: csharpV2FixedConfig,
			wantSaved:    map[string]any{},
		},
		{
			name:            "v2 keeps fix flags it does not fix",
			templateVersion: "v2",
			seed: map[string]any{
				"fixFlags": map[string]any{"spreadAdditionalProperties": true, "futureFixFlag": true},
			},
			wantResolved: map[string]any{"fixFlags": csharpV2FixFlagsWith("futureFixFlag", true)},
			wantSaved:    map[string]any{},
		},
		{
			name:            "v2 warns on a conflicting fix flag and keeps the others",
			templateVersion: "v2",
			seed: map[string]any{
				"fixFlags": map[string]any{"parseDecimalStringsInvariant": false, "futureFixFlag": false},
			},
			wantResolved: map[string]any{"fixFlags": csharpV2FixFlagsWith("futureFixFlag", false)},
			wantWarnings: []string{"fixFlags"},
			wantSaved:    map[string]any{},
		},
		{
			name:            "v1 keeps and saves configured values",
			templateVersion: "v1",
			seed:            csharpLegacyConfig,
			wantResolved:    csharpLegacyConfig,
			wantSaved:       csharpLegacyConfig,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			outDir := t.TempDir()
			genYAMLPath := filepath.Join(outDir, ".speakeasy", "gen.yaml")
			writeCsharpGenYAML(t, genYAMLPath, tt.templateVersion, tt.seed, nil)

			var logs bytes.Buffer
			log.SetOutput(&logs)
			t.Cleanup(func() { log.SetOutput(os.Stderr) })

			ctx, err := resolveGenerationAccess(generationaccess.WithDirect(context.Background()), "csharp", true)
			require.NoError(t, err)
			g, err := New()
			require.NoError(t, err)
			require.NoError(t, g.Init(ctx, "csharp", outDir))

			resolved := g.subsystem.Config.Languages["csharp"].Cfg
			for key, value := range tt.wantResolved {
				assert.Equal(t, value, resolved[key], key)
			}

			var warned []string
			for line := range strings.Lines(logs.String()) {
				if _, warning, ok := strings.Cut(line, "csharp: "); ok && strings.Contains(warning, "is not supported with templateVersion: v2") {
					key, _, _ := strings.Cut(warning, " ")
					warned = append(warned, key)
				}
			}
			slices.Sort(warned)
			assert.Equal(t, tt.wantWarnings, warned)

			_, errs := g.saveConfig(ctx)
			require.Empty(t, errs)

			data, err := os.ReadFile(genYAMLPath)
			require.NoError(t, err)
			var saved config.Configuration
			require.NoError(t, yaml.Unmarshal(data, &saved))
			savedFixed := map[string]any{}
			for key := range csharpV2FixedConfig {
				if value, ok := saved.Languages["csharp"].Cfg[key]; ok {
					savedFixed[key] = value
				}
			}
			assert.Equal(t, tt.wantSaved, savedFixed)
			assert.Equal(t, tt.templateVersion, saved.Languages["csharp"].Cfg["templateVersion"])
		})
	}
}

func TestCsharpV2FixedGenerationConfigInitAndSave(t *testing.T) {
	t.Parallel()

	legacyFixes := map[string]any{
		"parameterOrderingFeb2024":    false,
		"securityFeb2025":             false,
		"openSingleValueEnumsOct2026": false,
	}
	tests := []struct {
		templateVersion string
		want            bool
		wantWarnings    int
	}{
		{templateVersion: "v2", want: true, wantWarnings: len(csharpV2FixedGenerationConfig)},
		{templateVersion: "v1", want: false},
	}

	for _, tt := range tests {
		t.Run(tt.templateVersion, func(t *testing.T) {
			t.Parallel()

			outDir := t.TempDir()
			genYAMLPath := filepath.Join(outDir, ".speakeasy", "gen.yaml")
			writeCsharpGenYAML(t, genYAMLPath, tt.templateVersion, nil, legacyFixes)
			data, err := os.ReadFile(genYAMLPath)
			require.NoError(t, err)
			data = bytes.Replace(data, []byte("generation:\n"), []byte("generation:\n    sdkHooksConfigAccess: false\n"), 1)
			require.NoError(t, os.WriteFile(genYAMLPath, data, 0o644))

			core, observed := observer.New(zapcore.WarnLevel)
			ctx := logging.With(context.Background(), logging.NewLoggerFromZap(zap.New(core)))
			ctx, err = resolveGenerationAccess(generationaccess.WithDirect(ctx), "csharp", true)
			require.NoError(t, err)
			g, err := New()
			require.NoError(t, err)
			require.NoError(t, g.Init(ctx, "csharp", outDir))

			generation := g.subsystem.Config.Generation
			assert.Equal(t, tt.want, generation.Fixes.ParameterOrderingFeb2024)
			assert.Equal(t, tt.want, generation.Fixes.SecurityFeb2025)
			assert.Equal(t, tt.want, generation.Fixes.OpenSingleValueEnumsOct2026)
			assert.Equal(t, tt.want, generation.SDKHooksConfigAccess)
			assert.Equal(t, tt.wantWarnings, observed.FilterMessageSnippet("is not supported by the csharpv2 template").Len())

			_, errs := g.saveConfig(ctx)
			require.Empty(t, errs)

			data, err = os.ReadFile(genYAMLPath)
			require.NoError(t, err)
			var saved config.Configuration
			require.NoError(t, yaml.Unmarshal(data, &saved))
			assert.False(t, saved.Generation.Fixes.ParameterOrderingFeb2024)
			assert.False(t, saved.Generation.Fixes.SecurityFeb2025)
			assert.False(t, saved.Generation.Fixes.OpenSingleValueEnumsOct2026)
			assert.False(t, saved.Generation.SDKHooksConfigAccess)
		})
	}
}

func TestCsharpV2SavesGenerationLikeV1(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name           string
		generation     string
		wantV1Ordering bool
		wantV2Warnings int
		wantSaved      map[string]any
	}{
		{
			name:           "explicit false",
			generation:     "  fixes:\n    parameterOrderingFeb2024: false\n",
			wantV2Warnings: 1,
			wantSaved:      map[string]any{"fixes.parameterOrderingFeb2024": false},
		},
		{
			name:           "explicit true",
			generation:     "  fixes:\n    parameterOrderingFeb2024: true\n    securityFeb2025: true\n",
			wantV1Ordering: true,
			wantSaved:      map[string]any{"fixes.parameterOrderingFeb2024": true, "fixes.securityFeb2025": true},
		},
		{
			name:      "absent keys",
			wantSaved: map[string]any{"fixes.parameterOrderingFeb2024": false},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			saved := map[string]map[string]any{}
			for _, templateVersion := range []string{"v1", "v2"} {
				outDir := t.TempDir()
				speakeasyDir := filepath.Join(outDir, ".speakeasy")
				require.NoError(t, os.MkdirAll(speakeasyDir, 0o755))
				genYAML := "configVersion: " + config.Version + "\ngeneration:\n  sdkClassName: Widgets\n" + tt.generation +
					"typescript:\n  version: 0.0.1\n  packageName: widgets\n" +
					"csharp:\n  version: 0.0.1\n  packageName: Acme.Widgets\n  templateVersion: " + templateVersion + "\n"
				require.NoError(t, os.WriteFile(filepath.Join(speakeasyDir, "gen.yaml"), []byte(genYAML), 0o644))
				genLock := "lockVersion: 2.0.0\nid: widgets\nmanagement: {}\nfeatures:\n  csharp:\n    core: 0.0.1\n"
				require.NoError(t, os.WriteFile(filepath.Join(speakeasyDir, "gen.lock"), []byte(genLock), 0o644))

				core, observed := observer.New(zapcore.WarnLevel)
				ctx := logging.With(context.Background(), logging.NewLoggerFromZap(zap.New(core)))
				ctx, err := resolveGenerationAccess(generationaccess.WithDirect(ctx), "csharp", true)
				require.NoError(t, err)
				g, err := New()
				require.NoError(t, err)
				require.NoError(t, g.Init(ctx, "csharp", outDir))
				fixes := g.subsystem.Config.Generation.Fixes
				assert.Equal(t, templateVersion == "v2" || tt.wantV1Ordering, fixes.ParameterOrderingFeb2024, templateVersion)
				if tt.wantSaved["fixes.securityFeb2025"] == true {
					assert.True(t, fixes.SecurityFeb2025, templateVersion)
				}
				wantWarnings := 0
				if templateVersion == "v2" {
					wantWarnings = tt.wantV2Warnings
				}
				assert.Equal(t, wantWarnings, observed.FilterMessageSnippet("is not supported by the csharpv2 template").Len(), templateVersion)

				_, errs := g.saveConfig(ctx)
				require.Empty(t, errs)

				data, err := os.ReadFile(filepath.Join(speakeasyDir, "gen.yaml"))
				require.NoError(t, err)
				var file map[string]any
				require.NoError(t, yaml.Unmarshal(data, &file))
				assert.Equal(t, map[string]any{"version": "0.0.1", "packageName": "widgets"}, file["typescript"], templateVersion)
				saved[templateVersion] = file["generation"].(map[string]any)
			}

			assert.Equal(t, saved["v1"], saved["v2"])
			for path, want := range tt.wantSaved {
				got, _ := lookupPath(saved["v2"], path)
				assert.Equal(t, want, got, path)
			}
			assert.NotContains(t, saved["v2"], "sdkHooksConfigAccess")
		})
	}
}

func writeCsharpGenYAML(t *testing.T, path, templateVersion string, seed, fixes map[string]any) {
	t.Helper()

	langCfg := map[string]any{
		"version":         "0.0.1",
		"packageName":     "Acme.Widgets",
		"templateVersion": templateVersion,
	}
	maps.Copy(langCfg, seed)
	generation := map[string]any{"sdkClassName": "Widgets"}
	if fixes != nil {
		generation["fixes"] = fixes
	}
	data, err := yaml.Marshal(map[string]any{
		"configVersion": config.Version,
		"generation":    generation,
		"csharp":        langCfg,
	})
	require.NoError(t, err)
	require.NoError(t, os.MkdirAll(filepath.Dir(path), 0o755))
	require.NoError(t, os.WriteFile(path, data, 0o644))
}
