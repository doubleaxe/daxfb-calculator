import { createNanoEvents, type Emitter } from 'nanoevents';
import { debounce } from 'perfect-debounce';

import type { ErrorCollector } from '#core/utils/ErrorCollector.js';

import { useSolveGraphSingleton } from '../graph/Solver.js';
import type { GameDataBase } from '../parser/index.js';
import type { CreateFactoryModel, FactoryModelBaseImpl } from './FactoryModel.js';
import type { FlowChartEventsBase } from './FlowChartEvents.js';
import { createFlowChartHelpers, type FlowChartHelpersBase } from './internal/FlowChartHelpers.js';
import { getNextId, resetIdStore } from './internal/internal.js';
import type { SerializedFlowChart } from './internal/ModelSerialized.js';
import type { CreateIOLinkModel, IOLinkModelBaseImpl } from './IOLinkModel.js';
import type { FactorySnapshotBase, FlowChartSnapshotBase, IOLinkSnapshotBase } from './ModelSnapshot.js';
import type { RecipeIOModelBaseImpl } from './RecipeIOModel.js';
import type { FactoryModelBase, IOLinkModelBase, RecipeIOModelBase } from './types.js';

export abstract class FlowChartModelBaseImpl {
    private __events: Emitter<FlowChartEventsBase>;
    protected __chartName = '';
    readonly gameData;

    protected readonly __items = new Map<string, FactoryModelBaseImpl>();
    protected __itemsGeneration = 0;
    protected readonly __links = new Map<string, IOLinkModelBaseImpl>();
    protected __linksGeneration = 0;
    protected readonly __ioPorts = new Map<string, RecipeIOModelBaseImpl>();

    protected readonly __factoryConstructor: CreateFactoryModel;
    protected readonly __ioLinkConstructor: CreateIOLinkModel;
    protected __helpersInstance: FlowChartHelpersBase | undefined;

    protected __solveFrozen = false;
    protected __changedItems: FactoryModelBaseImpl[] = [];
    protected __solveEntireGraph = false;
    protected __solver = useSolveGraphSingleton();

    constructor(
        gameData: GameDataBase,
        __factoryConstructor: CreateFactoryModel,
        __ioLinkConstructor: CreateIOLinkModel
    ) {
        this.__events = createNanoEvents<FlowChartEventsBase>();
        this.__factoryConstructor = __factoryConstructor;
        this.__ioLinkConstructor = __ioLinkConstructor;
        this.gameData = gameData;
        this.resetChartName();
    }

    get __helpers() {
        if (this.__helpersInstance) return this.__helpersInstance;
        this.__helpersInstance = createFlowChartHelpers(this);
        return this.__helpersInstance;
    }
    get __snapshotFactory() {
        return this.__helpers.snapshotFactory;
    }

    get events(): Emitter<FlowChartEventsBase> {
        return this.__events;
    }

    get defaultChartName() {
        return `${this.gameData.description.description} New Flow Chart`;
    }
    get items(): IterableIterator<FactoryModelBase> {
        return this.__items.values();
    }
    get itemsGeneration() {
        return this.__itemsGeneration;
    }
    get links(): IterableIterator<IOLinkModelBase> {
        return this.__links.values();
    }
    get linksGeneration() {
        return this.__linksGeneration;
    }

    itemById(itemId: string): FactoryModelBase | undefined {
        return this.__itemById(itemId);
    }
    __itemById(itemId: string) {
        return this.__items.get(itemId);
    }

    findConnectable(io: RecipeIOModelBase) {
        const connectable: {
            factory: FactoryModelBase;
            io?: RecipeIOModelBase;
        }[] = [];
        for (const item of this.__items.values()) {
            if (item.factoryId === io.factory.factoryId) continue;
            if (item.isAlreadyLinked(io)) continue;
            const connectableIo = item.__findConnectable(io);
            if (connectableIo) {
                connectable.push({ factory: item, io: connectableIo });
                continue;
            }
            if (item.possibleRecipesForIo(io).length) {
                connectable.push({ factory: item });
            }
        }
        return connectable;
    }

    get chartName() {
        return this.__chartName;
    }
    setChartName(name: string) {
        this.__chartName = name;
    }
    resetChartName() {
        this.__chartName = this.defaultChartName;
    }

    addItem(key: string): FactoryModelBase {
        return this.__addItem(key);
    }
    __addItem(key: string, snapshot?: FactorySnapshotBase): FactoryModelBaseImpl {
        const item = this.__factoryConstructor(this, key, snapshot);
        // invalid item
        if (!item.key) return item;
        this.__items.set(item.factoryId, item);
        this.__requestSolveGraph([item]);
        this.__itemsGeneration++;
        return item;
    }

    __deleteItem(item: FactoryModelBaseImpl) {
        //if it is not linked to anything, it will not change graph
        //if it linked - __deleteLink will cause graph update
        this.__items.delete(item.factoryId);
        this.__itemsGeneration++;
    }

    linkById(linkId: string): IOLinkModelBase | undefined {
        return this.__links.get(linkId);
    }

    createLink(sourceIoPortId: string, targetIoPortId: string): IOLinkModelBase | undefined {
        return this.__createLink0(sourceIoPortId, targetIoPortId);
    }

    __createLink0(sourceIoPortId: string, targetIoPortId: string, snapshot?: IOLinkSnapshotBase) {
        const sourceIOPort = this.__ioPorts.get(sourceIoPortId);
        const targetIOPort = this.__ioPorts.get(targetIoPortId);
        if (!sourceIOPort || !targetIOPort) {
            return undefined;
        }
        return this.__createLink(sourceIOPort, targetIOPort, snapshot);
    }

    __createLink(
        sourceIOPort: RecipeIOModelBaseImpl,
        targetIOPort: RecipeIOModelBaseImpl,
        snapshot?: IOLinkSnapshotBase
    ) {
        if (!!sourceIOPort.isInput === !!targetIOPort.isInput || !sourceIOPort.isConnectable(targetIOPort)) {
            return undefined;
        }
        const existingLink = sourceIOPort.findAlreadyLinked(targetIOPort);
        if (existingLink) {
            return undefined;
        }
        const input = sourceIOPort.isInput ? sourceIOPort : targetIOPort;
        const output = targetIOPort.isInput ? targetIOPort : sourceIOPort;
        const link = this.__ioLinkConstructor(input, output, snapshot);
        this.__links.set(link.linkId, link);
        input.__addLink(link);
        output.__addLink(link);
        this.__requestSolveGraph([sourceIOPort.__factory, targetIOPort.__factory]);
        this.__linksGeneration++;
        return link;
    }

    __deleteLink(link: IOLinkModelBaseImpl, changedItems: FactoryModelBaseImpl[] | undefined) {
        this.__links.delete(link.linkId);
        this.__requestSolveGraph(changedItems);
        this.__linksGeneration++;
    }

    ioPortById(ioPortId: string): RecipeIOModelBase | undefined {
        return this.__ioPortById(ioPortId);
    }
    __ioPortById(ioPortId: string) {
        return this.__ioPorts.get(ioPortId);
    }

    __registerIoPorts(ioPorts: RecipeIOModelBaseImpl[]) {
        ioPorts.forEach((port) => this.__ioPorts.set(port.ioPortId, port));
    }
    __unregisterIoPorts(ioPorts: RecipeIOModelBaseImpl[]) {
        ioPorts.forEach((port) => this.__ioPorts.delete(port.ioPortId));
    }

    clear() {
        this.__clear();
        resetIdStore();
        this.__itemsGeneration++;
        this.__linksGeneration++;
    }
    protected __clear() {
        this.__items.clear();
        this.__links.clear();
        this.resetChartName();
    }

    save() {
        const snapshot = this.saveToSnapshot();
        const serialized = this.__helpers.snapshotToSerializedCompactForm.toSerializedCompactForm(snapshot);
        return serialized;
    }
    load(serialized: SerializedFlowChart, errorCollector: ErrorCollector) {
        resetIdStore();
        const snapshot = this.__helpers.snapshotFromSerializedCompactForm.fromSerializedCompactForm(
            serialized,
            errorCollector
        );
        this.__load(snapshot, errorCollector);
    }

    protected __load(snapshot: FlowChartSnapshotBase, errorCollector?: ErrorCollector) {
        this.__solveFrozen = true;
        try {
            this.__clear();
            snapshot.loadFromSnapshot();
        } catch (err) {
            errorCollector?.collectError(err);
        } finally {
            this.__solveFrozen = false;
        }
        this.requestSolveGraph();
        this.__itemsGeneration++;
        this.__linksGeneration++;
    }

    saveToSnapshot() {
        const snapshot = this.__snapshotFactory.newFlowChartSnapshot({
            nextId: getNextId(),
            chartName: this.__chartName,
            items: [...this.__items.values()].map((item) => item.saveToSnapshot()),
        });
        return snapshot;
    }
    __loadFromSnapshot(_snapshot: FlowChartSnapshotBase) {
        const snapshot = _snapshot.snapshot;
        resetIdStore(snapshot.nextId);
        this.__chartName = snapshot.chartName || this.defaultChartName;
    }

    requestSolveGraph() {
        this.__requestSolveGraph(undefined);
    }

    __requestSolveGraph(changedItems: (FactoryModelBaseImpl | undefined)[] | undefined) {
        if (this.__solveFrozen) return;

        if (changedItems) {
            this.__changedItems = this.__changedItems.concat(changedItems.filter((item) => !!item));
            this.__debouncedSolveGraph().catch(() => {});
            return;
        }

        this.__changedItems = [];
        this.__solveEntireGraph = true;
        this.__debouncedSolveGraph.flush()?.catch(() => {});
    }
    protected __debouncedSolveGraph = debounce(() => {
        this.__solveGraph();
    }, 200);
    protected __solveGraph() {
        let changedItems = this.__changedItems;
        const solveEntireGraph = this.__solveEntireGraph;
        this.__changedItems = [];
        this.__solveEntireGraph = false;
        if (!solveEntireGraph) {
            //filter, because may be already deleted
            changedItems = changedItems.filter((item) => this.__items.has(item.factoryId));
            if (!changedItems.length) return;
        }

        const solveFrozen = this.__solveFrozen;
        this.__solveFrozen = true;
        try {
            this.__solveGraphInternal(changedItems);
        } finally {
            this.__solveFrozen = solveFrozen;
        }
    }
    protected __solveGraphInternal(_changedItems: FactoryModelBaseImpl[]) {
        this.events.emit('solveGraph', _changedItems);
        this.__solver(_changedItems.length ? _changedItems : this.__items.values()).catch(() => {});
    }
}
