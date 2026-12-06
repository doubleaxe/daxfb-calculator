import type { GLPK as GlpkType, LP } from 'glpk.js';

import type { FactoryModelBase, IOLinkModelBase } from '../model/index.js';

export class GlpkGraphSolver {
    private glpkInstance: GlpkType | undefined;

    private static GLPK: () => Promise<GlpkType> | undefined;
    private static readonly SLACK_PENALTY = 10000;
    private static readonly CYCLE_BREAK_EPSILON = 0.0001;
    private static readonly SINK_FLOW_EPSILON = 0.01;

    private async getGlpk() {
        // Initialize WebAssembly engine
        GlpkGraphSolver.GLPK ??= (await import('glpk.js')).default;
        this.glpkInstance ??= await GlpkGraphSolver.GLPK();
        return this.glpkInstance!;
    }

    public async solve(factories: FactoryModelBase[], links: IOLinkModelBase[]) {
        const glpk = await this.getGlpk();
        const lp = this.generateLp(glpk, factories, links);

        const result = await glpk.solve(lp, {
            // Suppress stdout
            msglev: glpk.GLP_MSG_OFF,
            // Use presolver to compress sparse matrix
            presol: true,
        });

        const resultStatus = result.result?.status;
        const isOptimal = resultStatus === glpk.GLP_OPT || resultStatus === glpk.GLP_FEAS;
        this.applySolution(isOptimal, result.result?.vars ?? {}, factories, links);
    }

    private generateLp(glpk: GlpkType, factories: FactoryModelBase[], links: IOLinkModelBase[]): LP {
        const objectiveVars: LP['objective']['vars'] = [];
        const subjectTo: LP['subjectTo'] = [];
        const bounds: NonNullable<LP['bounds']> = [];

        // 1. OBJECTIVE
        const hasAnyTarget = factories.some((factory) => !factory.locked && factory.weight !== undefined);

        for (const factory of factories) {
            if (factory.locked) continue;
            const weight = hasAnyTarget ? (factory.weight ?? 0) : 1;
            if (weight !== 0) {
                objectiveVars.push({ name: `m_${factory.factoryId}`, coef: weight });
            }
        }

        // Add tiny penalty to link flows to stop zero-cost cycle loops
        for (const link of links) {
            objectiveVars.push({
                name: `l_${link.linkId}`,
                coef: -GlpkGraphSolver.CYCLE_BREAK_EPSILON,
            });
        }

        // Add heavy penalty to sinks (surplus) and sources (deficits)
        // only penalize internal bottlenecks
        for (const factory of factories) {
            for (const outIoPort of factory.selectedRecipe?.output ?? []) {
                if (outIoPort.linksCount > 0) {
                    objectiveVars.push({
                        name: `sink_${outIoPort.ioPortId}`,
                        coef: -GlpkGraphSolver.SLACK_PENALTY,
                    });
                }
            }
            for (const inIoPort of factory.selectedRecipe?.input ?? []) {
                if (inIoPort.linksCount > 0) {
                    objectiveVars.push({
                        name: `src_${inIoPort.ioPortId}`,
                        coef: -GlpkGraphSolver.SLACK_PENALTY,
                    });
                }
            }
        }

        // 2. CONSTRAINTS
        for (const factory of factories) {
            const mKey = factory.factoryId;

            for (const outIoPort of factory.selectedRecipe?.output ?? []) {
                const outKey = outIoPort.ioPortId;
                const vars: LP['subjectTo'][number]['vars'] = [];

                for (const link of outIoPort.links) {
                    vars.push({ name: `l_${link.linkId}`, coef: -1 });
                }

                vars.push({ name: `sink_${outKey}`, coef: -1 });
                vars.push({ name: `m_${mKey}`, coef: outIoPort.flowMax });
                subjectTo.push({
                    name: `c_out_${outKey}`,
                    vars,
                    bnds: { type: glpk.GLP_FX, ub: 0, lb: 0 },
                });
            }

            for (const inIoPort of factory.selectedRecipe?.input ?? []) {
                const inKey = inIoPort.ioPortId;
                const vars: LP['subjectTo'][number]['vars'] = [];

                for (const link of inIoPort.links) {
                    vars.push({ name: `l_${link.linkId}`, coef: 1 });
                }

                vars.push({ name: `src_${inKey}`, coef: 1 });
                vars.push({ name: `m_${mKey}`, coef: -inIoPort.flowMax });
                subjectTo.push({
                    name: `c_in_${inKey}`,
                    vars,
                    bnds: { type: glpk.GLP_FX, ub: 0, lb: 0 },
                });
            }
        }

        // 3. BOUNDS
        for (const factory of factories) {
            const varName = `m_${factory.factoryId}`;
            const targetCount = factory.count ?? 1;

            if (factory.locked) {
                bounds.push({ name: varName, type: glpk.GLP_FX, lb: targetCount, ub: targetCount });
            } else {
                bounds.push({ name: varName, type: glpk.GLP_DB, lb: 0, ub: targetCount });
            }
        }

        for (const link of links) {
            bounds.push({ name: `l_${link.linkId}`, type: glpk.GLP_LO, lb: 0, ub: 0 });
        }

        for (const factory of factories) {
            for (const outIoPort of factory.selectedRecipe?.output ?? []) {
                bounds.push({ name: `sink_${outIoPort.ioPortId}`, type: glpk.GLP_LO, lb: 0, ub: 0 });
            }
            for (const inIoPort of factory.selectedRecipe?.input ?? []) {
                bounds.push({ name: `src_${inIoPort.ioPortId}`, type: glpk.GLP_LO, lb: 0, ub: 0 });
            }
        }

        return {
            name: 'FactoryFlow',
            objective: {
                direction: glpk.GLP_MAX,
                name: 'obj',
                vars: objectiveVars,
            },
            subjectTo,
            bounds,
        };
    }

    private applySolution(
        isOptimal: boolean,
        vars: Record<string, number>,
        factories: FactoryModelBase[],
        links: IOLinkModelBase[]
    ) {
        // Apply factory rates
        for (const factory of factories) {
            const val = vars[`m_${factory.factoryId}`] ?? 0;
            factory.setSolvedCount(isOptimal ? Math.max(0, val) : 0);
            factory.resetSolutionStatus();
        }

        // Apply link flows directly
        for (const link of links) {
            const flow = vars[`l_${link.linkId}`] ?? 0;
            link.setFlow(isOptimal ? Math.max(0, flow) : 0);
        }

        if (!isOptimal) {
            for (const factory of factories) factory.chainContainsError = true;
            return;
        }

        // Evaluate slack activation for unbalanced ports
        for (const factory of factories) {
            let hasUnbalancedSlack = false;

            for (const outIoPort of factory.selectedRecipe?.output ?? []) {
                const sinkFlow = vars[`sink_${outIoPort.ioPortId}`] ?? 0;
                if (outIoPort.linksCount > 0 && sinkFlow > GlpkGraphSolver.SINK_FLOW_EPSILON) {
                    outIoPort.setCausesSolvingError(true);
                    hasUnbalancedSlack = true;
                }
            }

            for (const inIoPort of factory.selectedRecipe?.input ?? []) {
                const srcFlow = vars[`src_${inIoPort.ioPortId}`] ?? 0;
                if (inIoPort.linksCount > 0 && srcFlow > GlpkGraphSolver.SINK_FLOW_EPSILON) {
                    inIoPort.setCausesSolvingError(true);
                    hasUnbalancedSlack = true;
                }
            }

            if (hasUnbalancedSlack) {
                factory.chainContainsError = true;
            }
        }
    }
}
