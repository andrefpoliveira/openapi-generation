package namer

import (
	"fmt"
	"maps"
	"math/rand/v2"
	"reflect"
	"slices"
	"testing"
)

func greedyReference(types [][]string, labels []string) [][]string {
	sets := make([]map[string]bool, len(types))
	for i, t := range types {
		sets[i] = map[string]bool{}
		for _, label := range t {
			sets[i][label] = true
		}
	}
	isSubset := func(a, b map[string]bool) bool {
		for label := range a {
			if !b[label] {
				return false
			}
		}
		return true
	}

	result := make([][]string, len(types))
	for i, set := range sets {
		kept := maps.Clone(set)
		for _, label := range labels {
			if !kept[label] {
				continue
			}
			delete(kept, label)
			if slices.ContainsFunc(sets, func(other map[string]bool) bool {
				return isSubset(kept, other) && !isSubset(set, other)
			}) {
				kept[label] = true
			}
		}
		result[i] = slices.AppendSeq([]string{}, maps.Keys(kept))
		slices.Sort(result[i])
	}
	return result
}

func numberedLabels(count int) []string {
	labels := make([]string, count)
	for i := range labels {
		labels[i] = fmt.Sprintf("label%d", i)
	}
	return labels
}

func TestDiscriminateMatchesGreedyReference(t *testing.T) {
	for _, width := range []int{0, 1, 12, 63, 64, 65, 127, 128, 129, 200} {
		t.Run(fmt.Sprintf("%d labels", width), func(t *testing.T) {
			rng := rand.New(rand.NewPCG(42, uint64(width)))
			labels := numberedLabels(width)
			for range 30 {
				types := append(make([][]string, 0, 11), labels, labels, nil)
				density := rng.Float64()
				for range 8 {
					var subset []string
					for _, label := range labels {
						if rng.Float64() < density {
							subset = append(subset, label)
						}
					}
					types = append(types, subset)
				}
				want := greedyReference(types, labels)
				got := discriminate(types, labels)
				if !reflect.DeepEqual(got, want) {
					t.Fatalf("types %v: got %v want %v", types, got, want)
				}
			}
		})
	}
}

func BenchmarkFindBestDiscriminators(b *testing.B) {
	for _, size := range [][2]int{{10, 12}, {40, 64}, {10, 80}, {500, 400}} {
		types := make([][]string, size[0])
		for i := range types {
			for j, label := range numberedLabels(size[1]) {
				if (i*7+j*3)%11 < 7 {
					types[i] = append(types[i], label)
				}
			}
		}
		b.Run(fmt.Sprintf("%dx%d", size[0], size[1]), func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				FindBestDiscriminators(types)
			}
		})
	}
}
