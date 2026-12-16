/**
 * Chooses the world for the standalone map page: an explicit valid world wins,
 * then the persisted current world, then the only configured world. Returns an
 * empty string when the user must choose from multiple worlds.
 */
export function pickMapWorld(
    worlds: readonly string[],
    requested?: string | null,
    currentWorld?: string | null,
): string {
    const available = worlds.filter((world) => typeof world === 'string' && world.trim() !== '');
    if (available.length === 0) return '';
    const wanted = typeof requested === 'string' ? requested.trim() : '';
    if (wanted && available.includes(wanted)) return wanted;
    const current = typeof currentWorld === 'string' ? currentWorld.trim() : '';
    if (current && available.includes(current)) return current;
    if (available.length === 1) return available[0];
    return '';
}

export function worldMapImageUrl(uuid: string, version?: string): string {
    const id = typeof uuid === 'string' ? uuid.trim() : '';
    if (!id) return '';
    const base = `/api/v2/worlds/${encodeURIComponent(id)}/map/image`;
    const v = typeof version === 'string' ? version.trim() : '';
    return v ? `${base}?v=${encodeURIComponent(v)}` : base;
}

export function mapDimensionsText(width: number, height: number): string {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return '—';
    }
    return `${Math.floor(width)} × ${Math.floor(height)}`;
}
