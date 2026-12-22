package snapshots

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/speakeasy-api/openapi-generation/v2/pkg/generate/snapshots/snaptest"
	"github.com/stretchr/testify/require"
)

func TestSnapPySensitiveQueryParameterOnly(t *testing.T) {
	t.Parallel()

	shouldCompile := false
	snaptest.DoTestSnapshot(t, snaptest.Options{
		Spec: `openapi: 3.0.3
info: {title: Lookup, version: "1.0.0"}
paths:
  /lookup:
    get:
      operationId: lookup
      parameters:
        - name: ticketCode
          in: query
          x-speakeasy-param-sensitive: true
          schema: {type: string}
        - name: page
          in: query
          schema: {type: integer}
      responses:
        "204": {description: Success}
`,
		GenYaml:       "python:\n  packageName: lookupapi\n",
		ShouldCompile: &shouldCompile,
		AfterGenerate: func(t *testing.T, dir string) {
			t.Helper()
			src := filepath.Join(dir, "src", "lookupapi")
			base, err := os.ReadFile(filepath.Join(src, "types", "basemodel.py"))
			require.NoError(t, err)
			require.Contains(t, string(base), "def __repr_args__(")

			request, err := os.ReadFile(filepath.Join(src, "models", "lookupop.py"))
			require.NoError(t, err)
			require.Contains(t, string(request), `frozenset({"ticket_code"})`)
		},
	})
}
