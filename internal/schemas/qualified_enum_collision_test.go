package schemas

import (
	"testing"

	"github.com/speakeasy-api/openapi-generation/v2/internal/ast"
	config "github.com/speakeasy-api/sdk-gen-config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestQualifiedInlineNaming_NumericSuffixSkipsGoEnumConstants(t *testing.T) {
	const root = `Root:
  type: object
  properties:
    original: {$ref: '#/components/schemas/FooBarBaz'}
    added: {$ref: '#/components/schemas/Foo'}
    style: {$ref: '#/components/schemas/FooBar'}
`
	const foo = `FooBarBaz: {type: object, properties: {c: {type: number}}}
Foo:
  type: object
  properties:
    barBaz: {type: object, properties: {a: {type: integer}}}
`
	const inline = root + foo + `    barEnum: {type: object, properties: {extra: {type: boolean}}}
FooBar: {type: string, enum: [baz1, other]}
`
	const withExtra = root + `    extra: {$ref: '#/components/schemas/FooBarEnum'}
`
	const components = foo + `FooBarEnum: {type: object, properties: {extra: {type: boolean}}}
`
	const component = withExtra + components + `FooBar: {type: string, enum: [baz1, other]}
`
	const occupied = withExtra + `    reserved: {$ref: '#/components/schemas/FooBarBaz1'}
` + components + `FooBar: {type: string, enum: [baz2, other]}
FooBarBaz1: {type: object, properties: {d: {type: string}}}
`

	for _, tt := range []struct {
		name       string
		schemas    string
		mode       config.NameResolutionMode
		wantBarBaz string
		wantObject string
	}{
		{"inline object", inline, config.NameResolutionQualified, "FooBarBaz2", "FooBarEnum"},
		{"component object", component, config.NameResolutionQualified, "FooBarBaz2", "FooBarEnum"},
		{"component and enum occupy consecutive suffixes", occupied, config.NameResolutionQualified, "FooBarBaz3", "FooBarEnum"},
		{"shortest", inline, config.NameResolutionShortest, "BarBaz", "BarEnum"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			result := resolveNamingWalks(t, tt.schemas, tt.mode, true, namingWalk{
				root:  "Root",
				stack: ast.ContextStack{{Type: ast.ContextTypeOperation, Identifier: "root"}},
			})
			assertOneDeclarationPerName(t, result.all)
			rootType := result.roots[0]
			assertTypeName(t, "FooBarBaz", propertyType(t, rootType, "original"))
			style := propertyType(t, rootType, "style")
			assert.Equal(t, ast.DataTypeEnum, style.Type)
			assertTypeName(t, "FooBar", style)
			added := propertyType(t, rootType, "added")
			assertTypeName(t, tt.wantBarBaz, propertyType(t, added, "barBaz"))
			var object *ast.TypeDef
			if tt.schemas == inline {
				object = propertyType(t, added, "barEnum")
			} else {
				object = propertyType(t, rootType, "extra")
			}
			assert.Equal(t, ast.DataTypeClass, object.Type)
			assertTypeName(t, tt.wantObject, object)
			if tt.schemas == occupied {
				assertTypeName(t, "FooBarBaz1", propertyType(t, rootType, "reserved"))
			}

			if tt.mode == config.NameResolutionShortest {
				assert.Empty(t, result.warnings)
				return
			}
			require.Len(t, result.warnings, 1)
			require.ErrorContains(t, result.warnings[0], `component "FooBarBaz"`)
			require.ErrorContains(t, result.warnings[0], `inline schema "Foo_barBaz"`)
		})
	}
}
