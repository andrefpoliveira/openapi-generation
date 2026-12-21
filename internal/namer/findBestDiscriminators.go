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

	labelToIndex := mapLabelsToIndex(allLabels)

	if len(allLabels) <= 64 {
		return discriminateMasks(types, allLabels, labelToIndex)
	}

	return discriminateSets(types, allLabels, labelToIndex)
}

func discriminateSets(types [][]string, allLabels []string, labelToIndex map[string]int) [][]string {
	// Start with the initial name for a type being all its labels
	n := len(types)
	initialNames := make([]stringSet, n)
	for i := 0; i < n; i++ {
		initialNames[i] = StringSetFrom(types[i], &labelToIndex, &allLabels)
	}

	// Record the initial ambiguity of all pairs of types
	initialAmbiguity := make([][]bool, n)
	for i := 0; i < n; i++ {
		if initialAmbiguity[i] == nil {
			initialAmbiguity[i] = make([]bool, n)
		}
		for j := i + 1; j < n; j++ {
			if initialAmbiguity[j] == nil {
				initialAmbiguity[j] = make([]bool, n)
			}
			initialAmbiguity[i][j] = initialNames[i].IsSubSet(&initialNames[j])
			initialAmbiguity[j][i] = initialNames[j].IsSubSet(&initialNames[i])
		}
	}

	names := make([]stringSet, n)
	for i := 0; i < n; i++ {
		names[i] = initialNames[i].Clone()
	}

	// Remove redundant labels in priority order.
	// Removal is accepted only if, after removal type is still uniquely discriminated
	for _, label := range allLabels {
		for i := 0; i < n; i++ {
			newNameI := names[i].Clone()
			newNameI.Clear(label)
			validRemoval := true
			for j := 0; j < n; j++ {
				if i == j {
					continue
				}

				willBeAmbiguous := newNameI.IsSubSet(&initialNames[j])
				startedAmbiguous := initialAmbiguity[i][j]
				if willBeAmbiguous && !startedAmbiguous {
					validRemoval = false
					break
				}

			}

			if validRemoval {
				names[i] = newNameI
			}
		}
	}

	result := make([][]string, n)
	for i := 0; i < n; i++ {
		result[i] = names[i].AsSlice()
	}
	return result
}

func mapLabelsToIndex(labels []string) map[string]int {
	labelToIndex := make(map[string]int)
	for i, label := range labels {
		labelToIndex[label] = i
	}
	return labelToIndex
}

// discriminateMasks evaluates the same greedy removals for one-word sets.
// Bit positions follow the original removal order, lowest bit first.
func discriminateMasks(types [][]string, labels []string, index map[string]int) [][]string {
	masks := make([]uint64, len(types))
	for i, t := range types {
		for _, label := range t {
			pos, ok := index[label]
			if !ok {
				panic(fmt.Sprintf("element %s not found in stringToIndex", label))
			}
			masks[i] |= uint64(1) << pos
		}
	}

	result := make([][]string, len(types))
	diffs := make([]uint64, 0, len(types))
	for i, target := range masks {
		diffs = diffs[:0]
		for _, other := range masks {
			// Each nonempty difference must retain at least one label.
			// Empty differences were already ambiguous.
			if diff := target &^ other; diff != 0 {
				diffs = append(diffs, diff)
			}
		}
		// A difference can only force a decision at its last (highest)
		// bit. Numeric order visits those decisions in removal order.
		slices.Sort(diffs)
		var keep uint64
		for _, diff := range diffs {
			if keep&diff == 0 {
				keep |= uint64(1) << (bits.Len64(diff) - 1)
			}
		}
		name := make([]string, 0, bits.OnesCount64(keep))
		for keep != 0 {
			name = append(name, labels[bits.TrailingZeros64(keep)])
			keep &= keep - 1
		}
		slices.Sort(name)
		result[i] = name
	}
	return result
}
