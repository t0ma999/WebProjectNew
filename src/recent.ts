import type { Recipe } from "./types.js";

const STORAGE_KEY = "culinary-book-recent";
const MAX_RECENT = 5;

export function readIds(): string[] {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [];

    try {
        const value: unknown = JSON.parse(raw);
        if (!Array.isArray(value)) return [];
        if (!value.every((item): item is string => typeof item === "string")) {
            return [];
        }
        return value.slice(0, MAX_RECENT);
    } catch {
        return [];
    }
}

export function addRecentRecipe(id: string): string[] {
    const ids = readIds().filter((savedId) => savedId !== id);
    const updated = [id, ...ids].slice(0, MAX_RECENT);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
}

export function getRecentRecipes(recipes: Recipe[]): Recipe[] {
    const ids = readIds();
    return ids
        .map((id) => recipes.find((recipe) => recipe.id === id))
        .filter((recipe): recipe is Recipe => recipe !== undefined);
}
