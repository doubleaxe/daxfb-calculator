import { ActionBase } from '../Action.js';
import { CreateLinkAction } from './CreateLinkAction.js';
import { DeleteLinkAction } from './DeleteLinkAction.js';

export class ToggleLinkAction extends ActionBase {
    private readonly __sourceIoPortId: string;
    private readonly __targetIoPortId: string;
    private __action: ActionBase | undefined;

    constructor(sourceIoPortId: string, targetIoPortId: string) {
        super();
        this.__sourceIoPortId = sourceIoPortId;
        this.__targetIoPortId = targetIoPortId;
    }

    override redo() {
        const flowChart = this.__flowChartModel;
        if (!flowChart) return;
        if (this.__action === undefined) {
            const sourceIoPort = flowChart.ioPortById(this.__sourceIoPortId);
            const targetIoPort = flowChart.ioPortById(this.__targetIoPortId);
            if (!sourceIoPort || !targetIoPort) return;
            const existingConnection = sourceIoPort.findAlreadyLinked(targetIoPort);
            if (existingConnection) {
                this.__action = new DeleteLinkAction(existingConnection.linkId);
            } else {
                this.__action = new CreateLinkAction(this.__sourceIoPortId, this.__targetIoPortId);
            }
            this.__action?.init(flowChart);
        }
        this.__action.redo();
    }
    override undo() {
        this.__action?.undo();
    }
}
