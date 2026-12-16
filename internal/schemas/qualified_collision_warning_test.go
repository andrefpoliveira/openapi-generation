package schemas

import (
	"regexp"
	"testing"

	"github.com/speakeasy-api/openapi-generation/v2/internal/ast"
	config "github.com/speakeasy-api/sdk-gen-config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestQualifiedCollisionWarning(t *testing.T) {
	const compactRoot = `Root:
  type: object
  properties:
    payload:
      $ref: '#/components/schemas/Payload'
Payload: {type: object, properties: {foo_bar: {type: object, properties: {price: {type: integer}}}, foo: {type: object, properties: {bar: {type: object, properties: {size: {type: number}}}}}}}
`

	const referenceRoot = `Root:
  type: object
  properties:
    foo:
      $ref: '#/components/schemas/Foo'
FooBar:
  type: object
  properties:
    size:
      type: integer
`
	const inlineBar = `    bar:
      type: object
      properties:
        item:
          $ref: '#/components/schemas/FooBar'
`
	const titledInlineBar = `    bar:
      title: Details
      type: object
      properties:
        item:
          $ref: '#/components/schemas/FooBar'
`
	const componentRef = `    other:
      $ref: '#/components/schemas/FooBar'
`
	const foo = `Foo:
  type: object
  properties:
`

	tests := []struct {
		name         string
		schemas      string
		wantNames    []string
		wantNoNames  []string
		wantBar      string
		wantOther    string
		wantWarnings []string
		wantEntries  map[string]int
	}{
		{
			name:         "schemas on one line are listed separately",
			schemas:      compactRoot,
			wantNames:    []string{"payloadfoobar1", "payloadfoobar2"},
			wantNoNames:  []string{"payloadfoobar"},
			wantWarnings: []string{"2 schemas"},
			wantEntries:  map[string]int{`inline schema "Payload_foo_bar"`: 2},
		},
		{
			name:         "component renamed after the inline schema referencing it",
			schemas:      referenceRoot + foo + inlineBar + componentRef,
			wantBar:      "FooBar",
			wantOther:    "ItemFooBar",
			wantWarnings: []string{"2 schemas"},
			wantEntries:  map[string]int{`component "FooBar"`: 1, `inline schema "Foo_bar"`: 1},
		},
		{
			name:         "component renamed before the inline schema referencing it",
			schemas:      referenceRoot + foo + componentRef + inlineBar,
			wantBar:      "FooBar",
			wantOther:    "ItemFooBar",
			wantWarnings: []string{"2 schemas"},
			wantEntries:  map[string]int{`component "FooBar"`: 1, `inline schema "Foo_bar"`: 1},
		},
		{
			name:        "title on the inline schema referencing the component",
			schemas:     referenceRoot + foo + titledInlineBar + componentRef,
			wantBar:     "Details",
			wantOther:   "FooBar",
			wantNoNames: []string{"itemfoobar"},
		},
	}

	entry := regexp.MustCompile(`((?:inline schema|component) "[^"]*") \[line (\d+):(\d+)\]`)

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := resolveNamingWalks(t, tt.schemas, config.NameResolutionQualified, true, namingWalk{
				root:  "Root",
				stack: ast.ContextStack{{Type: ast.ContextTypeOperation, Identifier: "root"}},
			})
			assertOneDeclarationPerName(t, result.all)
			if tt.wantBar != "" {
				foo := propertyType(t, result.roots[0], "foo")
				bar := propertyType(t, foo, "bar")
				other := propertyType(t, foo, "other")
				assertTypeName(t, tt.wantBar, bar)
				assertTypeName(t, tt.wantOther, other)
				assert.Same(t, other, propertyType(t, bar, "item"))
			}
			names, warnings := registeredNames(result.all), result.warnings

			for _, name := range tt.wantNames {
				assert.True(t, names[name], "expected %q, got names: %v", name, names)
			}
			for _, name := range tt.wantNoNames {
				assert.False(t, names[name], "unexpected %q, got names: %v", name, names)
			}

			if len(tt.wantWarnings) == 0 {
				assert.Empty(t, warnings)
				return
			}
			require.Len(t, warnings, 1)
			for _, want := range tt.wantWarnings {
				require.ErrorContains(t, warnings[0], want)
			}

			entries := map[string]int{}
			positions := map[string]bool{}
			for _, m := range entry.FindAllStringSubmatch(warnings[0].Error(), -1) {
				entries[m[1]]++
				position := m[1] + " " + m[2] + ":" + m[3]
				assert.False(t, positions[position], "listed twice: %s", position)
				positions[position] = true
			}
			assert.Equal(t, tt.wantEntries, entries, warnings[0].Error())
		})
	}
}
