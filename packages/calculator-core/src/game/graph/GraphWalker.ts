import type { FactoryModelBase, IOLinkModelBase } from '../model/index.js';

export type DiscoveredIsland = {
    factories: FactoryModelBase[];
    links: IOLinkModelBase[];
};

/**
 * Crawls and reconstructs complete connected islands.
 *
 * - If `seedFactories` has 1 factory: returns 1 complete island containing that factory and its full network.
 * - If `seedFactories` has multiple factories: returns all unique islands containing any of those factories.
 * - If `seedFactories` has all factories: partitions the whole factory into separate islands.
 */
export function findIslands(seedFactories: Iterable<FactoryModelBase>): DiscoveredIsland[] {
    const globalVisitedFactories = new Set<string>();
    const islands: DiscoveredIsland[] = [];

    for (const seed of seedFactories) {
        if (globalVisitedFactories.has(seed.factoryId)) {
            continue;
        }

        const island = crawlSingleIsland(seed, globalVisitedFactories);
        islands.push(island);
    }

    return islands;
}

/**
 * Undirected BFS starting from one factory, traversing both inputs and outputs.
 */
function crawlSingleIsland(startFactory: FactoryModelBase, globalVisitedFactories: Set<string>): DiscoveredIsland {
    const islandFactories: FactoryModelBase[] = [];
    const islandLinks = new Map<string, IOLinkModelBase>();

    const queue: FactoryModelBase[] = [startFactory];
    globalVisitedFactories.add(startFactory.factoryId);

    while (queue.length > 0) {
        const currentFactory = queue.shift()!;
        islandFactories.push(currentFactory);

        const recipe = currentFactory.selectedRecipe;
        if (!recipe) continue;

        for (const ioPort of recipe.ioPorts) {
            for (const link of ioPort.links) {
                // Collect link once per island
                if (!islandLinks.has(link.linkId)) {
                    islandLinks.set(link.linkId, link);
                }

                // Find the factory on the other side of this link
                const otherSideIoPort = link.getOtherSide(ioPort);
                const neighborFactory = otherSideIoPort?.factory;

                if (neighborFactory && !globalVisitedFactories.has(neighborFactory.factoryId)) {
                    globalVisitedFactories.add(neighborFactory.factoryId);
                    queue.push(neighborFactory);
                }
            }
        }
    }

    return {
        factories: islandFactories,
        links: Array.from(islandLinks.values()),
    };
}
