import type { Values } from '@daxfb/shared/types/UtilityTypes.js';
import { decode, encode, fromUint8Array, toUint8Array } from 'js-base64';
import { deflate, inflate } from 'pako';

import type { GameDataBase } from '#core/game/parser/index.js';
import type { ErrorCollector } from '#core/utils/ErrorCollector.js';

import type { SerializedFlowChart } from '../internal/ModelSerialized.js';

const HEADER_HEADER = 'DAXFB';

const GAME_SAVED_PARAM = 'gameSaved';

const HEADER_FOOTER = {
    COMPRESSED: 'C',
    ENCODED: 'B',
    JSON: 'J',
} as const;
const FOOTERS = new Set<string>(Object.values(HEADER_FOOTER));
const HEADER_SEPARATOR = '$';

function buildHeader(shortName: string, footer: Values<typeof HEADER_FOOTER>) {
    return HEADER_HEADER + shortName + footer + HEADER_SEPARATOR;
}

//we build dummy header, because header length is always the same
const HEADER_LENGTH = buildHeader('AA', HEADER_FOOTER.JSON).length;

export type FlowChartEncoderOptions = {
    compress?: boolean;
    encode?: boolean;
    split?: number;
    url?: boolean;
};

export function createFlowChartEncoder(gameData: GameDataBase, options: FlowChartEncoderOptions) {
    const gameHeader = gameData.description.shortName;

    function getCurrentUrl() {
        return new URL(globalThis.location?.href ?? 'http://localhost/');
    }

    function encodeFlowChart(savedFlowChart: SerializedFlowChart) {
        if (options.url) {
            const data = JSON.stringify(savedFlowChart) ?? '';
            const compressed = deflate(data, { level: 9 });
            const gameSaved = fromUint8Array(compressed, true);
            const url = getCurrentUrl();
            url.search = '';
            url.hash = '';
            url.searchParams.set('gameId', gameData.description.name);
            url.searchParams.set(GAME_SAVED_PARAM, gameSaved);
            return url.toString();
        }
        const shouldEncode = options.compress === true || options.encode === true;
        const data = JSON.stringify(savedFlowChart, undefined, shouldEncode ? undefined : '  ') ?? '';
        let encoded = data;
        if (options.compress) {
            const compressed = deflate(data, { level: 9 });
            encoded = buildHeader(gameHeader, HEADER_FOOTER.COMPRESSED) + fromUint8Array(compressed, true);
        } else if (options.encode) {
            encoded = buildHeader(gameHeader, HEADER_FOOTER.ENCODED) + encode(data, true);
        }
        //no need for header, it will be decoded automatically
        return split(encoded);
    }

    function split(encoded: string) {
        const shouldEncode = options.compress === true || options.encode === true;
        if (!shouldEncode) return encoded;
        const size = options.split ?? 0;
        if (size <= 0) return encoded;
        const numChunks = Math.ceil(encoded.length / size);
        const chunks = new Array<string>(numChunks);
        for (let i = 0, o = 0; i < numChunks; ++i, o += size) {
            chunks[i] = encoded.substring(o, size + o);
        }
        return chunks.join('\n');
    }

    return Object.freeze({
        encode: encodeFlowChart,
    });
}

export type FlowChartEncoderBase = ReturnType<typeof createFlowChartEncoder>;

export function createFlowChartDecoder(shortName: string, errorCollector: ErrorCollector) {
    const gameHeader = shortName;

    function parseJson(value: string): unknown {
        return JSON.parse(value) as unknown;
    }

    function logError(err: unknown) {
        errorCollector.collectError(err);
    }

    function getGameSavedFromUrl(url: string | undefined) {
        if (!url || !/^https?:\/\//i.test(url)) return undefined;
        let gameSaved: null | string = null;
        try {
            gameSaved = new URL(url).searchParams.get(GAME_SAVED_PARAM);
        } catch {
            gameSaved = null;
        }
        if (gameSaved) return gameSaved;
        const match = /[?&]gameSaved=([^&#]+)/.exec(url);
        return match?.[1] ? decodeURIComponent(match[1]) : undefined;
    }

    function getGameSavedFromCurrentUrl() {
        return new URLSearchParams(globalThis.location?.search ?? '').get(GAME_SAVED_PARAM) ?? undefined;
    }

    function loadCompressed(encoded: string) {
        try {
            const compressed = toUint8Array(encoded);
            return inflate(compressed, { toText: true });
        } catch (err) {
            logError(['Decompression error', err]);
        }
        return '';
    }

    function loadEncoded(encoded: string) {
        return decode(encoded);
    }

    function parseHeader(encoded: string) {
        const fullHeader = encoded.substring(0, HEADER_LENGTH);
        if (fullHeader.charAt(HEADER_LENGTH - 1) !== HEADER_SEPARATOR) {
            return undefined;
        }
        const header = fullHeader.substring(0, HEADER_HEADER.length);
        if (header !== HEADER_HEADER) {
            throw new Error(`Invalid header, expecting "${HEADER_HEADER}", got "${header}" for "${fullHeader}"`);
        }
        const game = fullHeader.substring(HEADER_HEADER.length, HEADER_HEADER.length + gameHeader.length);
        if (game !== gameHeader) {
            throw new Error(`Invalid game, expecting "${gameHeader}", got "${game}" for "${fullHeader}"`);
        }
        const type = fullHeader.substring(HEADER_LENGTH - 2, HEADER_LENGTH - 1);
        if (!FOOTERS.has(type)) {
            throw new Error(
                `Invalid type, expecting one of "${[...FOOTERS].join(',')}", got "${type}" for "${fullHeader}"`
            );
        }
        return {
            type,
            rawEncoded: encoded.substring(HEADER_LENGTH),
        };
    }

    function fallbackDecode(encoded: string, rawEncoded: string): unknown {
        try {
            if (encoded.startsWith('{')) return parseJson(encoded);
            if (rawEncoded.startsWith('{')) return parseJson(rawEncoded);

            if (encoded.startsWith('e')) return parseJson(loadEncoded(encoded));
            if (rawEncoded.startsWith('e')) return parseJson(loadEncoded(rawEncoded));
        } catch (err) {
            logError(err);
        }
        let decompressed = loadCompressed(encoded);
        if (!decompressed) {
            decompressed = loadCompressed(rawEncoded);
        }
        if (decompressed) {
            try {
                return parseJson(decompressed);
            } catch (err) {
                logError(err);
            }
        }
        return undefined;
    }

    function decodeInternal(encoded: string): unknown {
        encoded = encoded.replace(/\s|\n/g, '');
        const urlGameSaved = getGameSavedFromUrl(encoded);
        if (urlGameSaved) {
            const decompressed = loadCompressed(urlGameSaved);
            if (decompressed) {
                return parseJson(decompressed);
            }
        }
        let rawEncoded = '';
        try {
            const header = parseHeader(encoded);
            if (header) {
                rawEncoded = header.rawEncoded;
                switch (header.type) {
                    case HEADER_FOOTER.COMPRESSED:
                        {
                            const decompressed = loadCompressed(rawEncoded);
                            if (decompressed) {
                                return parseJson(decompressed);
                            }
                        }
                        break;
                    case HEADER_FOOTER.ENCODED:
                        return parseJson(loadEncoded(rawEncoded));
                    case HEADER_FOOTER.JSON:
                        return parseJson(rawEncoded);
                    default:
                        throw new Error(
                            `Invalid type, expecting one of "${[...FOOTERS].join(',')}", got "${header.type}"`
                        );
                }
            }
        } catch (err) {
            logError(err);
            return fallbackDecode(encoded, rawEncoded);
        }
        return fallbackDecode(encoded, rawEncoded);
    }

    function loadParsedData(savedFlowChart: unknown): SerializedFlowChart | undefined {
        if (typeof savedFlowChart === 'object') {
            const _savedFlowChart = savedFlowChart as SerializedFlowChart;
            const game = _savedFlowChart.h?.g;
            if (game && game !== gameHeader) {
                logError(new Error(`Invalid game, expecting "${gameHeader}", got "${game}"`));
            } else {
                return _savedFlowChart;
            }
        } else {
            logError(new Error(`Invalid saved JSON type, expected "object", got "${typeof savedFlowChart}"`));
        }
        return undefined;
    }

    function decodeFlowChart(encoded: string) {
        const savedFlowChart = decodeInternal(encoded);
        if (savedFlowChart) {
            return loadParsedData(savedFlowChart);
        }
        return undefined;
    }

    function decodeFromUrlParam(gameSaved?: string) {
        const gameSavedParam = gameSaved ?? getGameSavedFromCurrentUrl();
        if (!gameSavedParam) return undefined;
        const decompressed = loadCompressed(gameSavedParam);
        if (!decompressed) return undefined;
        const savedFlowChart = parseJson(decompressed);
        if (!savedFlowChart) return undefined;
        return loadParsedData(savedFlowChart);
    }

    return Object.freeze({
        decode: decodeFlowChart,
        decodeFromUrlParam,
        logError,
    });
}

export type FlowChartDecoderBase = ReturnType<typeof createFlowChartDecoder>;
