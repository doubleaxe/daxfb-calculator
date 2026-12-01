import type { FactoryModelBase } from '../model/index.js';
import { GlpkGraphSolver } from './GraphSolver.js';
import { findIslands } from './GraphWalker.js';

async function _solveGraph(solver: GlpkGraphSolver, factories: Iterable<FactoryModelBase>) {
    const arraySeparateIslands = findIslands(factories);

    for (const island of arraySeparateIslands) {
        await solver.solve(island.factories, island.links);
    }
}

export function solveGraph(factories: Iterable<FactoryModelBase>) {
    return _solveGraph(new GlpkGraphSolver(), factories);
}

export function useSolveGraphSingleton() {
    const solver = new GlpkGraphSolver();
    let solving = Promise.resolve();

    return (factories: Iterable<FactoryModelBase>) => {
        solving = solving.then(() => _solveGraph(solver, factories));
        return solving;
    };
}
