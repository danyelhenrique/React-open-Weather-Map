/**
 * Reciprocal Rank Fusion (Cormack et al., 2009): score(d) = Σ 1 / (k + rank_i(d)).
 * Rank-based, so cosine similarities and BM25 scores never need calibrating against each other.
 */
export function reciprocalRankFusion(rankings: string[][], k = 60): { id: string; score: number }[] {
    const scores = new Map<string, number>();
    for (const ranking of rankings) {
        ranking.forEach((id, rank) => scores.set(id, (scores.get(id) ?? 0) + 1 / (k + rank + 1)));
    }
    return [...scores.entries()].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score);
}
