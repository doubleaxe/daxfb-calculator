import { token } from '@daxfb/styles/tokens';

const colorScale = (color: string) => ({
    50: token.var(`colors.${color}.50`),
    100: token.var(`colors.${color}.100`),
    200: token.var(`colors.${color}.200`),
    300: token.var(`colors.${color}.300`),
    400: token.var(`colors.${color}.400`),
    500: token.var(`colors.${color}.500`),
    600: token.var(`colors.${color}.600`),
    700: token.var(`colors.${color}.700`),
    800: token.var(`colors.${color}.800`),
    900: token.var(`colors.${color}.900`),
    950: token.var(`colors.${color}.950`),
});

const primevuePrimitiveColorKeys = [
    'emerald',
    'green',
    'lime',
    'red',
    'orange',
    'amber',
    'yellow',
    'teal',
    'cyan',
    'sky',
    'blue',
    'indigo',
    'violet',
    'purple',
    'fuchsia',
    'pink',
    'rose',
    'slate',
    'gray',
    'zinc',
    'neutral',
    'stone',
];

const primitiveColors = Object.fromEntries(primevuePrimitiveColorKeys.map((key) => [key, colorScale(key)]));

const primitive = {
    borderRadius: {
        none: '0',
        xs: token.var('radii.xs'),
        sm: token.var('radii.sm'),
        md: token.var('radii.md'),
        lg: token.var('radii.lg'),
        xl: token.var('radii.xl'),
    },
    ...primitiveColors,
};

export default primitive;
