package namer

import (
	"fmt"
	"math/rand/v2"
	"reflect"
	"testing"
)

func conflictGroup(count, width int) [][]string {
	types := make([][]string, count)
	for i := range types {
		for j := range width {
			if (i*7+j*3)%11 < 7 {
				types[i] = append(types[i], fmt.Sprintf("label%d", j))
			}
		}
	}
	return types
}

func TestMaskDiscriminators(t *testing.T) {
	rng := rand.New(rand.NewPCG(42, 11))
	for _, width := range []int{1, 12, 63, 64} {
		labels := make([]string, width)
		for i := range labels {
			labels[i] = fmt.Sprintf("label%d", i)
		}
		index := mapLabelsToIndex(labels)
		for range 100 {
			types := [][]string{labels, labels, nil}
			for range 8 {
				var subset []string
				for _, label := range labels {
					if rng.IntN(2) == 0 {
						subset = append(subset, label)
					}
				}
				types = append(types, subset)
			}
			want := discriminateSets(types, labels, index)
			got := discriminateMasks(types, labels, index)
			if !reflect.DeepEqual(got, want) {
				t.Fatalf("types %v: got %v want %v", types, got, want)
			}
		}
	}
}

func BenchmarkDiscriminatorGroups(b *testing.B) { benchGroups(b, FindBestDiscriminators) }

func benchGroups(b *testing.B, find func([][]string, ...TieBreaker) [][]string) {
	for _, size := range [][2]int{{10, 12}, {40, 64}, {10, 80}} {
		ts := conflictGroup(size[0], size[1])
		b.Run(fmt.Sprintf("%dx%d", size[0], size[1]), func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				find(ts)
			}
		})
	}
}
