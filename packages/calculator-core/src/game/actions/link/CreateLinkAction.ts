import type { IOLinkSnapshotBase } from '#core/game/model/ModelSnapshot.js';

import { ActionBase } from '../Action.js';

export class CreateLinkAction extends ActionBase {
    private readonly __sourceIoPortId: string;
    private readonly __targetIoPortId: string;
    private __linkId: string | undefined;
    private __snapshotRedo: IOLinkSnapshotBase | undefined;

    constructor(sourceIoPortId: string, targetIoPortId: string) {
        super();
        this.__sourceIoPortId = sourceIoPortId;
        this.__targetIoPortId = targetIoPortId;
    }

    override redo() {
        if (this.__snapshotRedo !== undefined) {
            this.__snapshotRedo.loadFromSnapshot();
            return;
        }
        const flowChart = this.__flowChartModel;
        const link = flowChart?.createLink(this.__sourceIoPortId, this.__targetIoPortId);
        this.__linkId = link?.linkId;
    }

    override undo() {
        const link = this.__flowChartModel?.linkById(this.__linkId ?? '');
        if (!link) return;
        this.__snapshotRedo ??= link.saveToSnapshot();
        link.deleteLink();
    }
}
