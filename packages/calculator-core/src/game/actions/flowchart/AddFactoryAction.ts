import type { SnapshotBase, XYPosition } from '#core/game/model/index.js';

import { ActionBase } from '../Action.js';

export class AddFactoryAction extends ActionBase {
    protected readonly __key: string;
    protected readonly __position: XYPosition;
    private __factoryIdAdded: string | undefined;
    private __snapshotRedo: SnapshotBase | undefined;

    constructor(key: string, position: XYPosition) {
        super();
        this.__key = key;
        this.__position = position;
    }

    override redo() {
        if (this.__snapshotRedo !== undefined) {
            this.__snapshotRedo.loadFromSnapshot();
            return;
        }
        const factory = this.__flowChartModel?.addFactory(this.__key);
        if (!factory) return;
        factory.setPosition(this.__position);
        this.__factoryIdAdded = factory.factoryId;
    }
    override undo() {
        const factory = this.__flowChartModel?.factoryById(this.__factoryIdAdded ?? '');
        if (!factory) return;
        this.__snapshotRedo ??= factory.saveToSnapshot();
        factory.deleteFactory();
    }
}
