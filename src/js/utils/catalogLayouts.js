/** Default POS menu-card and category layouts (no manual CSS needed). */
export const CATALOG_LAYOUTS = [
    {
        id: 'classic',
        name: 'Classic Grid',
        subtitle: 'Big photo cards + photo category pills',
    },
    {
        id: 'compact',
        name: 'Compact Grid',
        subtitle: 'Small square cards, more items on screen',
    },
    {
        id: 'list',
        name: 'List Rows',
        subtitle: 'One row per item, text category pills',
    },
];
export const DEFAULT_CATALOG_LAYOUT = 'classic';
export function resolveCatalogLayout(id) {
    return CATALOG_LAYOUTS.some((l) => l.id === id) ? id : DEFAULT_CATALOG_LAYOUT;
}
