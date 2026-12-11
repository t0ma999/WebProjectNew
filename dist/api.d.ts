import type { NewRecipe, Recipe, RecipeUpdate } from "./types.js";
export declare function fetchRecipes(query?: string, signal?: AbortSignal): Promise<Recipe[]>;
export type FetchRecipesResult = Awaited<ReturnType<typeof fetchRecipes>>;
export type FetchRecipesArguments = Parameters<typeof fetchRecipes>;
export declare function createRecipeOnServer(recipe: NewRecipe): Promise<Recipe>;
export declare function setFavorite(id: string, favorite: boolean): Promise<Recipe>;
export declare function updateRecipeOnServer(id: Recipe["id"], changes: RecipeUpdate): Promise<Recipe>;
export declare function deleteRecipeFromServer(id: string): Promise<void>;
//# sourceMappingURL=api.d.ts.map