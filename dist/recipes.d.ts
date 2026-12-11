import type { Recipe, RecipeDraft, RecipeFilter, RecipeSortKey, RecipeUpdate } from "./types.js";
export declare const CATEGORY_LABELS: {
    Завтрак: string;
    Обед: string;
    Ужин: string;
    Десерт: string;
};
export declare function filterRecipes(recipes: Recipe[], filter: RecipeFilter): Recipe[];
export declare function createRecipe(draft: RecipeDraft): Recipe;
export declare function toggleFavorite(recipes: Recipe[], id: string): Recipe[];
export declare function deleteRecipe(recipes: Recipe[], id: string): Recipe[];
export declare function updateRecipe(recipes: Recipe[], id: string, updates: RecipeUpdate): Recipe[];
export declare function isValidImageUrl(value: string): boolean;
export declare function addReview(recipes: Recipe[], recipeId: string, author: string, text: string): Recipe[];
export declare function toggleReviewLike(recipes: Recipe[], recipeId: string, reviewId: string): Recipe[];
export declare function sortRecipes(recipes: Recipe[], key: RecipeSortKey, direction: "asc" | "desc"): Recipe[];
export declare function paginate<T>(items: T[], page: number, pageSize: number): T[];
//# sourceMappingURL=recipes.d.ts.map