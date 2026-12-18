package snapshots

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"testing"

	generationaccess "github.com/speakeasy-api/generation-context/access"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/generate"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/generate/snapshots/snaptest"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/logging"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap/zapcore"
)

const terraformTypeFileNamesSpec = `openapi: 3.1.0
info: {title: Terraform type file names, version: 1.0.0}
servers: [{url: https://api.example.com}]
paths:
  /widgets:
    post:
      operationId: createWidget
      x-speakeasy-entity-operation: Widget#create
      requestBody:
        required: true
        content:
          application/json:
            schema: {$ref: '#/components/schemas/Widget'}
      responses:
        "200":
          description: OK
          content:
            application/json:
              schema: {$ref: '#/components/schemas/Widget'}
  /widgets/{id}:
    get:
      operationId: getWidget
      x-speakeasy-entity-operation: Widget#read
      parameters:
        - {name: id, in: path, required: true, schema: {type: string}}
      responses:
        "200":
          description: OK
          content:
            application/json:
              schema: {$ref: '#/components/schemas/Widget'}
components:
  schemas:
    Widget:
      type: object
      x-speakeasy-entity: Widget
      properties:
        id: {type: string, readOnly: true}
`

const terraformConstrainedTypeFileProperties = `        js: {type: object, properties: {enabled: {type: boolean}}}
        amd64: {type: object, properties: {cores: {type: integer}}}
        linux_arm64: {type: object, properties: {image: {type: string}}}
        test: {type: object, properties: {name: {type: string}}}
        jsx: {type: object, properties: {pragma: {type: string}}}
`

const terraformTakenTypeFileProperties = `        js: {type: object, properties: {enabled: {type: boolean}}}
        js_model: {type: object, properties: {version: {type: integer}}}
        linux_arm64: {type: object, properties: {image: {type: string}}}
        linux_arm64_model: {type: object, properties: {tag: {type: string}}}
`

func TestSnapTerraformTypeFileNamesAvoidBuildConstraints(t *testing.T) {
	t.Parallel()

	for _, tt := range []struct {
		name       string
		mode       string
		properties string
		files      []string
		types      map[string]string
	}{
		{name: "qualified", mode: "qualified", properties: terraformConstrainedTypeFileProperties, files: []string{"widget_amd64_model.go", "widget_js_model.go", "widget_jsx.go", "widget_linux_arm64_model.go", "widget_test_model.go"}},
		{name: "shortest", mode: "shortest", properties: terraformConstrainedTypeFileProperties, files: []string{"amd64.go", "js.go", "jsx.go", "linux_arm64_model.go", "test.go"}},
		{
			name: "qualified with taken file name", mode: "qualified", properties: terraformTakenTypeFileProperties,
			files: []string{"widget_js_model.go", "widget_js_model2.go", "widget_linux_arm64_model.go", "widget_linux_arm64_model2.go"},
			types: map[string]string{"widget_js_model.go": "WidgetJsModel", "widget_js_model2.go": "WidgetJs", "widget_linux_arm64_model.go": "WidgetLinuxArm64Model", "widget_linux_arm64_model2.go": "WidgetLinuxArm64"},
		},
		{
			name: "shortest with taken file name", mode: "shortest", properties: terraformTakenTypeFileProperties,
			files: []string{"js.go", "js_model.go", "linux_arm64_model.go", "linux_arm64_model2.go"},
			types: map[string]string{"js.go": "Js", "js_model.go": "JsModel", "linux_arm64_model.go": "LinuxArm64Model", "linux_arm64_model2.go": "LinuxArm64"},
		},
	} {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			dir := t.TempDir()
			snaptest.WriteGenYaml(t, dir, `generation:
  nameResolution: `+tt.mode+`
terraform:
  packageName: widgets
`)
			generator, err := generate.New(generate.WithLogger(logging.NewLogger(zapcore.WarnLevel)))
			require.NoError(t, err)
			ctx := generationaccess.WithDirect(context.Background(), generationaccess.ElectAGPL())
			require.Empty(t, generator.Generate(ctx, []byte(terraformTypeFileNamesSpec+tt.properties), "test-schema.yaml", "terraform", dir, false, true))

			typesDir := filepath.Join(dir, "internal", "provider", "types")
			entries, err := os.ReadDir(typesDir)
			require.NoError(t, err)
			files := make([]string, 0, len(entries))
			for _, entry := range entries {
				files = append(files, entry.Name())
			}
			slices.Sort(files)
			assert.Equal(t, tt.files, files)

			for file, typeName := range tt.types {
				content, err := os.ReadFile(filepath.Join(typesDir, file))
				require.NoError(t, err)
				assert.Contains(t, string(content), "type "+typeName+" struct")
			}
		})
	}
}
