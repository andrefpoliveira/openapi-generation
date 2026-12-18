//go:build dotnet

package targetconfig_test

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	generationaccess "github.com/speakeasy-api/generation-context/access"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/generate"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/generate/snapshots/snaptest"
	"github.com/stretchr/testify/require"
)

// Requires a .NET SDK matching dotnetVersion; run with -tags dotnet.
func TestCsharpAcceptHeaderOverride(t *testing.T) {
	testdata, err := filepath.Abs(filepath.Join("testdata", "csharp-accept-header-override"))
	require.NoError(t, err)

	cases := []struct {
		name    string
		spec    string
		options string
		probe   string
	}{
		{
			name:    "v2 params-object",
			options: "\n  templateVersion: v2\n  bodyVariantOverloads: true",
			probe:   "OptionsProbe.cs",
		},
		{
			name:    "v2 positional",
			options: "\n  templateVersion: v2\n  bodyVariantOverloads: true\n  methodSignature: positional",
			probe:   "PositionalProbe.cs",
		},
		{
			name:    "v1",
			options: "\n  bodyVariantOverloads: true\n  acceptHeaderOverloads: true",
			probe:   "PositionalProbe.cs",
		},
		{
			name:    "v2 positional flat",
			spec:    "openapi-flat.yaml",
			options: "\n  templateVersion: v2\n  methodSignature: positional\n  responseFormat: flat",
			probe:   "FlatProbe.cs",
		},
		{
			name:    "v1 flat",
			spec:    "openapi-flat.yaml",
			options: "\n  acceptHeaderOverloads: true\n  responseFormat: flat",
			probe:   "FlatProbe.cs",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			specFile := tc.spec
			if specFile == "" {
				specFile = "openapi.yaml"
			}
			spec, err := os.ReadFile(filepath.Join(testdata, specFile))
			require.NoError(t, err)

			sdkDir := t.TempDir()
			target, _ := snaptest.WriteGenYaml(t, sdkDir, `csharp:
  packageName: Widgets
  dotnetVersion: net8.0`+tc.options+`
`)
			generator, err := generate.New()
			require.NoError(t, err)
			ctx := generationaccess.WithDirect(context.Background(), generationaccess.ElectAGPL())
			require.Empty(t, generator.Generate(ctx, spec, "openapi.yaml", target, sdkDir, false, false))

			probeDir := t.TempDir()
			require.NoError(t, os.WriteFile(filepath.Join(probeDir, "Probe.csproj"), []byte(`<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <Nullable>enable</Nullable>
    <EnableDefaultCompileItems>false</EnableDefaultCompileItems>
  </PropertyGroup>
  <ItemGroup>
    <Compile Include="`+filepath.Join(testdata, "AcceptServer.cs")+`" />
    <Compile Include="`+filepath.Join(testdata, tc.probe)+`" />
    <ProjectReference Include="`+filepath.Join(sdkDir, "src", "Widgets", "Widgets.csproj")+`" />
  </ItemGroup>
</Project>
`), 0o644))

			run := exec.Command("dotnet", "run", "--project", filepath.Join(probeDir, "Probe.csproj"), "-nologo")
			run.Dir = probeDir
			output, err := run.CombinedOutput()
			require.NoError(t, err, string(output))
			require.Contains(t, string(output), "OK")
		})
	}
}
