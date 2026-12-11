import type { Recipe, RecipeDraft, RecipeFilter, RecipeUpdate } from "./types.js";
import { isCategory } from "./parse.js";
import { debounce } from "./debounce.js";
import {
    addReview, deleteRecipe, filterRecipes, toggleFavorite,
    toggleReviewLike, updateRecipe, isValidImageUrl, sortRecipes,
    paginate
} from "./recipes.js";
import {
    searchInput, categoryFilter, favoritesOnly, underThirty, sortByTime,
    sortKeySelect, sortDirectionSelect,
    clearFiltersButton, recipeForm, recipeList, formMessage, formTitle,
    submitRecipeButton, cancelEditButton, recipeTitleInput, recipeCategoryInput,
    recipeServingsInput, recipeTimeInput, recipeImageUrlInput,
    recipeIngredientsInput, recipeInstructionsInput, updateCategoryCounts,
    renderRecipes, renderMessage, retryButton,
    editRecipeForm, editRecipeId, editRecipeTitle, editRecipeCategory,
    editRecipeServings, editRecipeTime, editRecipeIngredients,
    editRecipeInstructions, editMessage,
    pagination, prevPageButton, nextPageButton, pageInfo,
    recentRecipesContainer, renderRecentRecipes
} from "./ui.js";
import { assertNever, errorMessage, type LoadState } from "./state.js";
import {
    createRecipeOnServer, deleteRecipeFromServer, fetchRecipes,
    setFavorite, updateRecipeOnServer
} from "./api.js";
import { withRetry } from "./retry.js";
import { addRecentRecipe, getRecentRecipes } from "./recent.js";
import { initAuth } from "./auth.js";

let editingRecipeId: string | null = null;
let state: LoadState = { status: "loading" };
let editFormDirty = false;
let currentPage = 1;
const PAGE_SIZE = 6;

function getFilter(): RecipeFilter {
    return {
        query: searchInput.value,
        category: categoryFilter.value === "Все"
            ? "Все"
            : isCategory(categoryFilter.value)
                ? categoryFilter.value
                : "Все",
        favoritesOnly: favoritesOnly.checked,
        underThirtyMinutes: underThirty.checked,
        sortByTime: sortByTime.value as RecipeFilter["sortByTime"]
    };
}

function render(): void {
    retryButton.hidden = state.status !== "error";
    switch (state.status) {
        case "loading":
            renderMessage("Загружаем рецепты...");
            break;
        case "error":
            renderMessage(`Не удалось загрузить: ${state.message}`);
            break;
        case "success":
            updateCategoryCounts(state.recipes);
            renderRecentRecipes(getRecentRecipes(state.recipes));
            const filtered = filterRecipes(state.recipes, getFilter());
            const sortKey = sortKeySelect.value;
            let sorted: Recipe[];
            if (sortKey === "title" ||
                sortKey === "servings" ||
                sortKey === "cookingTime") {
                sorted = sortRecipes(
                    filtered,
                    sortKey,
                    sortDirectionSelect.value === "desc" ? "desc" : "asc"
                );
            } else {
                sorted = filtered;
            }
            const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
            currentPage = Math.min(currentPage, totalPages);
            const visibleRecipes = paginate(sorted, currentPage, PAGE_SIZE);
            renderRecipes(visibleRecipes);
            pagination.hidden = sorted.length <= PAGE_SIZE;
            pageInfo.textContent = `Страница ${currentPage} из ${totalPages}`;
            prevPageButton.disabled = currentPage <= 1;
            nextPageButton.disabled = currentPage >= totalPages;
            break;
        default:
            assertNever(state);
    }
}

function setState(next: LoadState): void {
    state = next;
    render();
}

function updateRecipes(update: (recipes: Recipe[]) => Recipe[]): void {
    if (state.status !== "success") return;
    setState({ status: "success", recipes: update(state.recipes) });
}

let searchController: AbortController | undefined;
async function search(): Promise<void> {
    currentPage = 1;
    searchController?.abort();
    searchController = new AbortController();
    try {
        const recipes = await fetchRecipes(searchInput.value, searchController.signal);
        setState({ status: "success", recipes });
    } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setState({ status: "error", message: errorMessage(error) });
    }
}

searchInput.addEventListener("input", debounce(() => void search(), 300));
categoryFilter.addEventListener("change", () => {
    currentPage = 1;
    render();
});
favoritesOnly.addEventListener("change", () => {
    currentPage = 1;
    render();
});
underThirty.addEventListener("change", () => {
    currentPage = 1;
    render();
});
sortByTime.addEventListener("change", () => {
    currentPage = 1;
    render();
});
sortKeySelect.addEventListener("change", () => {
    currentPage = 1;
    render();
});
sortDirectionSelect.addEventListener("change", () => {
    currentPage = 1;
    render();
});
clearFiltersButton.addEventListener("click", () => {
    currentPage = 1;
    searchInput.value = "";
    categoryFilter.value = "Все";
    favoritesOnly.checked = false;
    underThirty.checked = false;
    sortByTime.value = "none";
    sortKeySelect.value = "title";
    sortDirectionSelect.value = "asc";
    void search();
});

prevPageButton.addEventListener("click", () => {
    if (currentPage <= 1) return;
    currentPage -= 1;
    render();
});

nextPageButton.addEventListener("click", () => {
    if (state.status !== "success") return;
    currentPage += 1;
    render();
});

function showRecipeDetails(id: string): void {
    if (state.status !== "success") return;
    const recipe = state.recipes.find((item) => item.id === id);
    if (!recipe) return;
    addRecentRecipe(recipe.id);
    renderRecentRecipes(getRecentRecipes(state.recipes));
    window.alert(
        `Название: ${recipe.title}\n` +
        `Категория: ${recipe.category}\n` +
        `Время: ${recipe.cookingTime} мин.\n` +
        `Порций: ${recipe.servings}\n` +
        `Ингредиенты:\n${recipe.ingredients.join(", ")}\n` +
        `Приготовление:\n${recipe.instructions}`
    );
}

retryButton.addEventListener("click", () => void init());

function stopEditing(): void {
    editingRecipeId = null;
    editFormDirty = false;
    editRecipeForm.reset();
    editRecipeForm.hidden = true;
    editMessage.textContent = "";
}

function startEditing(recipe: Recipe): void {
    editFormDirty = false;
    editingRecipeId = recipe.id;
    editRecipeId.value = recipe.id;
    editRecipeTitle.value = recipe.title;
    editRecipeCategory.value = recipe.category;
    editRecipeServings.value = String(recipe.servings);
    editRecipeTime.value = String(recipe.cookingTime);
    editRecipeIngredients.value = recipe.ingredients.join(", ");
    editRecipeInstructions.value = recipe.instructions;
    editMessage.textContent = "";
    editRecipeForm.hidden = false;
    editRecipeForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

editRecipeForm.addEventListener("input", () => {
    editFormDirty = true;
});

cancelEditButton.addEventListener("click", () => {
    if (editFormDirty &&
        !window.confirm("Отменить редактирование? Несохранённые изменения пропадут.")) {
        return;
    }
    stopEditing();
});

window.addEventListener("beforeunload", (event: BeforeUnloadEvent) => {
    if (!editFormDirty) return;
    event.preventDefault();
    event.returnValue = "";
});

recipeList.addEventListener("click", (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const button = target.closest<HTMLButtonElement>("button[data-action]");
    if (!button) return;
    const id = button.dataset.id;
    const action = button.dataset.action;
    if (!id) return;
    if (action === "details") {
        showRecipeDetails(id);
    } else if (action === "review-like") {
        const reviewId = button.dataset.reviewId;
        if (!reviewId) return;
        void (async () => {
            if (state.status !== "success") return;
            const recipes = toggleReviewLike(state.recipes, id, reviewId);
            const recipe = recipes.find((item) => item.id === id);
            if (!recipe) return;
            try {
                await updateRecipeOnServer(id, { reviews: recipe.reviews });
                updateRecipes(() => recipes);
            } catch (error: unknown) {
                formMessage.textContent = errorMessage(error);
            }
        })();
    } else if (action === "favorite") {
        void (async () => {
            if (state.status !== "success") return;
            const recipe = state.recipes.find((item) => item.id === id);
            if (!recipe) return;
            try {
                await setFavorite(id, !recipe.favorite);
                updateRecipes((recipes) => toggleFavorite(recipes, id));
            } catch (error: unknown) {
                formMessage.textContent = errorMessage(error);
            }
        })();
    } else if (action === "delete") {
        if (!window.confirm("Удалить этот рецепт?")) return;
        void (async () => {
            try {
                await deleteRecipeFromServer(id);
                updateRecipes((recipes) => deleteRecipe(recipes, id));
                if (editingRecipeId === id) stopEditing();
            } catch (error: unknown) {
                formMessage.textContent = errorMessage(error);
            }
        })();
    } else if (action === "edit") {
        if (state.status !== "success") return;
        const recipe = state.recipes.find((item) => item.id === id);
        if (!recipe) return;
        startEditing(recipe);
    }
});

recentRecipesContainer.addEventListener("click", (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const button = target.closest<HTMLButtonElement>("button[data-action='details']");
    if (!button) return;
    const id = button.dataset.id;
    if (id) showRecipeDetails(id);
});

recipeList.addEventListener("submit", (event: SubmitEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLFormElement) ||
        !target.matches("form.review-form")) return;
    event.preventDefault();
    const recipeId = target.dataset.recipeId;
    const formData = new FormData(target);
    const authorValue = formData.get("author");
    const textValue = formData.get("text");
    if (!recipeId || typeof authorValue !== "string" ||
        typeof textValue !== "string") return;
    const author = authorValue.trim();
    const text = textValue.trim();
    if (!author || !text) return;
    void (async () => {
        if (state.status !== "success") return;
        const recipes = addReview(state.recipes, recipeId, author, text);
        const recipe = recipes.find((item) => item.id === recipeId);
        if (!recipe) return;
        try {
            await updateRecipeOnServer(recipeId, { reviews: recipe.reviews });
            updateRecipes(() => recipes);
        } catch (error: unknown) {
            formMessage.textContent = errorMessage(error);
        }
    })();
});

editRecipeForm.addEventListener("submit", (event: SubmitEvent) => {
    event.preventDefault();
    const id = editRecipeId.value;
    const title = editRecipeTitle.value.trim();
    const category = editRecipeCategory.value;
    const servings = Number(editRecipeServings.value);
    const cookingTime = Number(editRecipeTime.value);
    const ingredients = editRecipeIngredients.value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    const instructions = editRecipeInstructions.value.trim();

    if (!id) return;
    if (!title || !instructions || ingredients.length === 0) {
        editMessage.textContent = "Заполните все поля формы.";
        return;
    }
    if (!Number.isFinite(servings) || servings < 1 || servings > 30) {
        editMessage.textContent = "Количество порций должно быть от 1 до 30.";
        return;
    }
    if (!Number.isFinite(cookingTime) || cookingTime < 1 || cookingTime > 600) {
        editMessage.textContent = "Время должно быть от 1 до 600 минут.";
        return;
    }
    if (!isCategory(category)) {
        editMessage.textContent = "Выберите категорию из списка.";
        return;
    }

    const changes: RecipeUpdate = {
        title,
        category,
        servings,
        cookingTime,
        ingredients,
        instructions
    };

    void (async () => {
        try {
            const updated = await updateRecipeOnServer(id, changes);
            updateRecipes((recipes) => updateRecipe(recipes, id, updated));
            stopEditing();
            formMessage.textContent = "Изменения сохранены.";
        } catch (error: unknown) {
            editMessage.textContent = errorMessage(error);
        }
    })();
});

recipeForm.addEventListener("submit", (event: SubmitEvent) => {
    event.preventDefault();
    const title = recipeTitleInput.value.trim();
    const servings = Number(recipeServingsInput.value);
    const cookingTime = Number(recipeTimeInput.value);
    const ingredients = recipeIngredientsInput.value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    const instructions = recipeInstructionsInput.value.trim();
    const imageUrl = recipeImageUrlInput.value.trim();
    if (!title || !instructions || ingredients.length === 0) {
        formMessage.textContent = "Заполните все поля формы.";
        return;
    }
    if (!Number.isFinite(servings) || servings < 1 || servings > 30) {
        formMessage.textContent = "Количество порций должно быть от 1 до 30.";
        return;
    }
    if (!Number.isFinite(cookingTime) || cookingTime < 1 || cookingTime > 600) {
        formMessage.textContent = "Время должно быть от 1 до 600 минут.";
        return;
    }
    if (imageUrl && !isValidImageUrl(imageUrl)) {
        formMessage.textContent = "Укажите корректную ссылку на изображение (http или https).";
        return;
    }
    if (!isCategory(recipeCategoryInput.value)) {
        formMessage.textContent = "Выберите категорию из списка.";
        return;
    }
    const draft: RecipeDraft = {
        title,
        category: recipeCategoryInput.value,
        servings,
        cookingTime,
        imageUrl,
        ingredients,
        instructions
    };
    void (async () => {
        try {
            const recipe = await createRecipeOnServer({
                ...draft,
                favorite: false,
                reviews: []
            });
            updateRecipes((recipes) => [recipe, ...recipes]);
            recipeForm.reset();
            formMessage.textContent = "Рецепт добавлен.";
        } catch (error: unknown) {
            formMessage.textContent = errorMessage(error);
        }
    })();
});

async function init(): Promise<void> {
    setState({ status: "loading" });
    try {
        const recipes = await withRetry(() => fetchRecipes(), 3, 1000);
        setState({ status: "success", recipes });
    } catch (error: unknown) {
        setState({ status: "error", message: errorMessage(error) });
    }
}

initAuth(() => {
    void init();
});
