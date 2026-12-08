import type { FactoryModelBaseImpl } from '../FactoryModel.js';
import type { FlowChartModelBaseImpl } from '../FlowChartModel.js';
import type { RecipeModelBaseImpl } from '../RecipeModel.js';
import type { XYPosition } from './internal.js';

export const LoadFromSnapshotStage = {
    FACTORY: 1,
    FACTORY_LINK: 2,
    FLOWCHART_LINK: 2,
} as const;

export type LoadFromSnapshotOptions = {
    stage?: number;
};

export type SnapshotBase = {
    freeze: (recursive?: boolean) => void;
    loadFromSnapshot: (options?: LoadFromSnapshotOptions) => void;
};

export abstract class SnapshotBaseImpl implements SnapshotBase {
    protected readonly flowChart: FlowChartModelBaseImpl;
    constructor(flowChart: FlowChartModelBaseImpl) {
        this.flowChart = flowChart;
    }

    abstract loadFromSnapshot(options?: LoadFromSnapshotOptions): void;
    abstract freeze(recursive?: boolean): void;
}

export type IOLinkSnapshotDataBase = {
    readonly linkId: string;
    readonly sourceFactoryId: string;
    readonly sourceIoPortId: string;
    readonly targetFactoryId: string;
    readonly targetIoPortId: string;
};

export class IOLinkSnapshotBase extends SnapshotBaseImpl {
    readonly snapshot: IOLinkSnapshotDataBase;
    protected __cache: Record<string, unknown> = {};
    constructor(flowChart: FlowChartModelBaseImpl, snapshot: IOLinkSnapshotDataBase) {
        super(flowChart);
        this.snapshot = snapshot;
    }

    override loadFromSnapshot(options?: LoadFromSnapshotOptions) {
        this.__loadFromSnapshot(options);
    }

    protected __loadFromSnapshot(_options?: LoadFromSnapshotOptions) {
        const snapshot = this.snapshot;
        const link = this.flowChart.__createLink0(snapshot.sourceIoPortId, snapshot.targetIoPortId, this);
        link?.__loadFromSnapshot(this);
        return link;
    }

    override freeze(): void {
        Object.freeze(this.snapshot);
        Object.freeze(this);
    }
}

export type RecipeIOSnapshotDataBase = {
    readonly factoryId: string;
    readonly ioPortId: string;
    readonly key: string;
    readonly links: IOLinkSnapshotBase[];
};

export class RecipeIOSnapshotBase extends SnapshotBaseImpl {
    readonly snapshot: RecipeIOSnapshotDataBase;
    protected __cache: Record<string, unknown> = {};
    constructor(flowChart: FlowChartModelBaseImpl, snapshot: RecipeIOSnapshotDataBase) {
        super(flowChart);
        this.snapshot = snapshot;
    }

    override loadFromSnapshot(options?: LoadFromSnapshotOptions) {
        this.__loadFromSnapshot(options);
    }

    protected __loadFromSnapshot(options?: LoadFromSnapshotOptions) {
        const stage = options?.stage;
        const snapshot = this.snapshot;
        const ioPort = this.flowChart.__ioPortById(snapshot.ioPortId);
        if (!ioPort) return undefined;
        if (
            stage === undefined ||
            stage === LoadFromSnapshotStage.FACTORY_LINK ||
            stage === LoadFromSnapshotStage.FLOWCHART_LINK
        ) {
            ioPort.__deleteAllLinks();
            ioPort.__loadFromSnapshot(this);
            snapshot.links.forEach((l) => l.loadFromSnapshot(options));
        }
        return ioPort;
    }

    override freeze(recursive?: boolean): void {
        if (recursive) {
            this.snapshot.links.forEach((l) => l.freeze());
        }
        Object.freeze(this.snapshot);
        Object.freeze(this);
    }
}

export type RecipeSnapshotDataBase = {
    readonly factoryId: string;
    readonly input: RecipeIOSnapshotBase[];
    readonly key: string;
    readonly output: RecipeIOSnapshotBase[];
};

type IoPortSnapshot = { index: number; snapshot: RecipeIOSnapshotBase };
type RecipeSnapshotBaseCacheType = {
    inputMap?: Map<string, IoPortSnapshot> | undefined;
    outputMap: Map<string, IoPortSnapshot> | undefined;
};

export class RecipeSnapshotBase extends SnapshotBaseImpl {
    readonly snapshot: RecipeSnapshotDataBase;
    protected __cache: Record<string, unknown> = {};
    constructor(flowChart: FlowChartModelBaseImpl, snapshot: RecipeSnapshotDataBase) {
        super(flowChart);
        this.snapshot = snapshot;
    }

    override loadFromSnapshot(options?: LoadFromSnapshotOptions) {
        this.__loadFromSnapshot(options);
    }

    protected __loadFromSnapshot(options?: LoadFromSnapshotOptions) {
        const stage = options?.stage;
        const snapshot = this.snapshot;
        const factory = this.flowChart.__factoryById(snapshot.factoryId);
        if (!factory) return undefined;

        let recipe: RecipeModelBaseImpl | undefined;
        if (stage === undefined || stage === LoadFromSnapshotStage.FACTORY) {
            recipe = factory.__selectRecipe(snapshot.key, this);
            recipe?.__loadFromSnapshot(this);
        }
        if (
            stage === undefined ||
            stage === LoadFromSnapshotStage.FACTORY_LINK ||
            stage === LoadFromSnapshotStage.FLOWCHART_LINK
        ) {
            snapshot.input.forEach((input) => input.loadFromSnapshot(options));
            if (stage !== LoadFromSnapshotStage.FLOWCHART_LINK) {
                // if we are loading links globally, we only have to load one type, because they always have two sides
                snapshot.output.forEach((output) => output.loadFromSnapshot(options));
            }
        }

        recipe ??= factory.__selectedRecipeInternal;
        return recipe;
    }

    get inputMap() {
        const cache = this.__cache as RecipeSnapshotBaseCacheType;
        let __inputMap = cache.inputMap;
        if (!__inputMap) {
            const snapshot = this.snapshot;
            __inputMap = new Map<string, IoPortSnapshot>(
                (snapshot.input ?? []).map((i, index) => [i.snapshot.key, { snapshot: i, index }])
            );
            cache.inputMap = __inputMap;
        }
        return __inputMap;
    }

    get outputMap() {
        const cache = this.__cache as RecipeSnapshotBaseCacheType;
        let __outputMap = cache.outputMap;
        if (!__outputMap) {
            const snapshot = this.snapshot;
            __outputMap = new Map<string, IoPortSnapshot>(
                (snapshot.output ?? []).map((i, index) => [i.snapshot.key, { snapshot: i, index }])
            );
            cache.outputMap = __outputMap;
        }
        return __outputMap;
    }

    override freeze(recursive?: boolean): void {
        if (recursive) {
            this.snapshot.input.forEach((i) => i.freeze());
            this.snapshot.output.forEach((o) => o.freeze());
        }
        Object.freeze(this.snapshot);
        Object.freeze(this);
    }
}

export type FactorySnapshotDataBase = {
    readonly count: number;
    readonly factoryId: string;
    readonly isFlipped: boolean;
    readonly key: string;
    readonly locked: boolean;
    readonly position: XYPosition;
    readonly recipe?: RecipeSnapshotBase;
    readonly weight?: number;
};

export class FactorySnapshotBase extends SnapshotBaseImpl {
    readonly snapshot: FactorySnapshotDataBase;
    protected __cache: Record<string, unknown> = {};
    constructor(flowChart: FlowChartModelBaseImpl, snapshot: FactorySnapshotDataBase) {
        super(flowChart);
        this.snapshot = snapshot;
    }

    override loadFromSnapshot(options?: LoadFromSnapshotOptions) {
        this.__loadFromSnapshot(options);
    }

    protected __loadFromSnapshot(options?: LoadFromSnapshotOptions) {
        const stage = options?.stage;
        const snapshot = this.snapshot;

        let factory: FactoryModelBaseImpl | undefined;
        if (stage === undefined || stage === LoadFromSnapshotStage.FACTORY) {
            const factory0 = this.flowChart.__addFactory(snapshot.key, this);
            factory0.__loadFromSnapshot(this);
            factory = factory0;
        }
        snapshot.recipe?.loadFromSnapshot(options);

        factory ??= this.flowChart.__factoryById(snapshot.factoryId);
        return factory;
    }

    override freeze(recursive?: boolean): void {
        if (recursive) {
            this.snapshot.recipe?.freeze();
        }
        Object.freeze(this.snapshot);
        Object.freeze(this);
    }
}

export type FlowChartSnapshotDataBase = {
    readonly chartName: string;
    readonly factories: FactorySnapshotBase[];
    readonly nextId: number;
};

export class FlowChartSnapshotBase extends SnapshotBaseImpl {
    readonly snapshot: FlowChartSnapshotDataBase;
    protected __cache: Record<string, unknown> = {};
    constructor(flowChart: FlowChartModelBaseImpl, snapshot: FlowChartSnapshotDataBase) {
        super(flowChart);
        this.snapshot = snapshot;
    }

    override loadFromSnapshot(options?: LoadFromSnapshotOptions) {
        this.flowChart.__loadFromSnapshotBegin(this);
        try {
            this.__loadFromSnapshot(options);
        } finally {
            this.flowChart.__loadFromSnapshotFinish(this);
        }
    }

    protected __loadFromSnapshot(options?: LoadFromSnapshotOptions) {
        const snapshot = this.snapshot;
        this.flowChart.__loadFromSnapshot(this);

        // factories, then links
        snapshot.factories.forEach((factory) =>
            factory.loadFromSnapshot({
                ...options,
                stage: LoadFromSnapshotStage.FACTORY,
            })
        );

        snapshot.factories.forEach((factory) =>
            factory.loadFromSnapshot({
                ...options,
                stage: LoadFromSnapshotStage.FLOWCHART_LINK,
            })
        );
    }

    override freeze(recursive?: boolean): void {
        if (recursive) {
            this.snapshot.factories.forEach((f) => f.freeze());
        }
        Object.freeze(this.snapshot);
        Object.freeze(this);
    }
}
