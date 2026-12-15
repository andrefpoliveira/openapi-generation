package namer

import (
	"context"
	"fmt"
	"testing"

	"github.com/speakeasy-api/openapi-generation/v2/internal/ast"
	"github.com/speakeasy-api/openapi-generation/v2/internal/configuration"
	"github.com/speakeasy-api/openapi-generation/v2/internal/subsystem"
	"github.com/speakeasy-api/openapi-generation/v2/internal/types"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/logging"
	config "github.com/speakeasy-api/sdk-gen-config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap/zapcore"
	"go.yaml.in/yaml/v3"
)

type collidingType struct {
	originalName string
	name         string
	component    bool
	qualified    bool
	selected     []labelSource
	line, column int
}

func TestWarnQualifiedNameCollision(t *testing.T) {
	renamedInline := func(originalName, name string, line, column int) collidingType {
		return collidingType{
			originalName: originalName,
			name:         name,
			qualified:    true,
			selected:     []labelSource{"original_name", "duplicate_count"},
			line:         line,
			column:       column,
		}
	}
	untouchedInline := collidingType{originalName: "Foo_bar", name: "Foo_bar", qualified: true, selected: []labelSource{"original_name"}, line: 24, column: 11}
	renamedComponent := collidingType{originalName: "FooBar", name: "item_FooBar", component: true, selected: []labelSource{"original_name", "conflict_field"}, line: 31, column: 7}

	tests := []struct {
		name         string
		types        []collidingType
		wantSchemas  int
		wantEntries  []string
		wantNoEntry  []string
		wantNoWarned bool
	}{
		{
			name: "input and output variants are listed once",
			types: []collidingType{
				renamedInline("Foo_barBaz", "Foo_barBaz_input_1", 33, 11),
				renamedInline("FooBar_baz", "FooBar_baz_input_2", 43, 11),
				renamedInline("Foo_barBaz", "Foo_barBaz_1", 33, 11),
				renamedInline("FooBar_baz", "FooBar_baz_2", 43, 11),
			},
			wantSchemas: 2,
			wantEntries: []string{`inline schema "Foo_barBaz" [line 33:11]`, `inline schema "FooBar_baz" [line 43:11]`},
		},
		{
			name: "schemas sharing a line are listed separately",
			types: []collidingType{
				renamedInline("Root_foo_bar", "Root_foo_bar_1", 1, 436),
				renamedInline("Root_foo_bar", "Root_foo_bar_2", 1, 550),
			},
			wantSchemas: 2,
			wantEntries: []string{`inline schema "Root_foo_bar" [line 1:436]`, `inline schema "Root_foo_bar" [line 1:550]`},
		},
		{
			name: "schemas from different documents at the same position are listed separately",
			types: []collidingType{
				renamedInline("Foo_barBaz", "Foo_barBaz_1", 10, 11),
				renamedInline("FooBar_baz", "FooBar_baz_2", 10, 11),
			},
			wantSchemas: 2,
			wantEntries: []string{`inline schema "Foo_barBaz" [line 10:11]`, `inline schema "FooBar_baz" [line 10:11]`},
		},
		{
			name: "schemas without a location are listed separately",
			types: []collidingType{
				renamedInline("Foo_barBaz", "Foo_barBaz_1", 0, 0),
				renamedInline("Foo_barBaz", "Foo_barBaz_2", 0, 0),
			},
			wantSchemas: 2,
			wantNoEntry: []string{"[line"},
		},
		{
			name:        "component renamed before the qualified inline schema",
			types:       []collidingType{renamedComponent, untouchedInline},
			wantSchemas: 2,
			wantEntries: []string{`component "FooBar" [line 31:7]`, `inline schema "Foo_bar" [line 24:11]`},
		},
		{
			name:        "component renamed after the qualified inline schema",
			types:       []collidingType{untouchedInline, renamedComponent},
			wantSchemas: 2,
			wantEntries: []string{`component "FooBar" [line 31:7]`, `inline schema "Foo_bar" [line 24:11]`},
		},
		{
			name: "component renamed without a qualified inline schema",
			types: []collidingType{
				renamedComponent,
				{originalName: "FooBar", name: "FooBar", selected: []labelSource{"original_name"}, line: 24, column: 11},
			},
			wantNoWarned: true,
		},
		{
			name: "component input variant beside a qualified inline schema",
			types: []collidingType{
				{originalName: "FooBar", name: "FooBar_input", component: true, selected: []labelSource{"original_name", labelSource(ast.ContextTypeInputOutput)}, line: 31, column: 7},
				{originalName: "FooBar", name: "FooBar", component: true, selected: []labelSource{"original_name"}, line: 31, column: 7},
				{originalName: "Foo_bar", name: "Foo_bar_Enum", qualified: true, selected: []labelSource{"original_name", "data_type"}, line: 24, column: 11},
			},
			wantNoWarned: true,
		},
		{
			name: "component selected labels that keep its normalized name",
			types: []collidingType{
				{originalName: "FooBar", name: "Foo_bar", component: true, selected: []labelSource{"original_name", "conflict_field"}, line: 31, column: 7},
				untouchedInline,
			},
			wantNoWarned: true,
		},
	}

	target := types.Target{Target: "go"}
	cfg := configuration.New(&config.Configuration{
		Generation: config.Generation{
			NameResolution: config.NameResolutionQualified,
			Fixes:          &config.Fixes{},
		},
	}, target.Target)

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			resolver, err := NewResolver(&subsystem.Subsystem{Config: cfg, Target: target}, nil)
			require.NoError(t, err)

			typeDefs := make(ast.TypeDefs, len(tt.types))
			originalNames := make([]string, len(tt.types))
			for i, c := range tt.types {
				typeDef := &ast.TypeDef{Name: c.name, IsComponent: c.component}
				if c.line > 0 {
					typeDef.Location = &ast.OpenAPILocation{Node: &yaml.Node{Line: c.line, Column: c.column}}
				}
				labels := &TypeDefLabels{qualifiedInline: c.qualified}
				for _, source := range c.selected {
					labels.Selected = append(labels.Selected, &LabelWithSource{Label: string(source), Source: source})
				}
				resolver.labelsCache[typeDef] = labels
				typeDefs[i] = typeDef
				originalNames[i] = c.originalName
			}

			warningLogger := logging.NewWarningLogger(false, nil)
			ctx := logging.With(context.Background(), logging.NewLogger(zapcore.ErrorLevel))
			ctx = logging.WithWarningLogger(ctx, warningLogger)

			resolver.warnQualifiedNameCollision(ctx, typeDefs, originalNames)

			warnings := warningLogger.GetWarnings()
			if tt.wantNoWarned {
				assert.Empty(t, warnings)
				return
			}
			require.Len(t, warnings, 1)
			require.ErrorContains(t, warnings[0], fmt.Sprintf(" %d schemas resolve", tt.wantSchemas))
			for _, want := range tt.wantEntries {
				require.ErrorContains(t, warnings[0], want)
			}
			for _, unwanted := range tt.wantNoEntry {
				assert.NotContains(t, warnings[0].Error(), unwanted)
			}
		})
	}
}
