import type { SnapshotBase } from '#core/game/model/index.js';

import { FactoryActionBase } from './FactoryActionBase.js';

export class DeleteFactoryAction extends FactoryActionBase {
    private __snapshot: SnapshotBase | undefined;

    override redo() {
        const factory = this.__factory;
        if (!factory) return;
        this.__snapshot ??= factory.saveToSnapshot();
        factory.deleteFactory();
    }
    override undo() {
        this.__snapshot?.loadFromSnapshot();
    }
}
