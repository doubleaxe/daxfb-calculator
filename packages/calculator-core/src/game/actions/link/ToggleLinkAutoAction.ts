import { ActionBase } from '../Action.js';
import { SelectRecipeAction } from '../factory/SelectRecipeAction.js';
import { CreateLinkAction } from './CreateLinkAction.js';
import { ToggleLinkAction } from './ToggleLinkAction.js';

export class ToggleLinkAutoAction extends ActionBase {
    private readonly __sourceIoPortId: string;
    private readonly __targetFactoryId: string;
    private __actions: ActionBase[] | undefined;

    constructor(sourceIoPortId: string, targetFactoryId: string) {
        super();
        this.__sourceIoPortId = sourceIoPortId;
        this.__targetFactoryId = targetFactoryId;
    }

    override redo() {
        const flowChart = this.__flowChartModel;
        if (!flowChart) return;
        if (this.__actions === undefined) {
            const sourceIoPort = flowChart.ioPortById(this.__sourceIoPortId);
            const targetFactory = flowChart.factoryById(this.__targetFactoryId);
            if (!sourceIoPort || !targetFactory) return;

            const recipes = targetFactory.possibleRecipesForIoPort(sourceIoPort);
            const recipeKeyFirst = recipes[0];
            if (recipes.some((recipeKey) => targetFactory.selectedRecipe?.key === recipeKey)) {
                // already selected, just toggle link
                const targetIoPort = targetFactory.getIoPortByKey(sourceIoPort.key ?? '');
                if (targetIoPort) {
                    const action = new ToggleLinkAction(this.__sourceIoPortId, targetIoPort.ioPortId);
                    action.init(flowChart);
                    action.redo();
                    this.__actions = [action];
                }
            } else if (recipeKeyFirst) {
                const actions: ActionBase[] = [];
                let action: ActionBase;
                action = new SelectRecipeAction(this.__targetFactoryId, recipeKeyFirst);
                action.init(flowChart);
                action.redo();
                actions.push(action);
                // no need to toggle link, if we have to select recipe, then link is never there
                // we already switched recipe
                const targetIoPort = targetFactory.getIoPortByKey(sourceIoPort.key ?? '');
                if (targetIoPort) {
                    action = new CreateLinkAction(this.__sourceIoPortId, targetIoPort.ioPortId);
                    action.init(flowChart);
                    action.redo();
                    actions.push(action);
                }
                this.__actions = actions;
            }
            return;
        }
        this.__actions.forEach((action) => action.redo());
    }

    override undo() {
        this.__actions?.forEach((action) => action.undo());
    }
}
