import { reactivity } from '#core/utils/reactivity.js';

import type { FlowChartModelBase } from '../model/index.js';
import type { ActionBase } from './Action.js';

export class HistoryManagerImpl {
    private readonly __flowChartModel: FlowChartModelBase;
    private __undoStack: ActionBase[];
    private __undoStackLength = 0;
    private __redoStack: ActionBase[];
    private __redoStackLength = 0;

    constructor(flowChartModel: FlowChartModelBase) {
        const { makeNonReactive } = reactivity();
        this.__flowChartModel = flowChartModel;
        this.__undoStack = makeNonReactive([]);
        this.__redoStack = makeNonReactive([]);
    }

    get canUndo() {
        return this.__undoStackLength > 0;
    }
    get canRedo() {
        return this.__redoStackLength > 0;
    }

    execute(action: ActionBase) {
        action.init(this.__flowChartModel);
        action.redo();
        this.__undoStack.push(action);
        this.__undoStackLength++;
        this.__redoStack = [];
    }

    undo() {
        const action = this.__undoStack.pop();
        this.__undoStackLength--;
        if (!action) return;
        action.undo();
        this.__redoStack.push(action);
        this.__redoStackLength++;
    }

    redo() {
        const action = this.__redoStack.pop();
        this.__redoStackLength--;
        if (!action) return;
        action.redo();
        this.__undoStack.push(action);
        this.__undoStackLength++;
    }

    clear() {
        const { makeNonReactive } = reactivity();
        this.__undoStack = makeNonReactive([]);
        this.__redoStack = makeNonReactive([]);
    }
}
