import vueTs from '@doubleaxe/eslint-config/vue-ts';
import modulePathFixer from '@doubleaxe/eslint-plugin-module-path-fixer';
import { defineConfig } from 'eslint/config';

const patterns = vueTs.patterns;
const configs = vueTs.configs;

const nodeFiles = [...patterns.toolsEs, ...patterns.toolsTs, '**/panda.config.ts', '**/postcss.config.js'];

export default defineConfig([
    {
        ignores: ['**/gamedata-generated/src/*/', '**/generated'],
    },
    {
        name: 'es',
        files: [...patterns.esFilter, ...patterns.tsFilter, ...patterns.vueFilter],
        extends: [configs.esNextRoot],
        plugins: {
            'module-path-fixer': modulePathFixer,
        },
        rules: {
            'module-path-fixer/prefer-alias-or-relative': ['error'],
            'module-path-fixer/extensions': ['error', { extension: 'always', index: 'always' }],
        },
    },
    {
        name: 'ts',
        files: [...patterns.tsFilter, ...patterns.vueFilter],
        extends: [configs.tsRoot],
        rules: {
            '@typescript-eslint/no-shadow': [
                'error',
                {
                    builtinGlobals: true,
                    allow: ['Text'],
                },
            ],
            '@typescript-eslint/no-unnecessary-condition': ['off'],
        },
    },
    {
        name: 'vue',
        files: patterns.vueFilter,
        extends: [configs.vueTsRoot],
    },
    {
        name: 'web',
        files: ['packages/calculator-core/**', 'packages/calculator-games/**', 'packages/calculator-ui/**'],
        ignores: [...nodeFiles],
        extends: [configs.browser],
    },
    {
        name: 'node',
        files: ['packages/gamedata/**', 'packages/calculator-styles/**', ...nodeFiles],
        extends: [configs.node],
    },
]);
