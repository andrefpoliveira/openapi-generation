package schemas

import (
	"fmt"
	"testing"

	"github.com/speakeasy-api/openapi-generation/v2/internal/ast"
	config "github.com/speakeasy-api/sdk-gen-config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func additionalPropertiesValueType(t *testing.T, owner *ast.TypeDef) *ast.TypeDef {
	t.Helper()

	require.NotNil(t, owner)
	for _, field := range owner.Fields {
		if field.IsAdditionalProperties {
			require.NotNil(t, field.Type)
			require.Equal(t, ast.DataTypeMap, field.Type.Type)
			require.NotNil(t, field.Type.ItemType)
			return field.Type.ItemType
		}
	}
	require.Failf(t, "missing additional properties field", "%s has no additional properties field", owner.Name)
	return nil
}

func assertTypeName(t *testing.T, want string, td *ast.TypeDef) {
	t.Helper()

	require.NotNil(t, td)
	assert.Equal(t, normalizeTestName(want), normalizeTestName(td.Name), "type %q", td.Name)
}

func additionalPropertiesOperationWalk(root, operationID string) namingWalk {
	stack := ast.ContextStack{}
	stack.AppendOperation(operationID)
	stack.AppendRequestBody()
	stack.AppendRequestMediaType("application/json", config.NameResolutionQualified)

	return namingWalk{root: root, scope: ast.ScopeOperations, stack: stack}
}

var additionalPropertiesComponentWalk = namingWalk{
	root:  "Wrapper",
	stack: ast.ContextStack{{Type: ast.ContextTypeOperation, Identifier: "widget"}},
}

const (
	additionalPropertiesModeValue = `{type: object, properties: {mode: {type: string, enum: [low, high]}}}`

	additionalPropertiesComponentSpec = `Wrapper:
  type: object
  properties:
    root: {$ref: '#/components/schemas/Root'}
Root:
  type: object
  properties:
    prefs:
      %s
Entry: ` + additionalPropertiesModeValue + `
`
)

// A titled object that declares properties and typed additionalProperties emits
// two classes. The title names the object and roots its own properties; the
// additionalProperties value must not take the title as well.
func TestQualifiedAdditionalProperties_TitledOperationBody(t *testing.T) {
	const schemasYAML = `Payload:
  title: Preferences
  type: object
  properties:
    label: {type: string}
    kind: {type: string, enum: [basic, full]}
  additionalProperties: ` + additionalPropertiesModeValue + `
`

	result := resolveNamingWalks(t, schemasYAML, config.NameResolutionQualified, false, additionalPropertiesOperationWalk("Payload", "widget"))

	request := result.roots[0]
	assertTypeName(t, "Preferences", request)
	assertTypeName(t, "PreferencesKind", propertyType(t, request, "kind"))

	value := additionalPropertiesValueType(t, request)
	assertTypeName(t, "RequestBody", value)
	assertTypeName(t, "Mode", propertyType(t, value, "mode"))

	assertOneDeclarationPerName(t, result.all)
}

func TestQualifiedAdditionalProperties_TwoTitledOperationBodies(t *testing.T) {
	const schemasYAML = `WidgetPayload:
  title: Preferences
  type: object
  properties: {label: {type: string}}
  additionalProperties: {type: object, properties: {mode: {type: string}}}
SettingsPayload:
  title: Settings
  type: object
  properties: {label: {type: string}}
  additionalProperties: {type: object, properties: {level: {type: string}}}
`

	result := resolveNamingWalks(t, schemasYAML, config.NameResolutionQualified, false,
		additionalPropertiesOperationWalk("WidgetPayload", "widget"),
		additionalPropertiesOperationWalk("SettingsPayload", "updateSettings"),
	)

	widget, settings := result.roots[0], result.roots[1]
	assertTypeName(t, "Preferences", widget)
	assertTypeName(t, "Settings", settings)
	assertTypeName(t, "WidgetRequestBody", additionalPropertiesValueType(t, widget))
	assertTypeName(t, "UpdateSettingsRequestBody", additionalPropertiesValueType(t, settings))

	assertOneDeclarationPerName(t, result.all)
}

func TestQualifiedAdditionalProperties_ArrayValue(t *testing.T) {
	for _, tt := range []struct{ title, item string }{
		{"RootPref", "RootPrefAdditionalProperty"},
		{"RootPrefs", "RootPref"},
	} {
		t.Run(tt.title, func(t *testing.T) {
			prefs := fmt.Sprintf(`title: %s
      type: object
      properties: {label: {type: string}}
      additionalProperties: {type: array, items: %s}`, tt.title, additionalPropertiesModeValue)
			result := resolveNamingWalks(t, fmt.Sprintf(additionalPropertiesComponentSpec, prefs), config.NameResolutionQualified, false, additionalPropertiesComponentWalk)
			owner := propertyType(t, propertyType(t, result.roots[0], "root"), "prefs")
			assertTypeName(t, tt.title, owner)
			assertTypeName(t, tt.item, additionalPropertiesValueType(t, owner).ItemType)
			assert.Empty(t, result.warnings)
		})
	}
}

func TestQualifiedAdditionalProperties_ArrayInsideMap(t *testing.T) {
	for _, tt := range []struct{ title, item string }{
		{"RootPref", "RootPrefAdditionalProperty"},
		{"RootPrefs", "RootPref"},
	} {
		t.Run(tt.title, func(t *testing.T) {
			prefs := fmt.Sprintf(`title: %s
      type: object
      properties: {label: {type: string}}
      additionalProperties:
        type: object
        additionalProperties: {type: array, items: %s}`, tt.title, additionalPropertiesModeValue)
			result := resolveNamingWalks(t, fmt.Sprintf(additionalPropertiesComponentSpec, prefs), config.NameResolutionQualified, false, additionalPropertiesComponentWalk)
			owner := propertyType(t, propertyType(t, result.roots[0], "root"), "prefs")
			assertTypeName(t, tt.title, owner)

			value := additionalPropertiesValueType(t, owner)
			require.Equal(t, ast.DataTypeMap, value.Type)
			require.NotNil(t, value.ItemType)
			require.Equal(t, ast.DataTypeArray, value.ItemType.Type)
			item := value.ItemType.ItemType
			assertTypeName(t, tt.item, item)
			assertTypeName(t, tt.item+"Mode", propertyType(t, item, "mode"))
			assertOneDeclarationPerName(t, result.all)
			assert.Empty(t, result.warnings)
		})
	}
}

func TestQualifiedAdditionalProperties_ClosedEmptyObjectValue(t *testing.T) {
	const closed = `{type: object, additionalProperties: false}`
	for _, tt := range []struct{ name, title, value, wantValue string }{
		{"direct", "RootPrefs", closed, "RootPrefsAdditionalProperty"},
		{"inside a map", "RootPrefs", `{type: object, additionalProperties: ` + closed + `}`, "RootPrefsAdditionalProperty"},
		{"inside an array", "RootPref", `{type: array, items: ` + closed + `}`, "RootPrefAdditionalProperty"},
		{"without a matching title", "Preferences", closed, "RootPrefs"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			prefs := fmt.Sprintf(`title: %s
      type: object
      properties: {label: {type: string}}
      additionalProperties: %s`, tt.title, tt.value)
			result := resolveNamingWalks(t, fmt.Sprintf(additionalPropertiesComponentSpec, prefs), config.NameResolutionQualified, false, additionalPropertiesComponentWalk)
			owner := propertyType(t, propertyType(t, result.roots[0], "root"), "prefs")
			assert.Equal(t, ast.DataTypeClass, owner.Type)
			assertTypeName(t, tt.title, owner)

			value := additionalPropertiesValueType(t, owner)
			for value.Type == ast.DataTypeMap || value.Type == ast.DataTypeArray {
				require.NotNil(t, value.ItemType)
				value = value.ItemType
			}
			assert.Equal(t, ast.DataTypeClass, value.Type)
			assertTypeName(t, tt.wantValue, value)
			assertOneDeclarationPerName(t, result.all)
			assert.Empty(t, result.warnings)
		})
	}
}

func TestQualifiedAdditionalProperties_TitledPropertyOfComponent(t *testing.T) {
	tests := []struct {
		name          string
		title         string
		value         string
		wantValue     string
		wantValueMode string
	}{
		{
			name:          "unnamed value keeps its property path name",
			title:         "Preferences",
			value:         additionalPropertiesModeValue,
			wantValue:     "RootPrefs",
			wantValueMode: "RootPrefsMode",
		},
		{
			name:          "unnamed value whose property path name matches the title",
			title:         "RootPrefs",
			value:         additionalPropertiesModeValue,
			wantValue:     "RootPrefsAdditionalProperty",
			wantValueMode: "RootPrefsAdditionalPropertyMode",
		},
		{
			name:          "value with fixed properties declares its own class",
			title:         "RootPrefs",
			value:         `{type: object, properties: {mode: {type: string, enum: [low, high]}}, additionalProperties: {$ref: '#/components/schemas/Entry'}}`,
			wantValue:     "RootPrefsAdditionalProperty",
			wantValueMode: "RootPrefsAdditionalPropertyMode",
		},
		{
			name:          "titled value keeps its title",
			title:         "RootPrefs",
			value:         `{title: RootPrefsEntry, type: object, properties: {mode: {type: string, enum: [low, high]}}}`,
			wantValue:     "RootPrefsEntry",
			wantValueMode: "RootPrefsEntryMode",
		},
		{
			name:          "referenced value keeps its component name",
			title:         "RootPrefs",
			value:         `{$ref: '#/components/schemas/Entry'}`,
			wantValue:     "Entry",
			wantValueMode: "EntryMode",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			prefs := fmt.Sprintf(`title: %s
      type: object
      properties:
        label: {type: string}
        kind: {type: string, enum: [basic, full]}
      additionalProperties: %s`, tt.title, tt.value)

			result := resolveNamingWalks(t, fmt.Sprintf(additionalPropertiesComponentSpec, prefs), config.NameResolutionQualified, false, additionalPropertiesComponentWalk)

			root := propertyType(t, result.roots[0], "root")
			assertTypeName(t, "Root", root)

			prefsType := propertyType(t, root, "prefs")
			assert.Equal(t, ast.DataTypeClass, prefsType.Type)
			assertTypeName(t, tt.title, prefsType)
			assertTypeName(t, tt.title+"Kind", propertyType(t, prefsType, "kind"))

			value := additionalPropertiesValueType(t, prefsType)
			assertTypeName(t, tt.wantValue, value)
			assertTypeName(t, tt.wantValueMode, propertyType(t, value, "mode"))

			assertOneDeclarationPerName(t, result.all)
			assert.Empty(t, result.warnings)
		})
	}
}

// Without properties the titled object is emitted as a map, so its value is the
// only declared class and keeps the title.
func TestQualifiedAdditionalProperties_TitledPureMap(t *testing.T) {
	prefs := `{title: Preferences, type: object, additionalProperties: ` + additionalPropertiesModeValue + `}`

	result := resolveNamingWalks(t, fmt.Sprintf(additionalPropertiesComponentSpec, prefs), config.NameResolutionQualified, false, additionalPropertiesComponentWalk)

	prefsType := propertyType(t, propertyType(t, result.roots[0], "root"), "prefs")
	require.Equal(t, ast.DataTypeMap, prefsType.Type)
	assertTypeName(t, "Preferences", prefsType.ItemType)
	assertTypeName(t, "PreferencesMode", propertyType(t, prefsType.ItemType, "mode"))

	assertOneDeclarationPerName(t, result.all)
	assert.Empty(t, result.warnings)
}
