package snapshots

import (
	"context"
	"path/filepath"
	"testing"

	generationaccess "github.com/speakeasy-api/generation-context/access"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/generate"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/generate/snapshots/snaptest"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/logging"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap/zapcore"
)

func TestSnapGoQualifiedEnumDeclarationCollision(t *testing.T) {
	t.Parallel()

	t.Run("enum and generated component share a type name", func(t *testing.T) {
		t.Parallel()
		dir := t.TempDir()
		snaptest.WriteGenYaml(t, dir, `generation:
  nameResolution: qualified
go:
  packageName: github.com/example/test
`)
		generator, err := generate.New(generate.WithLogger(logging.NewLogger(zapcore.WarnLevel)))
		require.NoError(t, err)
		ctx := generationaccess.WithDirect(context.Background(), generationaccess.ElectAGPL())
		spec := enumDeclarationCollisionSpec(`    Widget:
      x-speakeasy-model-namespace: outer
      type: object
      properties:
        mode: {$ref: '#/components/schemas/HttpMetadata'}
    HttpMetadata: {type: string, enum: [a, b], x-speakeasy-model-namespace: Components}
`)
		require.Empty(t, generator.Generate(ctx, []byte(spec), "test-schema.yaml", "go", dir, false, true))
		require.Empty(t, generator.GetWarnings())

		requireDeclarations(t, dir, "httpmetadata.go", `^type HTTPMetadata struct`)
		requireDeclarations(t, dir, "httpmetadata1.go", `^type HTTPMetadata1 string`)
		requireFileDeclarations(t, filepath.Join(dir, "models", "outer", "widget.go"), `^\s+Mode\s+\*components\.HTTPMetadata1\s`)
	})
}
