package generate

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"testing"

	generationaccess "github.com/speakeasy-api/generation-context/access"
	config "github.com/speakeasy-api/sdk-gen-config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"go.yaml.in/yaml/v3"
)

func TestQualifiedNamingReferenceInitAndSave(t *testing.T) {
	targets := append(GetSupportedSDKTargetNames(), GetSupportedMCPTargetNames()...)
	targets = append(targets, GetSupportedTerraformTargetNames()...)
	for _, target := range targets {
		t.Run(target, func(t *testing.T) {
			for _, naming := range []struct {
				name string
				yaml string
			}{
				{name: "omitted"},
				{name: "legacy flags", yaml: "  fixes:\n    nameResolutionDec2023: false\n    nameResolutionFeb2025: false\n"},
				{name: "legacy", yaml: "  nameResolution: legacy\n"},
				{name: "ordered", yaml: "  nameResolution: ordered\n"},
				{name: "shortest", yaml: "  nameResolution: shortest\n"},
				{name: "qualified", yaml: "  nameResolution: qualified\n"},
			} {
				t.Run(naming.name, func(t *testing.T) {
					outDir := t.TempDir()
					genYAMLPath := filepath.Join(outDir, ".speakeasy", "gen.yaml")
					require.NoError(t, os.MkdirAll(filepath.Dir(genYAMLPath), 0o755))
					data := fmt.Sprintf("configVersion: %s\ngeneration:\n  sdkClassName: Widgets\n%s%s:\n  version: 1.0.0\n", config.Version, naming.yaml, target)
					require.NoError(t, os.WriteFile(genYAMLPath, []byte(data), 0o644))

					ctx, err := resolveGenerationAccess(generationaccess.WithDirect(context.Background()), target, true)
					require.NoError(t, err)
					g, err := New()
					require.NoError(t, err)
					require.NoError(t, g.Init(ctx, target, outDir))
					assert.Equal(t, config.NameResolutionQualified, g.subsystem.Config.Generation.GetNameResolution())
					assert.True(t, g.subsystem.Config.Generation.Fixes.NameResolutionDec2023)
					assert.True(t, g.subsystem.Config.Generation.Fixes.NameResolutionFeb2025)

					_, errs := g.saveConfig(ctx)
					require.Empty(t, errs)
					savedData, err := os.ReadFile(genYAMLPath)
					require.NoError(t, err)
					var saved config.Configuration
					require.NoError(t, yaml.Unmarshal(savedData, &saved))
					assert.Equal(t, config.NameResolutionQualified, saved.Generation.NameResolution)
					assert.True(t, saved.Generation.Fixes.NameResolutionDec2023)
					assert.True(t, saved.Generation.Fixes.NameResolutionFeb2025)
				})
			}
		})
	}
}
