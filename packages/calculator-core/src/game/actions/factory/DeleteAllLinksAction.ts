import { LoadFromSnapshotStage, type SnapshotBase } from '#core/game/model/index.js';

import { FactoryActionBase } from './FactoryActionBase.js';

export class DeleteAllLinksAction extends FactoryActionBase {
    private __snapshot: SnapshotBase | undefined;

    override redo() {
        const factory = this.__factory;
        if (!factory) return;
        this.__snapshot ??= factory.selectedRecipe?.saveToSnapshot();
        factory.deleteAllLinks();
    }
    override undo() {
        this.__snapshot?.loadFromSnapshot({ stage: LoadFromSnapshotStage.FACTORY_LINK });
    }
}
