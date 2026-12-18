package targetconfig_test

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	generationaccess "github.com/speakeasy-api/generation-context/access"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/generate"
	"github.com/stretchr/testify/require"
)

func TestCsharpAcceptHeaderOverloadsOption(t *testing.T) {
	spec, err := os.ReadFile(filepath.Join("testdata", "csharp-accept-header-override", "openapi.yaml"))
	require.NoError(t, err)

	const baseConfig = `configVersion: 2.0.0
generation:
  sdkClassName: SDK
csharp:
  version: 0.0.1
  packageName: Widgets
  dotnetVersion: net8.0
`
	const (
		enabled   = "  acceptHeaderOverloads: true\n"
		disabled  = "  acceptHeaderOverloads: false\n"
		omitted   = ""
		untouched = "untouched"
	)

	type step struct {
		option      string
		wantEnabled bool
		wantVersion string
	}
	cases := []struct {
		name  string
		steps []step
	}{
		{name: "omitted in a new SDK", steps: []step{{omitted, true, "0.0.1"}, {untouched, true, "0.0.1"}}},
		{name: "omitted in an existing SDK", steps: []step{{disabled, false, "0.0.1"}, {omitted, false, "0.0.1"}}},
		{name: "enabled in an existing SDK", steps: []step{{disabled, false, "0.0.1"}, {enabled, true, "0.1.0"}, {untouched, true, "0.1.0"}}},
		{name: "disabled in a new SDK", steps: []step{{disabled, false, "0.0.1"}, {untouched, false, "0.0.1"}}},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			sdkDir := t.TempDir()
			genYaml := filepath.Join(sdkDir, ".speakeasy", "gen.yaml")
			require.NoError(t, os.MkdirAll(filepath.Dir(genYaml), 0o755))
			require.NoError(t, os.WriteFile(genYaml, []byte(baseConfig), 0o644))

			for i, step := range tc.steps {
				saved, err := os.ReadFile(genYaml)
				require.NoError(t, err)
				if step.option != untouched {
					config := strings.NewReplacer(enabled, "", disabled, "").Replace(string(saved))
					config = strings.Replace(config, "csharp:\n", "csharp:\n"+step.option, 1)
					require.NoError(t, os.WriteFile(genYaml, []byte(config), 0o644))
				}

				generator, err := generate.New()
				require.NoError(t, err)
				ctx := generationaccess.WithDirect(context.Background(), generationaccess.ElectAGPL())
				require.Empty(t, generator.Generate(ctx, spec, "openapi.yaml", "csharp", sdkDir, false, false), "step %d", i)

				saved, err = os.ReadFile(genYaml)
				require.NoError(t, err)
				require.Contains(t, string(saved), "  version: "+step.wantVersion+"\n", "step %d", i)
				lock, err := os.ReadFile(filepath.Join(sdkDir, ".speakeasy", "gen.lock"))
				require.NoError(t, err)
				sdk, err := os.ReadFile(filepath.Join(sdkDir, "src", "Widgets", "SDK.cs"))
				require.NoError(t, err)
				docs, err := os.ReadFile(filepath.Join(sdkDir, "docs", "sdks", "sdk", "README.md"))
				require.NoError(t, err)
				enum := filepath.Join(sdkDir, "src", "Widgets", "Models", "Requests", "GetWidgetAcceptEnum.cs")
				if step.wantEnabled {
					require.Contains(t, string(saved), enabled, "step %d", i)
					require.Contains(t, string(lock), "    acceptHeaders: ", "step %d", i)
					require.FileExists(t, enum, "step %d", i)
					require.Contains(t, string(sdk), "GetWidgetAcceptEnum acceptHeaderOverride", "step %d", i)
					require.Contains(t, string(docs), "*GetWidgetAcceptEnum*", "step %d", i)
				} else {
					require.Contains(t, string(saved), disabled, "step %d", i)
					require.NotContains(t, string(lock), "acceptHeaders", "step %d", i)
					require.NoFileExists(t, enum, "step %d", i)
					require.NotContains(t, string(sdk), "acceptHeaderOverride2", "step %d", i)
					require.NotContains(t, string(sdk), "AcceptEnum acceptHeaderOverride", "step %d", i)
					require.NotContains(t, string(sdk), "InternalAsync(", "step %d", i)
					require.NotContains(t, string(sdk), `Headers.Remove("Accept")`, "step %d", i)
					require.NotContains(t, string(docs), "The response content type to request", "step %d", i)
				}
			}
		})
	}
}

func TestCsharpAcceptHeaderOverloadsDisabledKeepsFlatResponses(t *testing.T) {
	spec, err := os.ReadFile(filepath.Join("testdata", "csharp-accept-header-override", "openapi-flat.yaml"))
	require.NoError(t, err)

	sdkDir := t.TempDir()
	genYaml := filepath.Join(sdkDir, ".speakeasy", "gen.yaml")
	require.NoError(t, os.MkdirAll(filepath.Dir(genYaml), 0o755))
	require.NoError(t, os.WriteFile(genYaml, []byte(`configVersion: 2.0.0
generation:
  sdkClassName: SDK
csharp:
  version: 0.0.1
  packageName: Widgets
  dotnetVersion: net8.0
  responseFormat: flat
  acceptHeaderOverloads: false
`), 0o644))

	generator, err := generate.New()
	require.NoError(t, err)
	ctx := generationaccess.WithDirect(context.Background(), generationaccess.ElectAGPL())
	require.Empty(t, generator.Generate(ctx, spec, "openapi.yaml", "csharp", sdkDir, false, false))

	sdk, err := os.ReadFile(filepath.Join(sdkDir, "src", "Widgets", "SDK.cs"))
	require.NoError(t, err)
	for _, create := range []string{"GetWidgetResponse.CreateStr(", "GetReportResponse.CreateBytes("} {
		require.Contains(t, string(sdk), create)
		require.NotContains(t, string(sdk), "return "+create)
	}
}

func TestCsharpV2OverridesDisabledAcceptHeaderOverloads(t *testing.T) {
	spec, err := os.ReadFile(filepath.Join("testdata", "csharp-accept-header-override", "openapi.yaml"))
	require.NoError(t, err)

	sdkDir := t.TempDir()
	genYaml := filepath.Join(sdkDir, ".speakeasy", "gen.yaml")
	require.NoError(t, os.MkdirAll(filepath.Dir(genYaml), 0o755))
	require.NoError(t, os.WriteFile(genYaml, []byte(`configVersion: 2.0.0
generation:
  sdkClassName: SDK
csharp:
  version: 0.0.1
  templateVersion: v2
  packageName: Widgets
  dotnetVersion: net8.0
  acceptHeaderOverloads: false
`), 0o644))

	generator, err := generate.New()
	require.NoError(t, err)
	ctx := generationaccess.WithDirect(context.Background(), generationaccess.ElectAGPL())
	require.Empty(t, generator.Generate(ctx, spec, "openapi.yaml", "csharp", sdkDir, false, false))

	saved, err := os.ReadFile(genYaml)
	require.NoError(t, err)
	require.NotContains(t, string(saved), "acceptHeaderOverloads")
	lock, err := os.ReadFile(filepath.Join(sdkDir, ".speakeasy", "gen.lock"))
	require.NoError(t, err)
	require.Contains(t, string(lock), "    acceptHeaders: ")
	require.FileExists(t, filepath.Join(sdkDir, "src", "Widgets", "Models", "Requests", "GetWidgetAcceptEnum.cs"))
}

func TestCsharpAcceptHeaderOverloadsDocumentsOptionalRequestAfterSelection(t *testing.T) {
	spec, err := os.ReadFile(filepath.Join("testdata", "csharp-accept-header-override", "openapi.yaml"))
	require.NoError(t, err)

	sdkDir := t.TempDir()
	genYaml := filepath.Join(sdkDir, ".speakeasy", "gen.yaml")
	require.NoError(t, os.MkdirAll(filepath.Dir(genYaml), 0o755))
	require.NoError(t, os.WriteFile(genYaml, []byte(`configVersion: 2.0.0
generation:
  sdkClassName: SDK
csharp:
  version: 0.0.1
  packageName: Widgets
  dotnetVersion: net8.0
  maxMethodParams: 0
  acceptHeaderOverloads: true
`), 0o644))

	generator, err := generate.New()
	require.NoError(t, err)
	ctx := generationaccess.WithDirect(context.Background(), generationaccess.ElectAGPL())
	require.Empty(t, generator.Generate(ctx, spec, "openapi.yaml", "csharp", sdkDir, false, false))

	sdk, err := os.ReadFile(filepath.Join(sdkDir, "src", "Widgets", "SDK.cs"))
	require.NoError(t, err)
	require.Regexp(t, `GetReportAcceptEnum\w* acceptHeaderOverride,\s+GetReportRequest\? request = null`, string(sdk))

	docs, err := os.ReadFile(filepath.Join(sdkDir, "docs", "sdks", "sdk", "README.md"))
	require.NoError(t, err)
	_, report, found := strings.Cut(string(docs), "## GetReport")
	require.True(t, found)
	report, _, _ = strings.Cut(report, "\n## ")
	selection := strings.Index(report, "| `acceptHeaderOverride` ")
	request := strings.Index(report, "| `request` ")
	require.NotEqual(t, -1, selection)
	require.NotEqual(t, -1, request)
	require.Less(t, selection, request)
}
