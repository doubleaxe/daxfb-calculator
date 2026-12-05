export const ExportTarget = {
    DEFAULT: 'Default',
    STEAM: 'Steam',
    REDDIT: 'Reddit',
    DISCORD: 'Discord',
} as const;

export type FileNameHandlerOptions = {
    compress?: boolean;
    encode?: boolean;
    split?: number;
};

export function encodeFlowChartNameHeader(
    encodedFlowChart: string,
    flowChartName: string,
    options: FileNameHandlerOptions
) {
    if (!flowChartName) return encodedFlowChart;
    const shouldEncode = options.compress === true || options.encode === true;
    const size = shouldEncode ? (options.split ?? 0) : 0;
    let flowChartHeader = '';
    if (size <= 0 || flowChartName.length + 8 > size) {
        flowChartHeader = `====${flowChartName}====\n`;
    } else {
        const charsCount = (size - flowChartName.length) >> 1;
        flowChartHeader = `${'='.repeat(charsCount)}${flowChartName}${'='.repeat(size - flowChartName.length - charsCount)}\n`;
    }
    return flowChartHeader + encodedFlowChart;
}

export function decodeFlowChartNameHeader(encodedFlowChart: string) {
    let noiseMatch = /^(?:\[code\]|```|[\r\n\s]+)[\r\n\s]*/.exec(encodedFlowChart);
    if (noiseMatch) {
        encodedFlowChart = encodedFlowChart.substring(noiseMatch[0].length);
    }
    noiseMatch = /(?:\[\/code\]|```)[\r\n\s]*$/.exec(encodedFlowChart);
    if (noiseMatch) {
        encodedFlowChart = encodedFlowChart.substring(0, encodedFlowChart.length - noiseMatch[0].length);
    }
    const headerMatch = /^=+((?:[^=]+=+)*[^=]+)=+\r?\n?/.exec(encodedFlowChart);
    if (!headerMatch) {
        return {
            flowChartName: undefined,
            encodedFlowChart,
        };
    }
    const flowChartName = headerMatch[1];
    return {
        flowChartName,
        encodedFlowChart: encodedFlowChart.substring(headerMatch[0].length),
    };
}

export function fileNameToFlowChartName(fileName: string) {
    const match = /^(.+?)(?:\(\s*\d+\s*\)\s*)?\.([^.]+)$/.exec(fileName);
    if (!match) return fileName;
    const flowChartName0 = (match[1] ?? '').trim().split(/[\s_-]+/);
    const flowChartName = flowChartName0.map((s) => s.charAt(0).toUpperCase() + s.substring(1)).join(' ');
    return flowChartName || fileName;
}

export function flowChartNameToFileName(flowChartName: string) {
    const fileName0 = flowChartName.split(/[\s_-]+/);
    const fileName = `${fileName0.map((s) => s.toLowerCase()).join('-')}.txt`;
    return fileName || flowChartName;
}

export function encodeToTarget(encodedFlowChart: string, exportTarget: string) {
    switch (exportTarget) {
        case ExportTarget.DISCORD:
            return `\`\`\`${encodedFlowChart}\`\`\``;
        case ExportTarget.REDDIT:
            return encodedFlowChart
                .split('\n')
                .map((s) => `    ${s}`)
                .join('\n');
        case ExportTarget.STEAM:
            return `[code]${encodedFlowChart}[/code]`;
    }
    return encodedFlowChart;
}
