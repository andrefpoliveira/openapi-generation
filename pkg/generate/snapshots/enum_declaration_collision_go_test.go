package snapshots

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/speakeasy-api/openapi-generation/v2/pkg/generate/snapshots/snaptest"
	"github.com/stretchr/testify/require"
)

func enumDeclarationCollisionSpec(schemas string) string {
	return `openapi: 3.1.0
info: {title: Enum declaration collisions, version: 1.0.0}
servers: [{url: https://api.example.com}]
paths:
  /widgets:
    post:
      operationId: createWidget
      requestBody:
        required: true
        content:
          application/json:
            schema: {$ref: '#/components/schemas/Widget'}
      responses:
        '204': {description: Created}
components:
  schemas:
` + schemas
}

func requireDeclarations(t *testing.T, dir, file string, patterns ...string) {
	t.Helper()
	requireFileDeclarations(t, filepath.Join(dir, "models", "components", file), patterns...)
}

func requireFileDeclarations(t *testing.T, file string, patterns ...string) {
	t.Helper()
	content, err := os.ReadFile(file)
	require.NoError(t, err)
	for _, pattern := range patterns {
		require.Regexp(t, `(?m)`+pattern, string(content), file)
	}
}

func TestSnapGoEnumDeclarationCollision(t *testing.T) {
	t.Parallel()

	for _, order := range []string{"true", "false"} {
		t.Run("enum and object share a file/maintainOpenAPIOrder "+order, func(t *testing.T) {
			t.Parallel()
			snaptest.DoTestSnapshot(t, snaptest.Options{
				Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        type: {$ref: '#/components/schemas/EventType'}
        created: {$ref: '#/components/schemas/EventTypeOrderCreated'}
        legacy: {$ref: '#/components/schemas/EventTypeEnum'}
    EventType: {type: string, enum: [order_created, order_cancelled]}
    EventTypeOrderCreated: {type: object, properties: {id: {type: string}}}
    EventTypeEnum: {type: object, properties: {code: {type: integer}}}
`),
				GenYaml: `generation:
  maintainOpenAPIOrder: ` + order + `
go:
  packageName: github.com/example/test
`,
				AfterGenerate: func(t *testing.T, tempDir string) {
					t.Helper()
					requireDeclarations(t, tempDir, "eventtypeenum.go", `^type EventTypeEnum struct`)
					requireDeclarations(t, tempDir, "eventtypeenum1.go", `^type EventTypeEnum1 string`, `^\s+EventTypeEnum1OrderCreated\s+EventTypeEnum1 = `)
					requireDeclarations(t, tempDir, "widget.go", `^\s+Type\s+\*EventTypeEnum1\s`, `^\s+Legacy\s+\*EventTypeEnum\s`)
				},
			})
		})
	}

	for _, order := range []string{"true", "false"} {
		t.Run("reserved type name kept/maintainOpenAPIOrder "+order, func(t *testing.T) {
			t.Parallel()
			snaptest.DoTestSnapshot(t, snaptest.Options{
				Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        a: {$ref: '#/components/schemas/O'}
        b: {$ref: '#/components/schemas/Time'}
        c: {$ref: '#/components/schemas/TimeOut'}
    O: {type: string, enum: [ut, other]}
    Time: {type: object, properties: {out: {type: string, enum: [foo, bar]}}}
    TimeOut: {type: object, properties: {z: {type: string}}}
`),
				GenYaml: `generation:
  maintainOpenAPIOrder: ` + order + `
go:
  packageName: github.com/example/test
`,
				AfterGenerate: func(t *testing.T, tempDir string) {
					t.Helper()
					requireDeclarations(t, tempDir, "time.go", `^type TimeOut string`, `^\s+TimeOutFoo\s+TimeOut = `, `^\s+Out\s+\*TimeOut\s`)
					requireDeclarations(t, tempDir, "timeout_.go", `^type TimeOutObj struct`)
				},
			})
		})
	}

	t.Run("reserved type name kept while rendering", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        a: {$ref: '#/components/schemas/I'}
        b: {$ref: '#/components/schemas/Opt'}
        c: {$ref: '#/components/schemas/OptIon'}
    I: {type: string, enum: [on, other]}
    Opt: {type: object, properties: {ion: {type: string, enum: [foo, bar]}}}
    OptIon: {type: object, properties: {z: {type: string}}}
`),
			GenYaml: `go:
  packageName: github.com/example/test
`,
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "opt.go", `^type OptIon string`)
				requireDeclarations(t, tempDir, "option_.go", `^type OptIonObj struct`)
			},
		})
	})

	t.Run("shared package name kept as a type name", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        a: {$ref: '#/components/schemas/P'}
        b: {$ref: '#/components/schemas/Com'}
        c: {$ref: '#/components/schemas/ComPonents'}
    P: {type: string, enum: [onents, other]}
    Com: {type: object, properties: {ponents: {type: string, enum: [foo, bar]}}}
    ComPonents: {type: object, properties: {z: {type: string}}}
`),
			GenYaml: `go:
  packageName: github.com/example/test
`,
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "com.go", `^type ComPonents1 string`, `^\s+Ponents\s+\*ComPonents1\s`)
				requireDeclarations(t, tempDir, "components.go", `^type ComPonents struct`)
				requireDeclarations(t, tempDir, "widget.go", `^\s+C\s+\*ComPonents\s`)
			},
		})
	})

	t.Run("locations sanitized to one package", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: enumDeclarationCollisionSpec(`    Widget:
      x-speakeasy-model-namespace: outer
      type: object
      properties:
        a: {$ref: '#/components/schemas/Foo'}
        b: {$ref: '#/components/schemas/FooBarBaz'}
        c: {$ref: '#/components/schemas/Fooenum'}
        d: {$ref: '#/components/schemas/FooEnum1'}
    Foo: {type: string, enum: [bar_baz, other]}
    FooBarBaz: {type: object, properties: {x: {type: string}}}
    Fooenum: {type: object, properties: {z: {type: string}}}
    FooEnum1: {type: object, properties: {id: {type: string}}, x-speakeasy-model-namespace: Components}
`),
			GenYaml: `go:
  packageName: github.com/example/test
`,
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "fooenum1.go", `^type FooEnum1 struct`)
				requireDeclarations(t, tempDir, "fooenum2.go", `^type FooEnum2 string`)
				requireFileDeclarations(t, filepath.Join(tempDir, "models", "outer", "widget.go"), `^\s+A\s+\*components\.FooEnum2\s`, `^\s+D\s+\*components\.FooEnum1\s`)
			},
		})
	})

	t.Run("mockserver constants", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        a: {$ref: '#/components/schemas/Foo'}
        b: {$ref: '#/components/schemas/FooBarBaz'}
        c: {$ref: '#/components/schemas/Fooenum'}
        d: {$ref: '#/components/schemas/FooEnumOther'}
        e: {$ref: '#/components/schemas/FooEnumOtherValue'}
        f: {$ref: '#/components/schemas/FooEnumOtherEnumValue'}
    Foo: {type: string, enum: [bar_baz, other]}
    FooBarBaz: {type: object, properties: {x: {type: string}}}
    Fooenum: {type: object, properties: {z: {type: string}}}
    FooEnumOther: {type: object, properties: {x: {type: string}}}
    FooEnumOtherValue: {type: object, properties: {x: {type: string}}}
    FooEnumOtherEnumValue: {type: object, properties: {x: {type: string}}}
`),
			GenYaml: `generation:
  mockServer:
    disabled: false
go:
  packageName: github.com/example/test
`,
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "fooenum.go", `^type Fooenum struct`)
				requireDeclarations(t, tempDir, "fooenum1.go", `^type FooEnum1 string`, `^\s+FooEnum1Other\s+FooEnum1 = `)
				requireFileDeclarations(t, filepath.Join(tempDir, "tests", "mockserver", "internal", "sdk", "models", "components", "fooenum1.go"), `^\s+FooEnum1Other\s+FooEnum1 = `)
			},
		})
	})

	for _, order := range []string{"true", "false"} {
		t.Run("constant kept beside a type in an aliased location/maintainOpenAPIOrder "+order, func(t *testing.T) {
			t.Parallel()
			snaptest.DoTestSnapshot(t, snaptest.Options{
				Spec: enumDeclarationCollisionSpec(`    Widget:
      x-speakeasy-model-namespace: outer
      type: object
      properties:
        type: {$ref: '#/components/schemas/EventType'}
        created: {$ref: '#/components/schemas/EventTypeOrderCreated'}
        legacy: {$ref: '#/components/schemas/EventTypeEnum'}
        event: {$ref: '#/components/schemas/Event'}
    EventType: {type: string, enum: [order_created, order_cancelled]}
    EventTypeOrderCreated: {type: object, properties: {id: {type: string}}}
    EventTypeEnum: {type: object, properties: {code: {type: integer}}, x-speakeasy-model-namespace: Components}
    Event: {type: string, enum: [type_enum, other]}
`),
				GenYaml: `generation:
  maintainOpenAPIOrder: ` + order + `
  mockServer:
    disabled: false
go:
  packageName: github.com/example/test
`,
				AfterGenerate: func(t *testing.T, tempDir string) {
					t.Helper()
					requireDeclarations(t, tempDir, "event.go", `^\s+EventTypeEnumValue\s+Event = `)
					requireDeclarations(t, tempDir, "eventtypeenum.go", `^type EventTypeEnum struct`)
					requireDeclarations(t, tempDir, "eventtypeenum1.go", `^type EventTypeEnum1 string`)
					requireFileDeclarations(t, filepath.Join(tempDir, "tests", "mockserver", "internal", "sdk", "models", "components", "event.go"), `^\s+EventTypeEnumValue\s+Event = `)
				},
			})
		})
	}

	t.Run("constant kept beside an unrendered type in an aliased location", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: `openapi: 3.1.0
info: {title: Enum declaration collisions, version: 1.0.0}
servers: [{url: https://api.example.com}]
x-speakeasy-globals:
  parameters:
    - name: mode
      in: query
      schema: {type: string, enum: [baz, thing]}
paths:
  /widgets:
    post:
      operationId: createWidget
      parameters:
        - name: mode
          in: query
          schema: {$ref: '#/components/schemas/FooBarBaz'}
      requestBody:
        required: true
        content:
          application/json:
            schema: {$ref: '#/components/schemas/Widget'}
      responses:
        '204': {description: Created}
components:
  schemas:
    Widget:
      type: object
      properties:
        f0: {$ref: '#/components/schemas/Foo'}
        f1: {$ref: '#/components/schemas/FooBar'}
    FooBar: {type: string, enum: [baz_value, more]}
    Foo: {type: string, enum: [bar_baz, other]}
    FooBarBaz: {x-speakeasy-model-namespace: Components, type: string, enum: [baz, thing]}
`,
			GenYaml: `go:
  packageName: github.com/example/test
`,
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "foo.go", `^\s+FooBarBaz\s+Foo = `)
				requireDeclarations(t, tempDir, "foobar.go", `^\s+FooBarBazValue\s+FooBar = `)
			},
		})
	})

	t.Run("union tag beside an unrendered type in its own location", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: `openapi: 3.1.0
info: {title: Enum declaration collisions, version: 1.0.0}
servers: [{url: https://api.example.com}]
x-speakeasy-globals:
  parameters:
    - name: mode
      in: query
      schema: {type: string, enum: [baz, thing]}
paths:
  /widgets:
    post:
      operationId: createWidget
      parameters:
        - name: mode
          in: query
          schema: {$ref: '#/components/schemas/FooTypeStr'}
      requestBody:
        required: true
        content:
          application/json:
            schema: {$ref: '#/components/schemas/Widget'}
      responses:
        '204': {description: Created}
components:
  schemas:
    Widget:
      type: object
      properties:
        f0: {$ref: '#/components/schemas/Foo'}
    Foo: {oneOf: [{type: string}, {type: integer}]}
    FooTypeStr: {type: string, enum: [baz, thing]}
`,
			GenYaml: `go:
  packageName: github.com/example/test
`,
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "foo.go", `^\s+FooTypeStrValue\s+FooType = `)
			},
		})
	})

	t.Run("inline type name", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        a: {$ref: '#/components/schemas/Foo'}
        b: {$ref: '#/components/schemas/FooBarBaz'}
        c: {$ref: '#/components/schemas/Other'}
    Foo: {type: string, enum: [bar_baz, other]}
    FooBarBaz: {type: object, properties: {x: {type: string}}}
    Other: {type: object, properties: {foo_enum: {type: object, properties: {z: {type: string}}}}}
`),
			GenYaml: `go:
  packageName: github.com/example/test
`,
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "other.go", `^type FooEnum struct`)
				requireDeclarations(t, tempDir, "fooenum1.go", `^type FooEnum1 string`)
			},
		})
	})

	t.Run("suffix skips a reserved prefix", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        a: {$ref: '#/components/schemas/Foo'}
        b: {$ref: '#/components/schemas/FooQuxX'}
        c: {$ref: '#/components/schemas/FooEnum'}
        d: {$ref: '#/components/schemas/FooEnum1Bar'}
        e: {$ref: '#/components/schemas/FooEnum1BarBaz'}
    Foo: {type: string, enum: [qux_x, bar_baz_value]}
    FooQuxX: {type: object, properties: {x: {type: string}}}
    FooEnum: {type: object, properties: {z: {type: string}}}
    FooEnum1Bar: {type: string, enum: [baz, other]}
    FooEnum1BarBaz: {type: string, enum: [x, y]}
`),
			GenYaml: `go:
  packageName: github.com/example/test
`,
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "fooenum2.go", `^type FooEnum2 string`)
				requireDeclarations(t, tempDir, "fooenum1bar.go", `^\s+FooEnum1BarBazValue\s+FooEnum1Bar = `)
			},
		})
	})

	t.Run("unrelated constant kept", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        type: {$ref: '#/components/schemas/EventType'}
        created: {$ref: '#/components/schemas/EventTypeOrderCreated'}
        legacy: {$ref: '#/components/schemas/EventTypeEnum'}
        kind: {$ref: '#/components/schemas/Event'}
    EventType: {type: string, enum: [order_created, order_cancelled]}
    EventTypeOrderCreated: {type: object, properties: {id: {type: string}}}
    EventTypeEnum: {type: object, properties: {code: {type: integer}}}
    Event: {type: string, enum: [type_enum1, other]}
`),
			GenYaml: `go:
  packageName: github.com/example/test
`,
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "event.go", `^\s+EventTypeEnum1\s+Event = `)
				requireDeclarations(t, tempDir, "eventtypeenum2.go", `^type EventTypeEnum2 string`)
			},
		})
	})

	t.Run("configured casing unchanged", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        a: {$ref: '#/components/schemas/Foo'}
        b: {$ref: '#/components/schemas/FooBar'}
        c: {$ref: '#/components/schemas/Foo1Baz'}
    Foo: {type: string, enum: [bar_mcp, baz]}
    FooBar: {type: string, enum: [x, y], x-speakeasy-enums: [Mcp, Other]}
    Foo1Baz: {type: string, enum: [value, other]}
`),
			GenYaml: `go:
  packageName: github.com/example/test
  customCasings:
    mcp:
      initialism: true
`,
			ExcludeGlobs: []string{"models/components/foo1.go"},
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "foo.go", `^type Foo string`, `^\s+FooBarMCP\s+Foo = `)
				requireDeclarations(t, tempDir, "foobar.go", `^\s+FooBarMcp\s+FooBar = `)
			},
		})
	})

	t.Run("distinct identifiers kept", func(t *testing.T) {
		t.Parallel()
		snaptest.DoTestSnapshot(t, snaptest.Options{
			Spec: enumDeclarationCollisionSpec(`    Widget:
      type: object
      properties:
        a: {$ref: '#/components/schemas/Foo'}
        b: {$ref: '#/components/schemas/FooBarBaz'}
        c: {$ref: '#/components/schemas/Other'}
    Foo: {type: string, enum: [bar_baz, other]}
    FooBarBaz: {type: object, properties: {x: {type: string}}}
    Other: {type: object, properties: {fooenum: {type: object, properties: {z: {type: string}}}}}
`),
			GenYaml: `go:
  packageName: github.com/example/test
`,
			ExcludeGlobs: []string{"models/components/fooenum1.go"},
			AfterGenerate: func(t *testing.T, tempDir string) {
				t.Helper()
				requireDeclarations(t, tempDir, "fooenum.go", `^type FooEnum string`)
				requireDeclarations(t, tempDir, "other.go", `^type Fooenum struct`)
			},
		})
	})
}
