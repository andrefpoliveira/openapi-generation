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

	for _, tt := range []struct {
		name, mode, schemas, file, warning string
	}{
		{
			name: "inline object qualified like the generated component",
			mode: "qualified",
			schemas: `    Widget:
      type: object
      properties:
        http: {$ref: '#/components/schemas/HTTP'}
    HTTP:
      type: object
      properties:
        metadata: {type: object, properties: {duration: {type: integer}}}
`,
			file:    "http.go",
			warning: `inline schema "HTTP_metadata" [line 24:19], generated type "HTTPMetadata"`,
		},
		{
			name: "component named like the generated component",
			mode: "shortest",
			schemas: `    Widget:
      type: object
      properties:
        metadata: {$ref: '#/components/schemas/HTTPMetadata'}
    HTTPMetadata: {type: object, properties: {duration: {type: integer}}}
`,
			file: "httpmetadata1.go",
		},
	} {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			dir := t.TempDir()
			snaptest.WriteGenYaml(t, dir, `generation:
  nameResolution: `+tt.mode+`
go:
  packageName: github.com/example/test
`)
			generator, err := generate.New(generate.WithLogger(logging.NewLogger(zapcore.WarnLevel)))
			require.NoError(t, err)
			ctx := generationaccess.WithDirect(context.Background(), generationaccess.ElectAGPL())
			require.Empty(t, generator.Generate(ctx, []byte(enumDeclarationCollisionSpec(tt.schemas)), "test-schema.yaml", "go", dir, false, true))

			if tt.warning == "" {
				require.Empty(t, generator.GetWarnings())
			} else {
				require.Len(t, generator.GetWarnings(), 1)
				require.ErrorContains(t, generator.GetWarnings()[0], tt.warning)
			}
			requireDeclarations(t, dir, "httpmetadata.go", `^type HTTPMetadata struct`, `^\s+Response\s+\*http\.Response\s`)
			requireDeclarations(t, dir, tt.file, `^type HTTPMetadata1 struct`, `^\s+Duration\s+\*int64\s`)
		})
	}
}
