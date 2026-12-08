import type { GameDataBase, GameRecipeBase, GameRecipeIOBase } from '#core/game/parser/index.js';
import type { ErrorCollector } from '#core/utils/ErrorCollector.js';

import { getNextId, newId, normalizeFactoryPositions, type XYPosition } from './internal.js';
import type { SerializedFactory, SerializedFlowChart, SerializedLink, SerializedOrder } from './ModelSerialized.js';
import type {
    FactorySnapshotBase,
    FlowChartSnapshotBase,
    IOLinkSnapshotBase,
    RecipeIOSnapshotBase,
    RecipeSnapshotBase,
} from './ModelSnapshot.js';
import type { ModelSnapshotFactoryBase } from './ModelSnapshotFactory.js';

type IoPortMap = Map<
    string,
    { factory: FactorySnapshotBase; ioPort: RecipeIOSnapshotBase; recipe: RecipeSnapshotBase }
>;

type ConvertedRecipe = {
    input: RecipeIOSnapshotBase[];
    output: RecipeIOSnapshotBase[];
    recipe?: RecipeSnapshotBase;
};

type SerializedFactoryEntry = {
    factory: FactorySnapshotBase;
    label: string;
    recipe: ConvertedRecipe;
};

export class ModelSnapshotToSerializedCompactFormBase {
    protected readonly gameData: GameDataBase;
    constructor(gameData: GameDataBase) {
        this.gameData = gameData;
    }

    toSerializedCompactForm(flowChartSnapshot: FlowChartSnapshotBase): SerializedFlowChart {
        //normalize positions before saving
        const factories = flowChartSnapshot.snapshot.factories;
        const factoryIndexes = new Map(factories.map((factory, index) => [factory.snapshot.factoryId, index]));
        const { minFactoryXY: offsetBy } = normalizeFactoryPositions(factories.map(({ snapshot }) => snapshot));

        const ioPortMap = new Map<
            string,
            { factory: FactorySnapshotBase; ioPort: RecipeIOSnapshotBase; recipe: RecipeSnapshotBase }
        >();
        for (const factory of factories) {
            const recipe = factory.snapshot.recipe;
            if (!recipe) continue;
            for (const ioPort of [...recipe.snapshot.input, ...recipe.snapshot.output]) {
                ioPortMap.set(ioPort.snapshot.ioPortId, { factory, ioPort, recipe });
            }
        }

        const links: IOLinkSnapshotBase[] = [];
        const seenLinkIds = new Set<string>();
        for (const ioPortEntry of ioPortMap.values()) {
            for (const link of ioPortEntry.ioPort.snapshot.links) {
                //a link is stored on both of its io ports, so we collect it only once
                if (seenLinkIds.has(link.snapshot.linkId)) continue;
                seenLinkIds.add(link.snapshot.linkId);
                links.push(link);
            }
        }

        const description = this.gameData.description;
        return {
            h: {
                g: description.shortName,
                v: description.saveVersion,
            },
            i: factories.map((factory) => this.factoryToSerializedCompactForm(factory, offsetBy)),
            l: links.map((link) => this.ioLinkToSerializedCompactForm(link, factoryIndexes, ioPortMap)),
        };
    }

    protected factoryToSerializedCompactForm(
        factorySnapshot: FactorySnapshotBase,
        offsetBy?: XYPosition
    ): SerializedFactory {
        const snapshot = factorySnapshot.snapshot;
        const position = snapshot.position;
        return {
            n: snapshot.key,
            p: [Math.round(position.x - (offsetBy?.x ?? 0)), Math.round(position.y - (offsetBy?.y ?? 0))],
            r: snapshot.recipe?.snapshot.key ?? '',
            c: snapshot.count === 1 ? undefined : snapshot.count,
            f: snapshot.isFlipped ? 1 : undefined,
            l: snapshot.locked ? 1 : undefined,
            w: snapshot.weight,
            ...this.recipeToSerializedCompactForm(snapshot.recipe, snapshot.key),
        };
    }

    protected recipeToSerializedCompactForm(
        recipeSnapshot: RecipeSnapshotBase | undefined,
        itemKey: string
    ): SerializedOrder {
        if (!recipeSnapshot) return {};
        const snapshot = recipeSnapshot.snapshot;
        const gameData = this.gameData;
        const item = gameData.getGameItem(itemKey);
        const recipe = gameData.getItemRecipeDictionary(item).recipesMap.get(snapshot.key);
        const originalInput = recipe?.input ?? [];
        const originalOutput = recipe?.output ?? [];

        const savedOrder: SerializedOrder = {};
        const inputOrder = this.__saveIoOrder(originalInput, snapshot.input);
        const outputOrder = this.__saveIoOrder(originalOutput, snapshot.output);
        if (inputOrder) savedOrder.o1 = inputOrder;
        if (outputOrder) savedOrder.o2 = outputOrder;
        return savedOrder;
    }

    protected __saveIoOrder(original: GameRecipeIOBase[], user: RecipeIOSnapshotBase[]): number[] | undefined {
        const hasOriginalOrder = original.every((ioPort, index) => user[index]?.snapshot.key === ioPort.key);
        if (hasOriginalOrder) return undefined;
        const originalIndexes = new Map<string, number>(original.map((ioPort, index) => [ioPort.key, index]));
        return user.map((ioPort, index) => originalIndexes.get(ioPort.snapshot.key) ?? index);
    }

    protected ioLinkToSerializedCompactForm(
        ioLinkSnapshot: IOLinkSnapshotBase,
        factoryIndexes: Map<string, number>,
        ioPortMap: IoPortMap
    ): SerializedLink {
        const snapshot = ioLinkSnapshot.snapshot;
        const source = ioPortMap.get(snapshot.sourceIoPortId);
        const target = ioPortMap.get(snapshot.targetIoPortId);
        const sourceRecipe = source ? this.__getGameRecipe(source.factory, source.recipe) : undefined;
        const targetRecipe = target ? this.__getGameRecipe(target.factory, target.recipe) : undefined;
        const inputIndex = factoryIndexes.get(target?.factory.snapshot.factoryId ?? '') ?? 0;
        const outputIndex = factoryIndexes.get(source?.factory.snapshot.factoryId ?? '') ?? 0;
        //if we can link by multiple paths for same io port - then link is ambiguous
        //we should store name as well in this case
        let isAmbiguous = false;
        if (sourceRecipe && targetRecipe) {
            const inputKeys = new Set(targetRecipe.input.map((ioPort) => ioPort.key));
            const similarIoPort = sourceRecipe.output.reduce((sum, ioPort) => {
                if (inputKeys.has(ioPort.key ?? '')) sum++;
                return sum;
            }, 0);
            isAmbiguous = similarIoPort > 1;
        }
        return {
            l: [inputIndex, outputIndex],
            n: isAmbiguous ? target?.ioPort.snapshot.key : undefined,
        };
    }

    protected __getGameRecipe(
        factory: FactorySnapshotBase,
        recipe: RecipeSnapshotBase | undefined
    ): GameRecipeBase | undefined {
        if (!recipe) return undefined;
        const gameData = this.gameData;
        const item = gameData.getGameItem(factory.snapshot.key);
        return gameData.getItemRecipeDictionary(item).recipesMap.get(recipe.snapshot.key);
    }
}

export class ModelSnapshotFromSerializedCompactFormBase {
    protected readonly gameData: GameDataBase;
    protected readonly snapshotFactory: ModelSnapshotFactoryBase;
    constructor(gameData: GameDataBase, snapshotFactory: ModelSnapshotFactoryBase) {
        this.gameData = gameData;
        this.snapshotFactory = snapshotFactory;
    }

    fromSerializedCompactForm(
        serializedFlowChart: SerializedFlowChart,
        errorCollector: ErrorCollector
    ): FlowChartSnapshotBase {
        const { compatibleSaveVersions: compatVersions } = this.gameData.description;
        if (serializedFlowChart.h?.v && !compatVersions.some((v) => v === serializedFlowChart.h?.v)) {
            errorCollector.collectError(
                `Incompatible game version, expecting "${compatVersions.join(',')}", got "${serializedFlowChart.h?.v}"`
            );
        }

        const factories: FactorySnapshotBase[] = [];
        const factoryEntries = new Map<number, SerializedFactoryEntry>();
        serializedFlowChart.i.forEach((i, index) => {
            const entry = this.factoryFromSerializedCompactForm(i, errorCollector);
            if (!entry) return;
            factories.push(entry.factory);
            factoryEntries.set(index, entry);
        });

        const usedPairs = new Set<string>();
        serializedFlowChart.l.forEach((link) => {
            this.ioLinkFromSerializedCompactForm(link, factoryEntries, usedPairs, errorCollector);
        });

        return this.snapshotFactory.newFlowChartSnapshot({
            nextId: getNextId(),
            chartName: '',
            factories,
        });
    }

    protected factoryFromSerializedCompactForm(
        factory: SerializedFactory,
        errorCollector: ErrorCollector
    ): SerializedFactoryEntry | undefined {
        const item = this.gameData.getGameItem(factory.n);
        if (!item?.name) {
            //invalid item, old/broken recipe
            errorCollector.collectError(`Invalid item id "${factory.n}"`);
            return undefined;
        }
        const factoryId = newId();
        const recipe = this.recipeFromSerializedCompactForm(factory, factoryId, errorCollector);
        const factorySnapshot = this.snapshotFactory.newFactorySnapshot({
            count: factory.c ?? 1,
            isFlipped: !!factory.f,
            factoryId,
            key: factory.n,
            locked: !!factory.l,
            position: {
                x: factory.p[0] ?? 0,
                y: factory.p[1] ?? 0,
            },
            recipe: recipe.recipe,
            weight: factory.w,
        });
        return { factory: factorySnapshot, label: item.label, recipe };
    }

    protected recipeFromSerializedCompactForm(
        factory: SerializedFactory,
        factoryId: string,
        errorCollector: ErrorCollector
    ): ConvertedRecipe {
        const empty: ConvertedRecipe = { input: [], output: [] };
        if (!factory.r) return empty;

        const itemKey = factory.n;
        const item = this.gameData.getGameItem(itemKey);
        const recipe = this.gameData.getItemRecipeDictionary(item).recipesMap.get(factory.r);
        if (!recipe) {
            errorCollector.collectError(`Cannot select recipe ${factory.r} for item ${item?.label ?? itemKey}`);
            return empty;
        }

        const input = this.__applyIoOrder(recipe.input, factory.o1).map((ioPort) =>
            this.snapshotFactory.newRecipeIoPortSnapshot({
                ioPortId: newId(),
                factoryId,
                key: ioPort.key,
                links: [],
            })
        );
        const output = this.__applyIoOrder(recipe.output, factory.o2).map((ioPort) =>
            this.snapshotFactory.newRecipeIoPortSnapshot({
                ioPortId: newId(),
                factoryId,
                key: ioPort.key,
                links: [],
            })
        );
        const recipeSnapshot = this.snapshotFactory.newRecipeSnapshot({
            factoryId,
            input,
            key: recipe.key,
            output,
        });
        return { recipe: recipeSnapshot, input, output };
    }

    protected ioLinkFromSerializedCompactForm(
        link: SerializedLink,
        factoryEntries: Map<number, SerializedFactoryEntry>,
        usedPairs: Set<string>,
        errorCollector: ErrorCollector
    ): IOLinkSnapshotBase | undefined {
        //first array item is always input, second is always output
        //the order is important, because we may connect for example generator to electric engine
        //in this case we may connect by either end
        //generator output to electric engine
        //or electric engine output to generator
        //which end is connected is determined by io port order
        const inputEntry = factoryEntries.get(link.l[0] ?? -1);
        const outputEntry = factoryEntries.get(link.l[1] ?? -1);
        if (!inputEntry || !outputEntry) {
            //broken link
            errorCollector.collectError(`Invalid link "${link.l[0]}" => "${link.l[1]}"`);
            return undefined;
        }
        //if we can link by multiple paths for same io port - then link is ambiguous
        //we should restore saved name
        const inputIoPorts = link.n
            ? inputEntry.recipe.input.filter((ioPort) => ioPort.snapshot.key === link.n)
            : inputEntry.recipe.input;
        const outputIoPorts = link.n
            ? outputEntry.recipe.output.filter((ioPort) => ioPort.snapshot.key === link.n)
            : outputEntry.recipe.output;

        for (const inputIoPort of inputIoPorts) {
            const outputIoPort = outputIoPorts.find((ioPort) => {
                if (ioPort.snapshot.key !== inputIoPort.snapshot.key) return false;
                return !usedPairs.has(`${inputIoPort.snapshot.ioPortId}|${ioPort.snapshot.ioPortId}`);
            });
            if (!outputIoPort) continue;

            usedPairs.add(`${inputIoPort.snapshot.ioPortId}|${outputIoPort.snapshot.ioPortId}`);
            const loadedLink = this.snapshotFactory.newIOLinkSnapshot({
                linkId: newId(),
                sourceIoPortId: outputIoPort.snapshot.ioPortId,
                sourceFactoryId: outputEntry.factory.snapshot.factoryId,
                targetIoPortId: inputIoPort.snapshot.ioPortId,
                targetFactoryId: inputEntry.factory.snapshot.factoryId,
            });
            inputIoPort.snapshot.links.push(loadedLink);
            outputIoPort.snapshot.links.push(loadedLink);
            return loadedLink;
        }
        errorCollector.collectError(`Cannot load link "${outputEntry.label}" => "${inputEntry.label}"`);
        return undefined;
    }

    protected __applyIoOrder(original: GameRecipeIOBase[], order?: number[]): GameRecipeIOBase[] {
        if (!order) return [...original];
        const result = [...original];
        order.forEach((originalIndex, customIndex) => {
            const ioPort = original[originalIndex];
            if (ioPort) result[customIndex] = ioPort;
        });
        return result;
    }
}
