import type { FactorySnapshotBase } from '#core/game/model/ModelSnapshot.js';

import { FactoryActionBase } from './FactoryActionBase.js';

export class UpgradeFactoryAction extends FactoryActionBase {
    private readonly __direction: -1 | 1;
    private __factoryIdUpgraded: string | undefined;
    private __snapshot: FactorySnapshotBase | undefined;
    private __snapshotRedo: FactorySnapshotBase | undefined;

    constructor(factoryId: string, direction: -1 | 1) {
        super(factoryId);
        this.__direction = direction;
    }

    override redo() {
        if (this.__snapshotRedo !== undefined) {
            this.__snapshotRedo.loadFromSnapshot();
            return;
        }
        const originalFactory = this.__factory;
        if (!originalFactory) return;
        this.__snapshot ??= originalFactory.saveToSnapshot();
        const upgradedFactory = originalFactory.upgrade(this.__direction);
        this.__factoryIdUpgraded = upgradedFactory?.factoryId;
    }
    override undo() {
        const upgradedFactory = this.__flowChartModel?.factoryById(this.__factoryIdUpgraded ?? '');
        if (!upgradedFactory) return;
        this.__snapshotRedo ??= upgradedFactory.saveToSnapshot();
        upgradedFactory.deleteFactory();
        this.__snapshot?.loadFromSnapshot();
    }
}
