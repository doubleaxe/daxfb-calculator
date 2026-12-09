import { reactivity } from '#core/utils/reactivity.js';

import type { GameRecipeIOBase } from '../parser/index.js';
import type { FactoryModelBaseImpl } from './FactoryModel.js';
import type { RecipeSnapshotBase, SnapshotBase } from './internal/ModelSnapshot.js';
import type { CreateRecipeIOModel, RecipeIOModelBaseImpl } from './RecipeIOModel.js';
import type { RecipeIOModelBase } from './types.js';

export type CreateRecipeModel<
    FACT extends FactoryModelBaseImpl = FactoryModelBaseImpl,
    SNAP extends RecipeSnapshotBase = RecipeSnapshotBase,
    REC extends RecipeModelBaseImpl = RecipeModelBaseImpl,
> = (__factory: FACT, key: string, snapshot: SNAP | undefined) => REC;

export abstract class RecipeModelBaseImpl {
    readonly __factory;
    protected readonly __recipe;
    protected readonly __input: RecipeIOModelBaseImpl[];
    protected readonly __output: RecipeIOModelBaseImpl[];
    protected readonly __ioPortArray;
    protected readonly __ioPortByKey;

    protected readonly __ioPortConstructor: CreateRecipeIOModel;

    constructor(
        __factory: FactoryModelBaseImpl,
        key: string,
        snapshot: RecipeSnapshotBase | undefined,
        __ioPortConstructor: CreateRecipeIOModel
    ) {
        this.__ioPortConstructor = __ioPortConstructor;
        this.__factory = __factory;
        const recipe = __factory.__getRecipe(key);
        this.__recipe = recipe;

        const snapshotInputMap = snapshot?.inputMap;
        const snapshotOutputMap = snapshot?.outputMap;

        const { makeDeepReactive } = reactivity();
        this.__input =
            recipe?.input.map((ioPort: GameRecipeIOBase) =>
                makeDeepReactive(__ioPortConstructor(this, ioPort, snapshotInputMap?.get(ioPort.key)?.snapshot))
            ) ?? [];
        this.__output =
            recipe?.output.map((ioPort: GameRecipeIOBase) =>
                makeDeepReactive(__ioPortConstructor(this, ioPort, snapshotOutputMap?.get(ioPort.key)?.snapshot))
            ) ?? [];

        if (snapshotInputMap && snapshotOutputMap) {
            this.__input.sort(
                (ioPort1, ioPort2) =>
                    (snapshotInputMap.get(ioPort1.key ?? '')?.index ?? 0) -
                    (snapshotInputMap.get(ioPort2.key ?? '')?.index ?? 0)
            );
            this.__output.sort(
                (ioPort1, ioPort2) =>
                    (snapshotOutputMap.get(ioPort1.key ?? '')?.index ?? 0) -
                    (snapshotOutputMap.get(ioPort2.key ?? '')?.index ?? 0)
            );
        }

        const ioPortArray = [...this.__input, ...this.__output];
        this.__ioPortArray = ioPortArray;
        this.__ioPortByKey = new Map(ioPortArray.map((ioPort) => [ioPort.key, ioPort]));
        __factory.__flowChart.__registerIoPorts(ioPortArray);
    }

    get key() {
        return this.__recipe?.key;
    }
    get input(): IterableIterator<RecipeIOModelBase> {
        return this.__input[Symbol.iterator]();
    }
    get output(): IterableIterator<RecipeIOModelBase> {
        return this.__output[Symbol.iterator]();
    }
    get ioPorts(): IterableIterator<RecipeIOModelBase> {
        return this.__ioPortArray[Symbol.iterator]();
    }

    get visibleInput(): RecipeIOModelBase[] {
        return this.__input.filter((ioPort) => !ioPort.isHidden);
    }
    get invisibleInput(): RecipeIOModelBase[] {
        return this.__input.filter((ioPort) => ioPort.isHidden);
    }
    get visibleOutput(): RecipeIOModelBase[] {
        return this.__output.filter((ioPort) => !ioPort.isHidden);
    }
    get invisibleOutput(): RecipeIOModelBase[] {
        return this.__output.filter((ioPort) => ioPort.isHidden);
    }

    getIoPortByKey(key: string): RecipeIOModelBase | undefined {
        return this.__ioPortByKey.get(key);
    }
    __findConnectable(target: RecipeIOModelBase) {
        const otherSide = target.isInput ? this.__output : this.__input;
        return otherSide.find((ioPort) => ioPort.isConnectable(target));
    }
    isAlreadyLinked(target: RecipeIOModelBase) {
        const otherSide = target.isInput ? this.__output : this.__input;
        return !!otherSide.find((ioPort) => !!ioPort.findAlreadyLinked(target));
    }
    __deleteAllLinks() {
        this.__ioPortArray.forEach((ioPort) => ioPort.__deleteAllLinks());
    }
    __deleteRecipe() {
        this.__deleteAllLinks();
        this.__factory.__flowChart.__unregisterIoPorts(this.__ioPortArray);
    }
    __copySimilarLinksTo(targetRecipe: RecipeModelBaseImpl) {
        for (const targetIoPort of targetRecipe.__ioPortArray) {
            const possibleSimilarIoPort = targetIoPort.isInput ? this.__input : this.__output;
            const similarIoPort = possibleSimilarIoPort.find((ioPort) => ioPort.key === targetIoPort.key);
            if (!similarIoPort) continue;
            similarIoPort.__copySimilarLinksTo(targetIoPort);
        }
    }

    saveToSnapshot(): SnapshotBase {
        return this.__saveToSnapshot();
    }
    __saveToSnapshot() {
        const snapshot = this.__factory.__flowChart.__snapshotFactory.newRecipeSnapshot({
            factoryId: this.__factory.factoryId,
            input: this.__input.map((ioPort) => ioPort.__saveToSnapshot()),
            key: this.key ?? '',
            output: this.__output.map((ioPort) => ioPort.__saveToSnapshot()),
        });
        snapshot.freeze();
        return snapshot;
    }
    __loadFromSnapshot(_snapshot: RecipeSnapshotBase) {
        this.__factory.__flowChart.__requestSolveGraph([this.__factory]);
    }
}
