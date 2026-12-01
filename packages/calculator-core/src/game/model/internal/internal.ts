let currentId = 0;

export function newId(id?: string) {
    return id ?? `k${currentId++}`;
}

export function resetIdStore(nextId?: number) {
    currentId = nextId ?? 0;
}

export function getNextId() {
    return currentId;
}

export type XYPosition = {
    x: number;
    y: number;
};

type Positional = {
    position: XYPosition;
};

export function normalizeFactoryPositions(factories: IterableIterator<Positional> | Positional[]) {
    type MinMax = Record<'maxX' | 'maxY' | 'minX' | 'minY', number | undefined>;
    const _factories = Array.isArray(factories) ? factories : [...factories];
    const { minX, minY, maxX, maxY } = _factories.reduce(
        (minmax: MinMax, { position }) => ({
            minX: minmax.minX !== undefined ? Math.min(position.x, minmax.minX) : position.x,
            minY: minmax.minY !== undefined ? Math.min(position.y, minmax.minY) : position.y,
            maxX: minmax.maxX !== undefined ? Math.max(position.x, minmax.maxX) : position.x,
            maxY: minmax.maxY !== undefined ? Math.max(position.y, minmax.maxY) : position.y,
        }),
        {} as MinMax
    );
    const minFactoryXY = { x: minX ?? 0, y: minY ?? 0 };
    const maxFactoryXY = { x: maxX ?? 0, y: maxY ?? 0 };

    return {
        minFactoryXY,
        maxFactoryXY,
    };
}
