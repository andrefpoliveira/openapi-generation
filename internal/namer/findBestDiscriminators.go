package namer

import (
	"fmt"
	"math/bits"
	"slices"
	"sort"
)

// TieBreaker is a function type used to break ties between labels.
type TieBreaker func(labelA, labelB string) string

// FindBestDiscriminators greedily reduces the set of labels to
// discriminate between types. For each type it keeps a minimal
// subset preserving the distinctions present in the original labels.
//
// Top down algorithm:
//  1. Start with the name for every type being the concatenation of all the labels.
//  2. Try to remove one label at a time from all the types.
//  3. If removing the label leaves the type name ambiguous, put the label back.
//     A name is considered ambiguous if it is a subset of another name.
//
// Parameters:
//   - types: A list of lists of strings, where each inner list represents
//     a type represented by its labels.
//   - optionalTieBreakerFunc: An optional function that can be used to break
//     ties between labels of equal granularity. Return empty string if no preference.
//
// Returns:
//   - A list of strings, where each string represents a label that discriminates
//     between the types.
func FindBestDiscriminators(types [][]string, optionalTieBreakerFunc ...TieBreaker) [][]string {
	// Set up the tieBreaker function.
	var tieBreaker TieBreaker = func(a, b string) string { return "" }
	if len(optionalTieBreakerFunc) > 0 {
		tieBreaker = optionalTieBreakerFunc[0]
	}

	// Count each label once per type. Store one-based indices so zero means unseen.
	coverage := make(map[string]int)
	lastSeen := make(map[string]int)
	allLabels := []string{}
	for i, labels := range types {
		for _, label := range labels {
			if label == "" || lastSeen[label] == i+1 {
				continue
			}
			lastSeen[label] = i + 1
			if coverage[label] == 0 {
				allLabels = append(allLabels, label)
			}
			coverage[label]++
		}
	}

	// Sort the labels in descending order of coverage
	sort.SliceStable(allLabels, func(i, j int) bool {
		a, b := allLabels[i], allLabels[j]
		covA, covB := coverage[a], coverage[b]
		if covA != covB {
			return covA > covB
		}
		res := tieBreaker(a, b)
		switch res {
		case a:
			return false
		case b:
			return true
		}

		return j < i
	})

	return discriminate(types, allLabels)
}

// discriminate expects labels in removal order. A type must keep at least one of
// the labels separating it from each rival, and greedy removal only gets stuck on
// the last of them.
func discriminate(types [][]string, labels []string) [][]string {
	index := make(map[string]int, len(labels))
	for i, label := range labels {
		index[label] = i
	}

	words := (len(labels) + 63) / 64
	masks := make([][]uint64, len(types))
	for i, t := range types {
		masks[i] = make([]uint64, words)
		for _, label := range t {
			pos, ok := index[label]
			if !ok {
				panic(fmt.Sprintf("label %q not found in index", label))
			}
			masks[i][pos/64] |= 1 << (pos % 64)
		}
	}

	result := make([][]string, len(types))
	keep := make([]uint64, words)
	// Indexed by the position of the last label separating the target from each rival.
	rivals := make([][]int, len(labels))
	for i, target := range masks {
		clear(keep)
		for pos := range rivals {
			rivals[pos] = rivals[pos][:0]
		}
		for j, other := range masks {
			if pos := lastDifference(target, other); pos >= 0 {
				rivals[pos] = append(rivals[pos], j)
			}
		}

		name := []string{}
		for pos, group := range rivals {
			for _, j := range group {
				if lastDifference(keep, masks[j]) >= 0 {
					continue
				}
				keep[pos/64] |= 1 << (pos % 64)
				name = append(name, labels[pos])
				break
			}
		}
		slices.Sort(name)
		result[i] = name
	}
	return result
}

// lastDifference returns the highest bit set in a but not in b, or -1.
func lastDifference(a, b []uint64) int {
	for w := len(a) - 1; w >= 0; w-- {
		if diff := a[w] &^ b[w]; diff != 0 {
			return w*64 + bits.Len64(diff) - 1
		}
	}
	return -1
}
