import { freezeMap, freezeSet } from '@daxfb/shared/common-utils/CollectionUtils.js';
import type {
    GameDataBaseJson,
    GameDescriptionBaseJson,
    GameItemBaseJson,
    GameItemImageJson,
    GameItemRefBaseJson,
    GameRecipeBaseJson,
    GameRecipeDictionaryBaseJson,
    GameRecipeDictionaryReferenceBaseJson,
    GameRecipeIOBaseJson,
} from '@daxfb/shared/types/gamedata/common.js';
import { GameItemFlagsBase, GameItemTypeBase, GameRecipeIOFlagsBase } from '@daxfb/shared/types/gamedata/common.js';
import type { ReadonlyInterfaceOf } from '@daxfb/shared/types/UtilityTypes.js';

import { isAbstractClassItem } from './GameDataUtils.js';

export type CreateGameItem<ITMJ extends GameItemBaseJson, ITM extends GameItemBase> = (
    _item: ITMJ,
    _locale: GameItemLocale,
    order: number
) => ITM;
export abstract class GameItemBaseImpl implements GameItemBaseJson {
    cost?: GameItemRefBaseJson[];
    flags: number;
    image?: GameItemImageJson;
    key!: string;
    name!: string;
    nextTier?: string;
    prevTier?: string;
    recipe?: GameRecipeDictionaryReferenceBaseJson;
    tier?: number;
    type: number;

    label: string;
    lowerLabel: string;
    order: number;
    recipeDictionary?: GameRecipeDictionaryBase;

    constructor(_item: GameItemBaseJson, _locale: GameItemLocale, order: number) {
        Object.assign(this, _item);

        this.flags = _item.flags ?? GameItemFlagsBase.None;
        this.type = _item.type ?? GameItemTypeBase.Unknown;

        const label = _locale.get(_item.key) ?? _item.name;
        this.label = label;
        this.lowerLabel = label.toLowerCase();
        this.order = order;
    }

    postInit(_recipeDictionary: GameRecipeDictionaryBase) {
        this.recipeDictionary = _recipeDictionary;
    }
    freeze() {
        if (this.image) Object.freeze(this.image);
        if (this.recipe) Object.freeze(this.recipe);
        if (this.cost) {
            this.cost.forEach((cost) => Object.freeze(cost));
            Object.freeze(this.cost);
        }
        Object.freeze(this);
    }
}
export type GameItemBase = ReadonlyInterfaceOf<GameItemBaseImpl>;

export type RecipeIOOptions = {
    isInput: boolean;
};
export type CreateGameRecipeIO = (
    recipe: GameRecipeBase,
    ioPort: GameRecipeIOBaseJson,
    options: RecipeIOOptions
) => GameRecipeIOBase;
export abstract class GameRecipeIOBaseImpl implements GameRecipeIOBaseJson {
    count!: number;
    key!: string;
    name!: string;
    flags: number;

    isInput: boolean;
    product!: GameItemBase;
    recipe: GameRecipeBase;

    constructor(_recipe: GameRecipeBase, _ioPort: GameRecipeIOBaseJson, options: RecipeIOOptions) {
        Object.assign(this, _ioPort);

        this.isInput = options.isInput;
        this.flags = _ioPort.flags ?? GameRecipeIOFlagsBase.None;
        this.recipe = _recipe;
    }

    postInit(_product: GameItemBase) {
        this.product = _product;
    }
    freeze() {
        Object.freeze(this);
    }
}
export type GameRecipeIOBase = ReadonlyInterfaceOf<GameRecipeIOBaseImpl>;

export type CreateGameRecipe = (
    recipeDictionary: GameRecipeDictionaryBase,
    recipe: GameRecipeBaseJson
) => GameRecipeBase;
export abstract class GameRecipeBaseImpl implements GameRecipeBaseJson {
    input: GameRecipeIOBase[];
    key!: string;
    output: GameRecipeIOBase[];
    time!: number;

    recipeDictionary: GameRecipeDictionaryBase;

    constructor(
        _recipeDictionary: GameRecipeDictionaryBase,
        _recipe: GameRecipeBaseJson,
        createGameRecipeIO: CreateGameRecipeIO
    ) {
        Object.assign(this, _recipe);

        this.recipeDictionary = _recipeDictionary;
        this.input = this.#mapIoPorts(_recipe.input, { isInput: true }, createGameRecipeIO);
        this.output = this.#mapIoPorts(_recipe.output, { isInput: false }, createGameRecipeIO);
    }

    #mapIoPorts(
        ioPortArray: GameRecipeIOBaseJson[] | undefined,
        options: RecipeIOOptions,
        createGameRecipeIO: CreateGameRecipeIO
    ) {
        if (!ioPortArray) return [];
        return ioPortArray.map((ioPort) => createGameRecipeIO(this, ioPort, options));
    }

    freeze() {
        this.input.forEach((ioPort) => ioPort.freeze());
        Object.freeze(this.input);
        this.output.forEach((ioPort) => ioPort.freeze());
        Object.freeze(this.output);
        Object.freeze(this);
    }
}
export type GameRecipeBase = ReadonlyInterfaceOf<GameRecipeBaseImpl>;

export type CreateGameRecipeDictionary<
    RECJ extends GameRecipeDictionaryBaseJson,
    REC extends GameRecipeDictionaryBase,
> = (_recipeDictionary: null | RECJ) => REC;
export abstract class GameRecipeDictionaryBaseImpl implements GameRecipeDictionaryBaseJson {
    key!: string;
    name!: string;
    recipes: GameRecipeBase[];

    hasInputTypes!: ReadonlySet<number>;
    hasOutputTypes!: ReadonlySet<number>;

    items: GameItemBase[];
    // item name => recipe names
    recipesByInputMap!: ReadonlyMap<string, string[]>;
    recipesByOutputMap!: ReadonlyMap<string, string[]>;
    recipesMap: ReadonlyMap<string, GameRecipeBase>;

    constructor(_recipeDictionary: GameRecipeDictionaryBaseJson, createGameRecipe: CreateGameRecipe) {
        Object.assign(this, _recipeDictionary);

        this.recipes = _recipeDictionary.recipes.map((r) => createGameRecipe(this, r));
        this.items = [];
        this.recipesMap = freezeMap(new Map<string, GameRecipeBase>(this.recipes.map((r) => [r.key, r])));

        // abstract dictionary
        if (!_recipeDictionary.key) {
            this.recipesByInputMap = new Map();
            this.recipesByOutputMap = new Map();
        }
    }

    #recipesByProduct(type: 'input' | 'output') {
        const recipesByProductMap = new Map<string, string[]>();
        const hasIoPortTypes = new Set<number>();
        for (const recipe of this.recipes) {
            for (const ioPort of recipe[type]) {
                let byProduct = recipesByProductMap.get(ioPort.key);
                if (!byProduct) {
                    byProduct = [];
                    recipesByProductMap.set(ioPort.key, byProduct);
                }
                byProduct.push(recipe.key);
                if (ioPort.product.type) {
                    hasIoPortTypes.add(ioPort.product.type);
                }
            }
        }
        return {
            recipesByProductMap: freezeMap(recipesByProductMap),
            hasIoPortTypes: freezeSet(hasIoPortTypes),
        };
    }

    postInitItem(_item: GameItemBase) {
        this.items.push(_item);
    }
    postInit(items: Map<string, GameItemBase>) {
        for (const recipe of this.recipes) {
            for (const ioPort of [...recipe.input, ...recipe.output]) {
                const item = items.get(ioPort.key);
                if (item) {
                    ioPort.postInit(item);
                }
            }
        }

        const { recipesByProductMap: recipesByInputMap, hasIoPortTypes: hasInputTypes } =
            this.#recipesByProduct('input');
        this.recipesByInputMap = recipesByInputMap;
        this.hasInputTypes = hasInputTypes;

        const { recipesByProductMap: recipesByOutputMap, hasIoPortTypes: hasOutputTypes } =
            this.#recipesByProduct('output');
        this.recipesByOutputMap = recipesByOutputMap;
        this.hasOutputTypes = hasOutputTypes;
    }
    freeze() {
        this.recipes.forEach((r) => r.freeze());
        Object.freeze(this.recipes);
        Object.freeze(this.items);
        Object.freeze(this);
    }
}
export type GameRecipeDictionaryBase = ReadonlyInterfaceOf<GameRecipeDictionaryBaseImpl>;

export type GameItemLocale = ReadonlyMap<string, string>;

export abstract class ParsedGameDataBaseImpl<
    DESCJ extends GameDescriptionBaseJson,
    RECJ extends GameRecipeDictionaryBaseJson,
    REC extends GameRecipeDictionaryBase,
    ITMJ extends GameItemBaseJson,
    ITM extends GameItemBase,
> {
    emptyRecipeDictionary: REC;
    parsedItems: ReadonlyMap<string, ITM>;
    parsedItemsByName: ReadonlyMap<string, ITM>;
    parsedItemsArray: readonly ITM[];
    parsedItemsByType: ReadonlyMap<number, ITM[]>;
    parsedRecipes: ReadonlyMap<string, REC>;

    constructor(
        gameData: GameDataBaseJson<DESCJ, ITMJ, RECJ>,
        createGameItem: CreateGameItem<ITMJ, ITM>,
        createGameRecipeDictionary: CreateGameRecipeDictionary<RECJ, REC>
    ) {
        const parsedItems = new Map<string, ITM>();
        const parsedRecipes = new Map<string, REC>();

        const localeJson = gameData.locale ?? [];
        const locale: GameItemLocale = new Map<string, string>(localeJson.map(([key, value]) => [key, value]));
        gameData.items.forEach((value, index) => {
            const item = createGameItem(value, locale, index);
            parsedItems.set(value.key, item);
        });

        const parsedItemsArray = [...parsedItems.values()];
        const parsedItemsByName = new Map<string, ITM>(parsedItemsArray.map((item) => [item.name, item]));
        const parsedItemsByType = parsedItemsArray.reduce((map, item) => {
            const type = item.type;
            const items = map.get(type);
            if (!items) {
                map.set(type, [item]);
            } else {
                items.push(item);
            }
            return map;
        }, new Map<number, ITM[]>());

        // convert abstract recipes to materialized ones
        gameData.recipes.forEach((value) => {
            const dictionary: RECJ = { ...value, recipes: [] };
            for (const recipe of value.recipes) {
                const inputs = recipe.input?.map((ioPort) => parsedItems.get(ioPort.key)) ?? [];
                const outputs = recipe.output?.map((ioPort) => parsedItems.get(ioPort.key)) ?? [];
                const abstractInputs = inputs.filter((item) => isAbstractClassItem(item));
                const abstractOutputs = outputs.filter((item) => isAbstractClassItem(item));
                if (!abstractInputs.length && !abstractOutputs.length) {
                    dictionary.recipes.push(recipe);
                    continue;
                }
                if (
                    abstractInputs.length <= 1 &&
                    abstractOutputs.length <= 1 &&
                    (!abstractInputs[0] || !abstractOutputs[0] || abstractInputs[0].type === abstractOutputs[0].type)
                ) {
                    const key = abstractInputs[0]?.key ?? abstractOutputs[0]?.key;
                    const type = abstractInputs[0]?.type ?? abstractOutputs[0]?.type ?? GameItemTypeBase.Unknown;
                    const items = parsedItemsByType.get(type) ?? [];
                    for (const item of items) {
                        dictionary.recipes.push({
                            ...recipe,
                            key: `${recipe.key}|${item.key}`,
                            input: recipe.input?.map((ioPort) => {
                                if (ioPort.key === key) return { ...ioPort, key: item.key, name: item.name };
                                return ioPort;
                            }),
                            output: recipe.output?.map((ioPort) => {
                                if (ioPort.key === key) return { ...ioPort, key: item.key, name: item.name };
                                return ioPort;
                            }),
                        });
                    }
                    continue;
                }
                // TODO - maybe support cross-abstract recipes, intersections and other anomalies, currently unused
                throw new Error('Unsupported abstract recipe');
            }
            const recipeDictionary = createGameRecipeDictionary(dictionary);
            parsedRecipes.set(dictionary.key, recipeDictionary);
        });

        // now let's cross link
        for (const item of parsedItems.values()) {
            if (item.recipe) {
                const recipeDictionary = parsedRecipes.get(item.recipe.key);
                if (recipeDictionary) {
                    recipeDictionary.postInitItem(item);
                    item.postInit(recipeDictionary);
                }
            }
            item.freeze();
        }

        for (const recipeDictionary of parsedRecipes.values()) {
            recipeDictionary.postInit(parsedItems);
            recipeDictionary.freeze();
        }

        this.emptyRecipeDictionary = createGameRecipeDictionary(null);
        this.emptyRecipeDictionary.freeze();
        this.parsedItems = freezeMap(parsedItems);
        this.parsedItemsByName = freezeMap(parsedItemsByName);
        this.parsedItemsArray = Object.freeze(parsedItemsArray);
        this.parsedItemsByType = freezeMap(parsedItemsByType);
        this.parsedRecipes = freezeMap(parsedRecipes);

        Object.freeze(this);
    }
}
export type ParsedGameDataBase<
    DESCJ extends GameDescriptionBaseJson = GameDescriptionBaseJson,
    RECJ extends GameRecipeDictionaryBaseJson = GameRecipeDictionaryBaseJson,
    REC extends GameRecipeDictionaryBase = GameRecipeDictionaryBase,
    ITMJ extends GameItemBaseJson = GameItemBaseJson,
    ITM extends GameItemBase = GameItemBase,
> = ReadonlyInterfaceOf<ParsedGameDataBaseImpl<DESCJ, RECJ, REC, ITMJ, ITM>>;

export abstract class GameDataBaseImpl<
    DESCJ extends GameDescriptionBaseJson,
    RECJ extends GameRecipeDictionaryBaseJson,
    REC extends GameRecipeDictionaryBase,
    ITMJ extends GameItemBaseJson,
    ITM extends GameItemBase,
> {
    gameItemsArray;
    gameAbstractItems;
    gameItemsByType;
    #gameItemsMap;
    #gameItemsByNameMap;
    gameFactoriesArray;
    description;
    #emptyRecipeDictionary;
    constructor(
        gameData: GameDataBaseJson<DESCJ, ITMJ, RECJ>,
        parsedGameData: ParsedGameDataBase<DESCJ, RECJ, REC, ITMJ, ITM>
    ) {
        const gameItemsMap = parsedGameData.parsedItems;
        const gameItemsByNameMap = parsedGameData.parsedItemsByName;
        const gameItemsArray = parsedGameData.parsedItemsArray;
        const gameItemsByType = parsedGameData.parsedItemsByType;

        const gameAbstractItems = gameItemsArray.reduce((map, item) => {
            if (item.flags & GameItemFlagsBase.AbstractTypePlaceholderItem && item.type) {
                if (map.has(item.type)) {
                    throw new Error(`Duplicate abstract item type ${item.type}`);
                } else {
                    map.set(item.type, item);
                }
            }
            return map;
        }, new Map<number, GameItemBase>());

        const gameFactoriesArray = gameItemsArray.filter((item) => item.recipeDictionary);
        const emptyRecipeDictionary = parsedGameData.emptyRecipeDictionary;

        this.gameItemsArray = gameItemsArray;
        this.gameAbstractItems = freezeMap(gameAbstractItems);
        this.gameItemsByType = gameItemsByType;
        this.#gameItemsMap = gameItemsMap;
        this.#gameItemsByNameMap = gameItemsByNameMap;
        this.gameFactoriesArray = Object.freeze(gameFactoriesArray);
        this.description = Object.freeze(gameData.description);
        Object.freeze(gameData.description.compatibleSaveVersions);
        this.#emptyRecipeDictionary = emptyRecipeDictionary;
        Object.freeze(this);
    }

    getGameItem(key: string) {
        return this.#gameItemsMap.get(key);
    }
    getGameItemByName(itemName: string) {
        return this.#gameItemsByNameMap.get(itemName);
    }
    getItemRecipeDictionary(item?: GameItemBase) {
        return item?.recipeDictionary ?? this.#emptyRecipeDictionary;
    }
}
export type GameDataBase<
    DESCJ extends GameDescriptionBaseJson = GameDescriptionBaseJson,
    RECJ extends GameRecipeDictionaryBaseJson = GameRecipeDictionaryBaseJson,
    REC extends GameRecipeDictionaryBase = GameRecipeDictionaryBase,
    ITMJ extends GameItemBaseJson = GameItemBaseJson,
    ITM extends GameItemBase = GameItemBase,
> = ReadonlyInterfaceOf<GameDataBaseImpl<DESCJ, RECJ, REC, ITMJ, ITM>>;
