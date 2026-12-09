import { createNanoEvents, type Emitter } from 'nanoevents';
import { debounce } from 'perfect-debounce';

import type { ErrorCollector } from '#core/utils/ErrorCollector.js';
import { reactivity } from '#core/utils/reactivity.js';

import { useSolveGraphSingleton } from '../graph/Solver.js';
import type { GameDataBase } from '../parser/index.js';
import type { CreateFactoryModel, FactoryModelBaseImpl } from './FactoryModel.js';
import type { FlowChartEventsBase } from './FlowChartEvents.js';
import { createFlowChartHelpers, type FlowChartHelpersBase } from './internal/FlowChartHelpers.js';
import { getNextId, resetIdStore } from './internal/internal.js';
import type { SerializedFlowChart } from './internal/ModelSerialized.js';
import type {
    FactorySnapshotBase,
    FlowChartSnapshotBase,
    IOLinkSnapshotBase,
    SnapshotBase,
} from './internal/ModelSnapshot.js';
import type { CreateIOLinkModel, IOLinkModelBaseImpl } from './IOLinkModel.js';
import type { RecipeIOModelBaseImpl } from './RecipeIOModel.js';
import type { FactoryModelBase, IOLinkModelBase, RecipeIOModelBase } from './types.js';

export abstract class FlowChartModelBaseImpl {
    private __events: Emitter<FlowChartEventsBase>;
    protected __chartName = '';
    readonly gameData;

    protected readonly __factories;
    protected __factoriesGeneration = 0;
    protected readonly __links;
    protected __linksGeneration = 0;
    protected readonly __ioPorts;

    protected readonly __factoryConstructor: CreateFactoryModel;
    protected readonly __ioLinkConstructor: CreateIOLinkModel;
    protected __helpersInstance: FlowChartHelpersBase | undefined;

    protected __solveFrozen = false;
    protected __changedFactories: FactoryModelBaseImpl[];
    protected __solveEntireGraph = false;
    protected __solver;

    constructor(
        gameData: GameDataBase,
        __factoryConstructor: CreateFactoryModel,
        __ioLinkConstructor: CreateIOLinkModel
    ) {
        const { makeNonReactive } = reactivity();
        this.__events = makeNonReactive(createNanoEvents<FlowChartEventsBase>());
        this.__factories = makeNonReactive(new Map<string, FactoryModelBaseImpl>());
        this.__links = makeNonReactive(new Map<string, IOLinkModelBaseImpl>());
        this.__ioPorts = makeNonReactive(new Map<string, RecipeIOModelBaseImpl>());
        this.__factoryConstructor = __factoryConstructor;
        this.__ioLinkConstructor = __ioLinkConstructor;
        this.__changedFactories = makeNonReactive([]);
        this.__solver = makeNonReactive(useSolveGraphSingleton());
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
    get factories(): IterableIterator<FactoryModelBase> {
        return this.__factories.values();
    }
    get factoriesGeneration() {
        return this.__factoriesGeneration;
    }
    get links(): IterableIterator<IOLinkModelBase> {
        return this.__links.values();
    }
    get linksGeneration() {
        return this.__linksGeneration;
    }

    factoryById(factoryId: string): FactoryModelBase | undefined {
        return this.__factoryById(factoryId);
    }
    __factoryById(factoryId: string) {
        return this.__factories.get(factoryId);
    }

    findConnectable(ioPort: RecipeIOModelBase) {
        const connectable: {
            factory: FactoryModelBase;
            ioPort?: RecipeIOModelBase;
        }[] = [];
        for (const factory of this.__factories.values()) {
            if (factory.factoryId === ioPort.factory.factoryId) continue;
            if (factory.isAlreadyLinked(ioPort)) continue;
            const connectableIoPort = factory.__findConnectable(ioPort);
            if (connectableIoPort) {
                connectable.push({ factory, ioPort: connectableIoPort });
                continue;
            }
            if (factory.possibleRecipesForIoPort(ioPort).length) {
                connectable.push({ factory });
            }
        }
        return connectable;
    }

    get chartName() {
        return this.__chartName;
    }
    setChartName(chartName: string) {
        this.__chartName = chartName;
    }
    resetChartName() {
        this.__chartName = this.defaultChartName;
    }

    addFactory(key: string): FactoryModelBase {
        return this.__addFactory(key);
    }
    __addFactory(key: string, snapshot?: FactorySnapshotBase): FactoryModelBaseImpl {
        const factory = reactivity().makeDeepReactive(this.__factoryConstructor(this, key, snapshot));
        // invalid factory
        if (!factory.key) return factory;
        this.__factories.set(factory.factoryId, factory);
        this.__requestSolveGraph([factory]);
        this.__factoriesGeneration++;
        return factory;
    }

    __deleteFactory(factory: FactoryModelBaseImpl) {
        //if it is not linked to anything, it will not change graph
        //if it linked - __deleteLink will cause graph update
        this.__factories.delete(factory.factoryId);
        this.__factoriesGeneration++;
    }

    linkById(linkId: string): IOLinkModelBase | undefined {
        return this.__links.get(linkId);
    }

    createLink(sourceIoPortId: string, targetIoPortId: string): IOLinkModelBase | undefined {
        return this.__createLink0(sourceIoPortId, targetIoPortId);
    }

    __createLink0(sourceIoPortId: string, targetIoPortId: string, snapshot?: IOLinkSnapshotBase) {
        const sourceIoPort = this.__ioPorts.get(sourceIoPortId);
        const targetIoPort = this.__ioPorts.get(targetIoPortId);
        if (!sourceIoPort || !targetIoPort) {
            return undefined;
        }
        return this.__createLink(sourceIoPort, targetIoPort, snapshot);
    }

    __createLink(
        sourceIoPort: RecipeIOModelBaseImpl,
        targetIoPort: RecipeIOModelBaseImpl,
        snapshot?: IOLinkSnapshotBase
    ) {
        if (!!sourceIoPort.isInput === !!targetIoPort.isInput || !sourceIoPort.isConnectable(targetIoPort)) {
            return undefined;
        }
        const existingLink = sourceIoPort.findAlreadyLinked(targetIoPort);
        if (existingLink) {
            return undefined;
        }
        const input = sourceIoPort.isInput ? sourceIoPort : targetIoPort;
        const output = sourceIoPort.isInput ? targetIoPort : sourceIoPort;
        const link = reactivity().makeDeepReactive(this.__ioLinkConstructor(input, output, snapshot));
        this.__links.set(link.linkId, link);
        input.__addLink(link);
        output.__addLink(link);
        this.__requestSolveGraph([sourceIoPort.__factory, targetIoPort.__factory]);
        this.__linksGeneration++;
        return link;
    }

    __deleteLink(link: IOLinkModelBaseImpl, changedFactories: FactoryModelBaseImpl[] | undefined) {
        this.__links.delete(link.linkId);
        this.__requestSolveGraph(changedFactories);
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
        this.__factoriesGeneration++;
        this.__linksGeneration++;
    }
    protected __clear() {
        this.__factories.clear();
        this.__links.clear();
        this.resetChartName();
    }

    save() {
        const snapshot = this.__saveToSnapshot();
        const serialized = this.__helpers.snapshotToSerializedCompactForm.toSerializedCompactForm(snapshot);
        return serialized;
    }
    load(serialized: SerializedFlowChart, errorCollector: ErrorCollector) {
        resetIdStore();
        const snapshot = this.__helpers.snapshotFromSerializedCompactForm.fromSerializedCompactForm(
            serialized,
            errorCollector
        );
        try {
            snapshot.loadFromSnapshot();
        } catch (err) {
            errorCollector?.collectError(err);
        }
    }

    saveToSnapshot(): SnapshotBase {
        return this.__saveToSnapshot();
    }
    __saveToSnapshot() {
        const snapshot = this.__snapshotFactory.newFlowChartSnapshot({
            nextId: getNextId(),
            chartName: this.__chartName,
            factories: [...this.__factories.values()].map((factory) => factory.__saveToSnapshot()),
        });
        snapshot.freeze();
        return snapshot;
    }
    __loadFromSnapshotBegin(_snapshot: FlowChartSnapshotBase) {
        this.__solveFrozen = true;
        this.__clear();
    }
    __loadFromSnapshot(_snapshot: FlowChartSnapshotBase) {
        const snapshot = _snapshot.snapshot;
        this.__chartName = snapshot.chartName || this.defaultChartName;
    }
    __loadFromSnapshotFinish(_snapshot: FlowChartSnapshotBase) {
        const snapshot = _snapshot.snapshot;
        resetIdStore(snapshot.nextId);
        this.__solveFrozen = false;
        this.requestSolveGraph();
        this.__factoriesGeneration++;
        this.__linksGeneration++;
    }

    requestSolveGraph() {
        this.__requestSolveGraph(undefined);
    }

    __requestSolveGraph(changedFactories: (FactoryModelBaseImpl | undefined)[] | undefined) {
        if (this.__solveFrozen) return;

        if (changedFactories) {
            this.__changedFactories = this.__changedFactories.concat(changedFactories.filter((factory) => !!factory));
            this.__debouncedSolveGraph().catch(() => {});
            return;
        }

        this.__changedFactories = [];
        this.__solveEntireGraph = true;
        this.__debouncedSolveGraph().catch(() => {});
        this.__debouncedSolveGraph.flush()?.catch(() => {});
    }
    protected __debouncedSolveGraph = debounce(() => {
        this.__solveGraph();
    }, 200);
    protected __solveGraph() {
        let changedFactories = this.__changedFactories;
        const solveEntireGraph = this.__solveEntireGraph;
        this.__changedFactories = [];
        this.__solveEntireGraph = false;
        if (!solveEntireGraph) {
            //filter, because may be already deleted
            changedFactories = changedFactories.filter((factory) => this.__factories.has(factory.factoryId));
            if (!changedFactories.length) return;
        }

        const solveFrozen = this.__solveFrozen;
        this.__solveFrozen = true;
        try {
            this.__solveGraphInternal(changedFactories);
        } finally {
            this.__solveFrozen = solveFrozen;
        }
    }
    protected __solveGraphInternal(_changedFactories: FactoryModelBaseImpl[]) {
        this.events.emit('solveGraph', _changedFactories);
        this.__solver(_changedFactories.length ? _changedFactories : this.__factories.values()).catch(() => {});
    }
}
