import { formatNumber } from '#core/utils/format.js';

import type { GameRecipeIOBase } from '../parser/index.js';
import { GameRecipeIOFlagsBase } from '../parser/index.js';
import { EdgeStatus } from './constants.js';
import type { RecipeIOSnapshotBase, SnapshotBase } from './internal/ModelSnapshot.js';
import type { IOLinkModelBaseImpl } from './IOLinkModel.js';
import { ItemModelBaseImpl } from './ItemModel.js';
import type { RecipeModelBaseImpl } from './RecipeModel.js';
import type { FactoryModelBase, IOLinkModelBase, RecipeIOModelBase } from './types.js';

export type CreateRecipeIOModel<
    REC extends RecipeModelBaseImpl = RecipeModelBaseImpl,
    IOJ extends GameRecipeIOBase = GameRecipeIOBase,
    SNAP extends RecipeIOSnapshotBase = RecipeIOSnapshotBase,
    IO extends RecipeIOModelBaseImpl = RecipeIOModelBaseImpl,
> = (__recipe: REC, __io: IOJ, snapshot: SNAP | undefined) => IO;

export abstract class RecipeIOModelBaseImpl extends ItemModelBaseImpl {
    public status: EdgeStatus = EdgeStatus.None;
    public causesSolvingError = false;

    readonly isInput;

    protected readonly __ioPort;
    readonly __recipe;
    protected readonly __links = new Map<string, IOLinkModelBaseImpl>();

    constructor(__recipe: RecipeModelBaseImpl, __ioPort: GameRecipeIOBase, snapshot: RecipeIOSnapshotBase | undefined) {
        super(__recipe.__factory.__flowChart, __ioPort.product, snapshot?.snapshot.ioPortId);

        this.__ioPort = __ioPort;
        this.__recipe = __recipe;
        this.isInput = __ioPort.isInput;
    }

    get ioPortId() {
        return this.__itemId;
    }
    get isHidden() {
        return !!(this.__ioPort.flags & GameRecipeIOFlagsBase.Hidden);
    }
    get isFlipped() {
        return this.__recipe.__factory.isFlipped;
    }
    get factory(): FactoryModelBase {
        return this.__factory;
    }
    get __factory() {
        return this.__recipe.__factory;
    }

    override get key() {
        return this.__item?.key;
    }
    override get label() {
        return this.__item?.label;
    }
    override get image() {
        return this.__item?.image;
    }

    get links(): IterableIterator<IOLinkModelBase> {
        return this.__links.values();
    }
    get linksCount() {
        return this.__links.size;
    }

    get flowMax() {
        const time = this.__ioPort.recipe.time;
        if (!time) return this.__ioPort.count;
        return (this.__ioPort.count * 60) / time;
    }
    get __combinedFlowMax() {
        return this.flowMax * this.__factory.count;
    }
    get __combinedFlowTotal() {
        return this.flowMax * (this.__factory.solvedCount ?? 0);
    }
    get __flowLinks() {
        const flow = [...this.__links.values()].reduce((acc: number | undefined, link) => {
            if (acc === undefined || link.flow === undefined) return acc ?? link.flow;
            return (acc ?? 0) + (link.flow ?? 0);
        }, undefined);
        return flow;
    }
    formatCombinedFlowMax() {
        return formatNumber(this.__combinedFlowMax);
    }
    formatCombinedFlowTotal() {
        return formatNumber(this.__combinedFlowTotal);
    }

    setCausesSolvingError(causesSolvingError: boolean) {
        this.causesSolvingError = causesSolvingError;
    }

    isConnectable(target: RecipeIOModelBase) {
        const sourceItem = this.key;
        const targetItem = target.key;
        return sourceItem === targetItem;
    }
    findAlreadyLinked(target: RecipeIOModelBase): IOLinkModelBase | undefined {
        for (const link of this.__links.values()) {
            if (link.__getOtherSide(this)?.ioPortId === target.ioPortId) return link;
        }
        return undefined;
    }

    __addLink(link: IOLinkModelBaseImpl) {
        this.__links.set(link.linkId, link);
    }
    __deleteLink(linkId: string) {
        this.__links.delete(linkId);
        return this.__factory;
    }
    __deleteAllLinks() {
        const __links = [...this.__links.values()];
        __links.forEach((link) => link.deleteLink());
    }
    __copySimilarLinksTo(targetIoPort: RecipeIOModelBaseImpl) {
        const __flowChart = this.__factory.__flowChart;
        for (const link of this.__links.values()) {
            const otherSide = link.__getOtherSide(this);
            if (!otherSide) continue;
            __flowChart.__createLink(otherSide, targetIoPort);
        }
    }

    saveToSnapshot(): SnapshotBase {
        return this.__saveToSnapshot();
    }
    __saveToSnapshot() {
        const snapshot = this.__flowChart.__snapshotFactory.newRecipeIoPortSnapshot({
            ioPortId: this.ioPortId,
            factoryId: this.__factory.factoryId,
            key: this.key ?? '',
            links: [...this.__links.values()].map((link) => link.__saveToSnapshot()),
        });
        snapshot.freeze();
        return snapshot;
    }
    __loadFromSnapshot(_snapshot: RecipeIOSnapshotBase) {}
}
