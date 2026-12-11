import type {
    CategoryLabels,
    Recipe,
    RecipeDraft,
    RecipeFilter,
    RecipeSortKey,
    RecipeUpdate,
    Review
} from "./types.js";

export const CATEGORY_LABELS = {
    "Завтрак": "Утренние блюда",
    "Обед": "Основные блюда",
    "Ужин": "Вечерние блюда",
    "Десерт": "Сладкие блюда"
} satisfies CategoryLabels;
export function filterRecipes(
    recipes: Recipe[],
    filter: RecipeFilter
): Recipe[] {
    const query = filter.query.trim().toLowerCase();
    const filtered = recipes.filter((recipe) => {
        const matchesQuery = recipe.title.toLowerCase().includes(query);
        const matchesCategory =
            filter.category === "Все" || recipe.category === filter.category;
        const matchesFavorite =
            !filter.favoritesOnly || recipe.favorite;
        const matchesTime =
            !filter.underThirtyMinutes || recipe.cookingTime <= 30;
        return matchesQuery && matchesCategory && matchesFavorite && matchesTime;
    });
    if (filter.sortByTime === "none") return filtered;
    const direction = filter.sortByTime === "asc" ? 1 : -1;
    return filtered.sort(
        (first, second) => direction * (first.cookingTime - second.cookingTime)
    );
}
export function createRecipe(draft: RecipeDraft): Recipe {
    return {
        ...draft,
        id: crypto.randomUUID(),
        favorite: false,
        reviews: []
    };
}
export function toggleFavorite(
    recipes: Recipe[],
    id: string
): Recipe[] {
    return recipes.map((recipe) =>
        recipe.id === id
            ? { ...recipe, favorite: !recipe.favorite }
            : recipe
    );
}
export function deleteRecipe(recipes: Recipe[], id: string): Recipe[] {
    return recipes.filter((recipe) => recipe.id !== id);
}

export function updateRecipe(
    recipes: Recipe[],
    id: string,
    updates: RecipeUpdate
): Recipe[] {
    return recipes.map((recipe) =>
        recipe.id === id ? { ...recipe, ...updates } : recipe
    );
}

export function isValidImageUrl(value: string): boolean {
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

export function addReview(
    recipes: Recipe[],
    recipeId: string,
    author: string,
    text: string
): Recipe[] {
    const review: Review = {
        id: crypto.randomUUID(),
        author,
        text,
        likes: 0,
        liked: false
    };
    return recipes.map((recipe) =>
        recipe.id === recipeId
            ? { ...recipe, reviews: [...recipe.reviews, review] }
            : recipe
    );
}

export function toggleReviewLike(
    recipes: Recipe[],
    recipeId: string,
    reviewId: string
): Recipe[] {
    return recipes.map((recipe) =>
        recipe.id !== recipeId
            ? recipe
            : {
                ...recipe,
                reviews: recipe.reviews.map((review) => {
                    if (review.id !== reviewId) return review;
                    const liked = !review.liked;
                    return {
                        ...review,
                        liked,
                        likes: review.likes + (liked ? 1 : -1)
                    };
                })
            }
    );
}

export function sortRecipes(
    recipes: Recipe[],
    key: RecipeSortKey,
    direction: "asc" | "desc"
): Recipe[] {
    const multiplier = direction === "asc" ? 1 : -1;

    return [...recipes].sort((a, b) => {
        const left = a[key];
        const right = b[key];

        if (typeof left === "number" && typeof right === "number") {
            return (left - right) * multiplier;
        }

        return String(left).localeCompare(String(right), "ru") * multiplier;
    });
}

export function paginate<T>(
    items: T[],
    page: number,
    pageSize: number
): T[] {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
}
