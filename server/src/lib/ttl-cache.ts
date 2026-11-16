/** Minimal in-memory TTL cache with LRU-ish eviction (Map preserves insertion order). */
export class TtlCache<V> {
    private readonly entries = new Map<string, { value: V; expires: number }>();

    constructor(
        private readonly ttlMs: number,
        private readonly maxEntries = 500,
        private readonly now: () => number = Date.now,
    ) {}

    get(key: string): V | undefined {
        const hit = this.entries.get(key);
        if (!hit) return undefined;
        if (hit.expires <= this.now()) {
            this.entries.delete(key);
            return undefined;
        }
        return hit.value;
    }

    set(key: string, value: V): void {
        this.entries.delete(key);
        this.entries.set(key, { value, expires: this.now() + this.ttlMs });
        if (this.entries.size > this.maxEntries) {
            const oldest = this.entries.keys().next().value;
            if (oldest !== undefined) this.entries.delete(oldest);
        }
    }
}
