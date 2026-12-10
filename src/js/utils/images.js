import { DEFAULT_CATEGORIES } from '../data/seedData.js';
export const PRESET_CATEGORY_IMAGES = [
    { label: 'All / Platter', value: './images/categories/all.png' },
    { label: 'Hot Drinks', value: './images/categories/hot-drinks.png' },
    { label: 'Cold Drinks', value: './images/categories/cold-drinks.png' },
    { label: 'Snacks', value: './images/categories/snacks.png' },
    { label: 'Sandwiches', value: './images/categories/sandwiches.png' },
    { label: 'Burgers', value: './images/categories/burgers.png' },
    { label: 'Chicken & Grill', value: './images/categories/grill-chicken.png' },
    { label: 'Desserts', value: './images/categories/desserts.png' },
];
export const PRESET_ITEM_IMAGES = [
    { label: 'Rice Bowl / Special', value: './images/items/rice-bowl.png' },
    { label: 'Noodles', value: './images/items/noodles.png' },
    { label: 'Gravy / Masala', value: './images/items/gravy.png' },
    { label: 'Parrota / Chapathi', value: './images/items/parrota.png' },
    { label: 'Chicken Starter / 65', value: './images/items/chicken-starter.png' },
    { label: 'Shawarma / Wrap', value: './images/items/shawarma.png' },
    { label: 'Grill Chicken', value: './images/items/grill-chicken.png' },
    { label: 'Momos', value: './images/items/momos.png' },
    { label: 'Bread Omblette', value: './images/items/bread-omblette.png' },
    { label: 'French Fries', value: './images/items/fries.png' },
    { label: 'Grilled Sandwich', value: './images/items/sandwich.png' },
    { label: 'Crispy Burger', value: './images/items/burger.png' },
    { label: 'Waffle', value: './images/items/waffle.png' },
    { label: 'Fudge Brownie', value: './images/items/brownie.png' },
    { label: 'Brownie Ice Cream', value: './images/items/brownie-icecream.png' },
    { label: 'Ice Cream Scoop', value: './images/items/ice-cream.png' },
    { label: 'Oreo Shake', value: './images/items/oreo-shake.png' },
    { label: 'Mango / Fruit Shake', value: './images/items/mango-shake.png' },
    { label: 'Cold Coffee', value: './images/items/cold-coffee.png' },
    { label: 'Iced Tea / Mojito', value: './images/items/iced-tea.png' },
    { label: 'Filter Coffee', value: './images/items/filter-coffee.png' },
    { label: 'Cappuccino / Chai', value: './images/items/cappuccino.png' },
];
const DEFAULT_CAT_MAP = new Map(DEFAULT_CATEGORIES.map((c) => [c.name, c.image]));
export function getCategoryImage(categoryName, categories) {
    if (categoryName === 'All')
        return './images/categories/all.png';
    const match = categories?.find((c) => c.name === categoryName);
    if (match?.image)
        return match.image;
    return DEFAULT_CAT_MAP.get(categoryName) ?? './images/categories/all.png';
}
/** Neutral picture for a product that has no image of its own. */
export const PLACEHOLDER_ITEM_IMAGE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">' +
    '<rect width="200" height="200" fill="#f1f2f4"/>' +
    '<circle cx="100" cy="100" r="46" fill="none" stroke="#c3c7cd" stroke-width="8"/>' +
    '<circle cx="100" cy="100" r="24" fill="none" stroke="#c3c7cd" stroke-width="8"/>' +
    '</svg>'
)}`;
/** Product image only. A product never borrows the image of its category. */
export function getItemImage(item) {
    if (item?.image && item.image.trim())
        return item.image;
    return PLACEHOLDER_ITEM_IMAGE;
}
/** Compress an uploaded image file cleanly to a small square JPEG/PNG data URL for localStorage safety. */
export function compressImageFile(file, maxSize = 360) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Invalid image file'));
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('Canvas unavailable'));
                    return;
                }
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/webp', 0.85));
            };
            img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
    });
}
