import type { SnapshotBase } from '#core/game/model/index.js';

import { FactoryActionBase } from './FactoryActionBase.js';

export class SelectRecipeAction extends FactoryActionBase {
    private readonly __recipeKey: string;
    private __snapshot: SnapshotBase | undefined;
    private __snapshotRedo: SnapshotBase | undefined;

    constructor(factoryId: string, recipeKey: string) {
        super(factoryId);
        this.__recipeKey = recipeKey;
    }

    override redo() {
        if (this.__snapshotRedo !== undefined) {
            this.__snapshotRedo.loadFromSnapshot();
            return;
        }
        const factory = this.__factory;
        if (!factory) return;
        this.__snapshot ??= factory.selectedRecipe?.saveToSnapshot();
        factory.selectRecipe(this.__recipeKey);
    }
    override undo() {
        const factory = this.__factory;
        if (!factory) return;
        this.__snapshotRedo ??= factory.selectedRecipe?.saveToSnapshot();
        this.__snapshot?.loadFromSnapshot();
    }
}
