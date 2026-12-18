package namer

import (
	"context"
	"fmt"
	"strconv"
	"strings"

	"github.com/speakeasy-api/openapi-generation/v2/internal/ast"
	"github.com/speakeasy-api/openapi-generation/v2/internal/casing"
	"github.com/speakeasy-api/openapi-generation/v2/internal/sanitization"
	"github.com/speakeasy-api/openapi-generation/v2/pkg/logging"
	"github.com/speakeasy-api/openapi/sequencedmap"
)

type declaration struct {
	key  string
	enum *ast.TypeDef
}

type enumCollisionPackage struct {
	files                 map[string]bool
	modelFiles, typeNames []declaration
}

// ResolveEnumDeclarationCollisions renames enums whose model would be written
// to the same file as another model, or that declare the same type name as
// another rendered type in the same package. It reports whether any enum was
// renamed.
func (r *Resolver) ResolveEnumDeclarationCollisions(ctx context.Context, bucketedTypes ast.BucketedTypes, operationServers *sequencedmap.Map[string, *ast.Servers]) bool {
	if r.enumNamer == nil {
		return false
	}
	sanitizer := r.subsystem.Sanitizer
	caser := casing.NewWithSymbolCasingOverrides(casing.CustomCasingOverrides(r.subsystem.Config.GetLanguageConfigValue("customCasings")))
	typeName := func(name string) string { return caser.ToGoPascal(sanitization.SanitizeName(name)) }

	packages := sequencedmap.New[string, *enumCollisionPackage]()
	for location, models := range bucketedTypes.All() {
		key := sanitizer.SanitizeOutputLocation(location)
		pkg, ok := packages.Get(key)
		if !ok {
			pkg = &enumCollisionPackage{files: map[string]bool{}}
			packages.Set(key, pkg)
		}
		for model, types := range models.All() {
			if servers, _ := operationServers.Get(model); len(types) > 0 || servers != nil {
				file := sanitizer.SanitizeFileName(model)
				pkg.files[file] = true
				pkg.modelFiles = append(pkg.modelFiles, declaration{file, enumNamed(model, types)})
			}
			for _, t := range types {
				// A name that sanitizes to nothing, or that the template may
				// suffix as reserved, might not collide.
				if name := typeName(t.Name); name != "" && name == sanitizer.SanitizeClassName(t.Name) {
					d := declaration{key: name}
					if t.Type == ast.DataTypeEnum {
						d.enum = t
					}
					pkg.typeNames = append(pkg.typeNames, d)
				}
			}
		}
	}

	renamed := map[*ast.TypeDef]bool{}
	locations := map[string]string{}
	for key, pkg := range packages.All() {
		enums := append(groups(pkg.modelFiles), groups(pkg.typeNames)...)
		if len(enums) == 0 {
			continue
		}

		reserved := map[*ast.TypeDef][]string{}
		reserve := func(t *ast.TypeDef) {
			reserved[t] = append(reserved[t], strings.ToLower(typeName(t.Name)))
			if t.Type == ast.DataTypeEnum {
				reserved[t] = append(reserved[t], r.enumNamer.EnumNames(t)...)
			}
		}
		for t := range r.subsystem.Register.Types.Values() {
			location, ok := locations[t.OutputLocation]
			if !ok {
				location = sanitizer.SanitizeOutputLocation(t.OutputLocation)
				locations[t.OutputLocation] = location
			}
			if location == key {
				reserve(t)
			}
		}
		free := func(name string, self *ast.TypeDef) bool {
			prefix := strings.ToLower(typeName(name))
			for owner, names := range reserved {
				for _, reservedName := range names {
					if owner != self && strings.HasPrefix(reservedName, prefix) {
						return false
					}
				}
			}
			return !pkg.files[sanitizer.SanitizeFileName(name)]
		}

		for _, t := range enums {
			if renamed[t] {
				continue
			}
			name := t.Name + "_1"
			for suffix := 2; !free(name, t); suffix++ {
				name = t.Name + "_" + strconv.Itoa(suffix)
			}
			logging.From(ctx).Debug(fmt.Sprintf("Renamed enum %q to %q to avoid a duplicate declaration", t.Name, name))
			t.Name = name
			t.CachedEnumNames = r.enumNamer.EnumNames(t)
			pkg.files[sanitizer.SanitizeFileName(name)] = true
			reserve(t)
			renamed[t] = true
		}
	}
	return len(renamed) > 0
}

// groups returns the enums to rename among declarations that share a key:
// every enum of the group, except the first when the whole group is enums.
func groups(declarations []declaration) []*ast.TypeDef {
	byKey := sequencedmap.New[string, []declaration]()
	for _, d := range declarations {
		group, _ := byKey.Get(d.key)
		byKey.Set(d.key, append(group, d))
	}
	var enums []*ast.TypeDef
	for _, group := range byKey.All() {
		if len(group) < 2 {
			continue
		}
		var owned []*ast.TypeDef
		for _, d := range group {
			if d.enum != nil {
				owned = append(owned, d.enum)
			}
		}
		if len(owned) == len(group) {
			owned = owned[1:]
		}
		enums = append(enums, owned...)
	}
	return enums
}

func enumNamed(model string, types ast.TypeDefs) *ast.TypeDef {
	for _, t := range types {
		if t.Type == ast.DataTypeEnum && t.Name == model {
			return t
		}
	}
	return nil
}
