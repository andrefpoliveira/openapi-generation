package namer

import (
	"strings"
	"testing"

	"github.com/speakeasy-api/openapi-generation/v2/internal/ast"
	"github.com/speakeasy-api/openapi-generation/v2/internal/casing"
	"github.com/speakeasy-api/openapi-generation/v2/internal/configuration"
	"github.com/speakeasy-api/openapi-generation/v2/internal/register"
	"github.com/speakeasy-api/openapi-generation/v2/internal/sanitization"
	"github.com/speakeasy-api/openapi-generation/v2/internal/subsystem"
	"github.com/speakeasy-api/openapi-generation/v2/internal/types"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/logging"
	"github.com/speakeasy-api/openapi/sequencedmap"
	config "github.com/speakeasy-api/sdk-gen-config"
	"github.com/stretchr/testify/assert"
	"go.uber.org/zap/zapcore"
)

type enumCollisionSanitizer struct {
	caser *casing.Casing
}

func (enumCollisionSanitizer) SanitizeFileName(name string) string {
	return strings.ToLower(sanitization.SanitizeFile(name, ""))
}

func (s enumCollisionSanitizer) SanitizeClassName(name string) string {
	name = sanitization.SanitizeName(name)
	if strings.ToLower(name) == "timeout" {
		name += "Obj"
	}
	return s.caser.ToGoPascal(name)
}

func (enumCollisionSanitizer) SanitizeOutputLocation(location string) string {
	segments := strings.Split(location, "/")
	for i, segment := range segments {
		segments[i] = strings.ToLower(sanitization.SanitizeFile(segment, ""))
	}
	return strings.Join(segments, "/")
}

func (enumCollisionSanitizer) GetEnumNames(*ast.TypeDef) []string {
	panic("GetEnumNames is not used for enum declaration collisions")
}

type enumCollisionModel struct {
	location, name string
	types          ast.TypeDefs
}

type enumCollisionFixture struct {
	models     []enumCollisionModel
	registered ast.TypeDefs
	servers    []string
}

func TestResolveEnumDeclarationCollisions(t *testing.T) {
	enum := func(name string, values ...string) *ast.TypeDef {
		return &ast.TypeDef{Name: name, OriginalName: name, Type: ast.DataTypeEnum, Enum: &ast.Enum{Values: values}}
	}
	object := func(name string) *ast.TypeDef {
		return &ast.TypeDef{Name: name, OriginalName: name, Type: ast.DataTypeClass}
	}
	model := func(name string, types ...*ast.TypeDef) enumCollisionModel {
		return enumCollisionModel{"models", name, types}
	}
	own := func(t *ast.TypeDef) enumCollisionModel { return model(t.Name, t) }
	alias := func(t *ast.TypeDef) enumCollisionModel { return enumCollisionModel{"Models", t.Name, ast.TypeDefs{t}} }
	in := func(location string, t *ast.TypeDef) *ast.TypeDef {
		t.OutputLocation = location
		return t
	}
	initialism := map[string]any{"mcp": map[string]any{"initialism": true}}

	tests := []struct {
		name          string
		fixture       func() enumCollisionFixture
		customCasings map[string]any
		want          map[string]string
	}{
		{"unique names", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Status", "a")), own(object("Status1"))}}
		}, nil, nil},
		{"enum and object share a file", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("EventType_enum", "order_created")), own(object("EventTypeEnum"))}}
		}, nil, map[string]string{"EventType_enum": "EventType_enum_1"}},
		{"object before enum on a file", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(object("EventTypeEnum")), own(enum("EventType_enum", "order_created"))}}
		}, nil, map[string]string{"EventType_enum": "EventType_enum_1"}},
		{"names differing only in case share a file", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), own(object("Fooenum"))}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_1"}},
		{"inline object declares the enum type name", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{model("Other", object("Other"), object("FooEnum")), own(enum("Foo_enum", "a"))}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_1"}},
		{"inline object type name differing only in case", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{model("Other", object("Other"), object("Fooenum")), own(enum("Foo_enum", "a"))}}
		}, nil, nil},
		{"two enums share a file", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), own(enum("FooEnum", "b"))}}
		}, nil, map[string]string{"FooEnum": "FooEnum_1"}},
		{"two renamed enums get distinct suffixes", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), own(enum("FooEnum", "b")), own(object("Fooenum"))}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_1", "FooEnum": "FooEnum_2"}},
		{"own constants do not block a suffix", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "1x")), own(object("FooEnum"))}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_1"}},
		{"inline enum declares an object type name", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{model("Other", object("Other"), enum("Foo_enum", "a")), own(object("FooEnum"))}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_1"}},
		{"enum that does not own its model", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{model("Foo_enum", object("Foo_enum"), enum("FooKind", "a")), own(object("FooEnum"))}}
		}, nil, nil},
		{"registered type outside the buckets", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("EventType_enum", "a"))}, registered: ast.TypeDefs{object("EventTypeEnum")}}
		}, nil, nil},
		{"suffix skips a model file", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), own(object("FooEnum")), model("FooEnum1")}, servers: []string{"FooEnum1"}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_2"}},
		{"model without types or servers is not a file", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), own(object("FooEnum")), model("FooEnum1")}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_1"}},
		{"suffix skips a type name prefix", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), own(object("FooEnum")), own(object("FooEnum1Bar"))}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_2"}},
		{"suffix skips a constant prefix", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("EventType_enum", "order_created")), own(object("EventTypeEnum")), own(enum("Event", "other", "type_enum1"))}}
		}, nil, map[string]string{"EventType_enum": "EventType_enum_2"}},
		{"constant in another location", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("EventType_enum", "order_created")), own(object("EventTypeEnum")), {"operations", "Event", ast.TypeDefs{enum("Event", "type_enum1", "other")}}}}
		}, nil, map[string]string{"EventType_enum": "EventType_enum_1"}},
		{"separate locations", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), {"operations", "FooEnum", ast.TypeDefs{object("FooEnum")}}}}
		}, nil, nil},
		{"registered constant extending the first suffix", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("EventType_enum", "order_created")), own(object("EventTypeEnum"))}, registered: ast.TypeDefs{enum("Event", "type_enum1_extra")}}
		}, nil, map[string]string{"EventType_enum": "EventType_enum_2"}},
		{"type name the template may reserve", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{model("Time", object("Time"), enum("Time_out", "foo")), own(object("TimeOut"))}}
		}, nil, nil},
		{"locations sanitized to one package share a file", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), alias(object("FooEnum"))}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_1"}},
		{"locations sanitized to one package share a type name", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), {"Models", "Other", ast.TypeDefs{object("Other"), object("FooEnum")}}}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_1"}},
		{"suffix skips a model file in an aliased location", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), own(object("Fooenum")), alias(object("FooEnum1"))}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_2"}},
		{"suffix skips a registered type in an aliased location", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{own(enum("Foo_enum", "a")), own(object("Fooenum"))}, registered: ast.TypeDefs{in("Models", object("FooEnum1Bar"))}}
		}, nil, map[string]string{"Foo_enum": "Foo_enum_2"}},
		{"type names that sanitize to nothing", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{model("Widget", object("Widget"), enum("😀", "hot"), object("🙂"))}}
		}, nil, nil},
		{"configured casing makes type names equal", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{model("Other", object("Other"), object("FooMCP")), own(enum("Foo_mcp", "a"))}}
		}, initialism, map[string]string{"Foo_mcp": "Foo_mcp_1"}},
		{"configured casing keeps distinct type names", func() enumCollisionFixture {
			return enumCollisionFixture{models: []enumCollisionModel{model("Other", object("Other"), object("Foomcp")), own(enum("Foo_mcp", "a"))}}
		}, initialism, nil},
	}
	for _, target := range []string{"go", "terraform", "mockserver", "pythonv2"} {
		for _, tt := range tests {
			t.Run(target+"/"+tt.name, func(t *testing.T) {
				fixture := tt.fixture()
				resolver, bucketedTypes, operationServers, all := newEnumCollisionResolver(target, tt.customCasings, fixture)
				want := map[string]string{}
				if target != "pythonv2" {
					want = tt.want
				}

				assert.Equal(t, len(want) > 0, resolver.ResolveEnumDeclarationCollisions(t.Context(), bucketedTypes, operationServers))
				for _, typ := range all {
					expected, ok := want[typ.OriginalName]
					if !ok {
						expected = typ.OriginalName
					}
					assert.Equal(t, expected, typ.Name, typ.OriginalName)
					if ok {
						assert.Equal(t, resolver.enumNamer.EnumNames(typ), typ.CachedEnumNames)
					}
				}

				assert.False(t, resolver.ResolveEnumDeclarationCollisions(t.Context(), rebucket(bucketedTypes), operationServers))
			})
		}
	}
}

func newEnumCollisionResolver(target string, customCasings map[string]any, fixture enumCollisionFixture) (*Resolver, ast.BucketedTypes, *sequencedmap.Map[string, *ast.Servers], ast.TypeDefs) {
	baseConfig := &config.Configuration{Languages: map[string]config.LanguageConfig{}}
	if customCasings != nil {
		baseConfig.Languages[target] = config.LanguageConfig{Cfg: map[string]any{"customCasings": customCasings}}
	}
	reg := register.New()
	subsys := &subsystem.Subsystem{
		Config:    configuration.New(baseConfig, target),
		Target:    types.Target{Target: target},
		Register:  reg,
		Sanitizer: enumCollisionSanitizer{casing.NewWithSymbolCasingOverrides(casing.CustomCasingOverrides(customCasings))},
	}
	resolver, _ := NewResolver(subsys, logging.NewLogger(zapcore.InfoLevel))

	bucketedTypes := ast.NewBucketedTypes()
	var all ast.TypeDefs
	for _, m := range fixture.models {
		models, ok := bucketedTypes.Get(m.location)
		if !ok {
			models = sequencedmap.New[string, ast.TypeDefs]()
			bucketedTypes.Set(m.location, models)
		}
		models.Set(m.name, m.types)
		for _, typ := range m.types {
			typ.OutputLocation = m.location
			all = append(all, typ)
		}
	}
	for _, typ := range fixture.registered {
		if typ.OutputLocation == "" {
			typ.OutputLocation = "models"
		}
		all = append(all, typ)
	}
	for _, typ := range all {
		reg.Types.Set(typ.OutputLocation+"/"+typ.OriginalName, typ)
	}

	operationServers := sequencedmap.New[string, *ast.Servers]()
	for _, name := range fixture.servers {
		operationServers.Set(name, &ast.Servers{})
	}
	return resolver, bucketedTypes, operationServers, all
}

func rebucket(bucketedTypes ast.BucketedTypes) ast.BucketedTypes {
	result := ast.NewBucketedTypes()
	for location, models := range bucketedTypes.All() {
		rebucketed := sequencedmap.New[string, ast.TypeDefs]()
		for name, types := range models.All() {
			for _, typ := range types {
				if typ.OriginalName == name {
					name = typ.Name
				}
			}
			rebucketed.Set(name, types)
		}
		result.Set(location, rebucketed)
	}
	return result
}
