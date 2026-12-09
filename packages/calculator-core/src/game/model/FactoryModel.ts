import { reactivity } from '#core/utils/reactivity.js';

import { NodeStatus } from './constants.js';
import type { FlowChartModelBaseImpl } from './FlowChartModel.js';
import type { XYPosition } from './internal/internal.js';
import type { FactorySnapshotBase, RecipeSnapshotBase, SnapshotBase } from './internal/ModelSnapshot.js';
import { ItemModelBaseImpl } from './ItemModel.js';
import type { CreateRecipeModel, RecipeModelBaseImpl } from './RecipeModel.js';
import type { FactoryModelBase, RecipeIOModelBase, RecipeModelBase } from './types.js';

export type CreateFactoryModel<
    CHART extends FlowChartModelBaseImpl = FlowChartModelBaseImpl,
    SNAP extends FactorySnapshotBase = FactorySnapshotBase,
    FACT extends FactoryModelBaseImpl = FactoryModelBaseImpl,
> = (__flowChart: CHART, key: string, snapshot: SNAP | undefined) => FACT;

export abstract class FactoryModelBaseImpl extends ItemModelBaseImpl {
    public status: NodeStatus = NodeStatus.None;
    public partOfCycle = false;
    public chainContainsError = false;

    protected __position: XYPosition = { x: 0, y: 0 };
    protected __isFlipped = false;
    protected __count = 1;
    protected __solvedCount: number | undefined = undefined;
    protected __weight: number | undefined = undefined;
    protected __locked = false;
    protected readonly __recipesDictionary;
    protected __selectedRecipe: RecipeModelBaseImpl | undefined;

    protected readonly __recipeModelConstructor: CreateRecipeModel;

    constructor(
        __flowChart: FlowChartModelBaseImpl,
        key: string,
        snapshot: FactorySnapshotBase | undefined,
        __recipeModelConstructor: CreateRecipeModel
    ) {
        super(__flowChart, __flowChart.gameData.getGameItem(key), snapshot?.snapshot.factoryId);
        this.__recipeModelConstructor = __recipeModelConstructor;
        this.__recipesDictionary = __flowChart.gameData.getItemRecipeDictionary(this.__item);

        const recipes = this.__recipesDictionary.recipes;
        if (!snapshot?.snapshot.recipe && recipes.length && recipes[0]) {
            // snapshot will select recipe later
            this.__selectedRecipe = reactivity().makeDeepReactive(
                __recipeModelConstructor(this, recipes[0].key, undefined)
            );
        }
    }

    isUpgradable(direction?: -1 | 1): boolean {
        if (!this.__item?.prevTier && !this.__item?.nextTier) return false;
        if (direction === undefined) return true;
        if (direction < 0 && this.__item?.prevTier) return true;
        if (direction > 0 && this.__item?.nextTier) return true;
        return false;
    }
    upgrade(direction: -1 | 1): FactoryModelBase | undefined {
        //tricky. will recreate new factory, and place it instead of old one
        const nextTier = direction > 0 ? this.__item?.nextTier : this.__item?.prevTier;
        if (!nextTier) return undefined;
        const key = this.__flowChart.gameData.getGameItemByName(nextTier)?.key;
        if (!key) return undefined;

        const newFactory = this.__flowChart.__addFactory(key);
        newFactory.__isFlipped = this.__isFlipped;
        newFactory.__position = this.__position;
        newFactory.__count = this.__count;
        newFactory.__weight = this.__weight;
        newFactory.__locked = this.__locked;
        if (this.__selectedRecipe) {
            newFactory.__selectSimilarRecipe(this.__selectedRecipe);
        }

        this.deleteFactory();
        return newFactory;
    }

    get factoryId() {
        return this.__itemId;
    }
    get position() {
        return this.__position;
    }
    get isFlipped() {
        return this.__isFlipped;
    }
    get selectedRecipe(): RecipeModelBase | undefined {
        return this.__selectedRecipe;
    }
    get __selectedRecipeInternal() {
        return this.__selectedRecipe;
    }
    get recipes() {
        return this.__recipesDictionary.recipes;
    }
    get count() {
        return this.__count;
    }
    get solvedCount() {
        return this.__solvedCount;
    }
    get weight() {
        return this.__weight;
    }
    get locked() {
        return this.__locked;
    }

    setCount(count: number) {
        this.__count = count;
        this.__flowChart.__requestSolveGraph([this]);
    }
    setSolvedCount(solvedCount: number | undefined) {
        this.__solvedCount = solvedCount;
    }
    setWeight(weight: number | undefined) {
        this.__weight = weight;
        this.__flowChart.__requestSolveGraph([this]);
    }
    setLocked(locked: boolean) {
        this.__locked = locked;
        this.__flowChart.__requestSolveGraph([this]);
    }
    setFlipped(isFlipped: boolean) {
        this.__isFlipped = isFlipped;
    }
    resetSolutionStatus() {
        this.chainContainsError = false;
        for (const ioPort of this.__selectedRecipe?.ioPorts ?? []) {
            ioPort.setCausesSolvingError(false);
            for (const link of ioPort.links) {
                link.setFlow(undefined);
            }
        }
    }
    possibleRecipesForIoPort(sourceIoPort?: RecipeIOModelBase): string[] {
        if (!sourceIoPort) return [];
        return this.__possibleRecipesForItem(sourceIoPort.key, sourceIoPort.isInput ? 1 : -1);
    }
    __possibleRecipesForItem(itemKey: string | undefined, direction: number): string[] {
        let possibleRecipesArray: string[] = [];
        if (!itemKey) return possibleRecipesArray;
        if (direction <= 0) {
            const possibleRecipes = this.__recipesDictionary.recipesByInputMap.get(itemKey);
            if (possibleRecipes) possibleRecipesArray = possibleRecipesArray.concat(possibleRecipes);
        }
        if (direction >= 0) {
            const possibleRecipes = this.__recipesDictionary.recipesByOutputMap.get(itemKey);
            if (possibleRecipes) possibleRecipesArray = possibleRecipesArray.concat(possibleRecipes);
        }
        return possibleRecipesArray;
    }
    __selectSimilarRecipe(otherRecipe: RecipeModelBaseImpl) {
        //try to select similar recipe
        //next tier may not have same recipe, we must just check all io ports, and select most appropriate
        const recipeWeight = new Map<string, number>();
        const calcWeight = (
            ioPortArray: IterableIterator<RecipeIOModelBase> | undefined,
            recipeMap: ReadonlyMap<string, string[]>
        ) => {
            if (!ioPortArray) {
                return;
            }
            for (const ioPort of ioPortArray) {
                const recipe = recipeMap.get(ioPort.key ?? '') ?? [];
                for (const recipeItem of recipe) {
                    const weight = recipeWeight.get(recipeItem) ?? 0;
                    recipeWeight.set(recipeItem, weight + 1);
                }
            }
        };
        calcWeight(otherRecipe.input, this.__recipesDictionary.recipesByInputMap);
        calcWeight(otherRecipe.output, this.__recipesDictionary.recipesByOutputMap);
        const selectedRecipe = [...recipeWeight.entries()].sort((a, b) => b[1] - a[1])?.[0]?.[0];

        if (selectedRecipe) {
            this.__selectRecipe(selectedRecipe);
            if (this.__selectedRecipe) {
                otherRecipe.__copySimilarLinksTo(this.__selectedRecipe);
            }
        }
    }

    setPosition(position: XYPosition) {
        this.__position = position;
    }

    deleteAllLinks() {
        this.__selectedRecipe?.__deleteAllLinks();
    }
    deleteFactory() {
        //if it is not linked to anything, it will not change graph
        //if it linked - __deleteLink will cause graph update
        this.__selectedRecipe?.__deleteRecipe();
        this.__flowChart?.__deleteFactory(this);
    }

    selectRecipe(key: string) {
        const selected = this.__selectRecipe(key);
        this.__flowChart.__requestSolveGraph([this]);
        return !!selected;
    }
    __selectRecipe(key: string, snapshot?: RecipeSnapshotBase) {
        const oldRecipe = this.__selectedRecipe;
        if (!snapshot && key === oldRecipe?.key) return undefined;
        const newRecipe = reactivity().makeDeepReactive(this.__recipeModelConstructor(this, key, snapshot));
        if (!snapshot) {
            //try to persist similar links from old recipe to new one
            oldRecipe?.__copySimilarLinksTo(newRecipe);
        }
        oldRecipe?.__deleteRecipe();
        this.__selectedRecipe = newRecipe;
        return newRecipe;
    }

    __getRecipe(key: string) {
        return this.__recipesDictionary.recipesMap.get(key);
    }
    getIoPortByKey(key: string) {
        return this.__selectedRecipe?.getIoPortByKey(key);
    }
    __findConnectable(target: RecipeIOModelBase) {
        return this.__selectedRecipe?.__findConnectable(target);
    }
    isAlreadyLinked(target: RecipeIOModelBase) {
        return this.__selectedRecipe?.isAlreadyLinked(target);
    }

    saveToSnapshot(): SnapshotBase {
        return this.__saveToSnapshot();
    }
    __saveToSnapshot() {
        const snapshot = this.__flowChart.__snapshotFactory.newFactorySnapshot({
            count: this.__count,
            isFlipped: this.__isFlipped,
            factoryId: this.factoryId,
            key: this.key ?? '',
            locked: this.__locked,
            position: { x: this.__position.x, y: this.__position.y },
            recipe: this.__selectedRecipe?.__saveToSnapshot(),
            weight: this.__weight,
        });
        snapshot.freeze();
        return snapshot;
    }
    __loadFromSnapshot(_snapshot: FactorySnapshotBase) {
        const snapshot = _snapshot.snapshot;
        this.__count = snapshot.count;
        this.__isFlipped = snapshot.isFlipped;
        this.__locked = snapshot.locked;
        this.__position = { x: snapshot.position.x, y: snapshot.position.y };
        this.__weight = snapshot.weight;
        this.__flowChart.__requestSolveGraph([this]);
    }
}
