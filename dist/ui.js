import { CATEGORIES } from "./types.js";
import { isValidImageUrl } from "./recipes.js";
function requireElement(selector) {
    const element = document.querySelector(selector);
    if (!element) {
        throw new Error(`Не найден элемент: ${selector}`);
    }
    return element;
}
export const searchInput = requireElement("#search");
export const categoryFilter = requireElement("#category-filter");
export const favoritesOnly = requireElement("#favorites-only");
export const underThirty = requireElement("#under-thirty");
export const sortByTime = requireElement("#sort-by-time");
export const sortKeySelect = requireElement("#sort-key");
export const sortDirectionSelect = requireElement("#sort-direction");
export const clearFiltersButton = requireElement("#clear-filters");
export const recipeForm = requireElement("#recipe-form");
export const recipeList = requireElement("#recipe-list");
export const formMessage = requireElement("#form-message");
export const resultsCount = requireElement("#results-count");
export const formTitle = requireElement("#add-title");
export const submitRecipeButton = requireElement("#submit-recipe");
export const cancelEditButton = requireElement("#cancel-edit");
export const editRecipeForm = requireElement("#edit-recipe-form");
export const editRecipeId = requireElement("#edit-recipe-id");
export const editRecipeTitle = requireElement("#edit-recipe-title");
export const editRecipeCategory = requireElement("#edit-recipe-category");
export const editRecipeServings = requireElement("#edit-recipe-servings");
export const editRecipeTime = requireElement("#edit-recipe-time");
export const editRecipeIngredients = requireElement("#edit-recipe-ingredients");
export const editRecipeInstructions = requireElement("#edit-recipe-instructions");
export const editMessage = requireElement("#edit-message");
export const recipeTitleInput = requireElement("#recipe-title");
export const recipeCategoryInput = requireElement("#recipe-category");
export const recipeServingsInput = requireElement("#recipe-servings");
export const recipeTimeInput = requireElement("#recipe-time");
export const recipeImageUrlInput = requireElement("#recipe-image-url");
export const recipeIngredientsInput = requireElement("#recipe-ingredients");
export const recipeInstructionsInput = requireElement("#recipe-instructions");
export const retryButton = requireElement("#retry-button");
export const pagination = requireElement("#pagination");
export const prevPageButton = requireElement("#prev-page");
export const nextPageButton = requireElement("#next-page");
export const pageInfo = requireElement("#page-info");
export const recentRecipesContainer = requireElement("#recent-recipes");
export function updateCategoryCounts(recipes) {
    const totalOption = categoryFilter.options[0];
    if (totalOption)
        totalOption.textContent = `Все категории (${recipes.length})`;
    CATEGORIES.forEach((category, index) => {
        const option = categoryFilter.options[index + 1];
        if (option) {
            const count = recipes.filter((recipe) => recipe.category === category).length;
            option.textContent = `${category} (${count})`;
        }
    });
}
export function renderRecipes(recipes) {
    const openReviewRecipeIds = new Set(Array.from(recipeList.querySelectorAll("details.reviews[open]"))
        .map((details) => details.dataset.recipeId)
        .filter((id) => id !== undefined));
    recipeList.replaceChildren();
    resultsCount.textContent = `Найдено рецептов: ${recipes.length}`;
    if (recipes.length === 0) {
        const empty = document.createElement("p");
        empty.textContent = "Ничего не найдено. Измените фильтр.";
        recipeList.append(empty);
        return;
    }
    for (const recipe of recipes) {
        const card = document.createElement("article");
        card.className = "recipe-card";
        const title = document.createElement("h3");
        title.textContent = recipe.title;
        if (recipe.imageUrl && isValidImageUrl(recipe.imageUrl)) {
            const image = document.createElement("img");
            image.className = "recipe-image";
            image.src = recipe.imageUrl;
            image.alt = recipe.title;
            image.loading = "lazy";
            card.append(image);
        }
        const content = document.createElement("div");
        content.className = "recipe-content";
        const meta = document.createElement("p");
        meta.className = "recipe-meta";
        meta.textContent =
            `${recipe.category} · ${recipe.cookingTime} мин. · ${recipe.servings} порция`;
        const ingredients = document.createElement("p");
        ingredients.textContent = `Ингредиенты: ${recipe.ingredients.join(", ")}`;
        const instructions = document.createElement("p");
        instructions.textContent = recipe.instructions;
        const recipeDetails = document.createElement("details");
        recipeDetails.className = "recipe-details";
        const recipeSummary = document.createElement("summary");
        recipeSummary.textContent = "Ингредиенты и приготовление";
        recipeDetails.append(recipeSummary, ingredients, instructions);
        const reviewsSection = document.createElement("details");
        reviewsSection.className = "reviews";
        reviewsSection.dataset.recipeId = recipe.id;
        reviewsSection.open = openReviewRecipeIds.has(recipe.id);
        const reviewsToggle = document.createElement("summary");
        reviewsToggle.textContent = `Отзывы (${recipe.reviews.length})`;
        reviewsSection.append(reviewsToggle);
        if (recipe.reviews.length === 0) {
            const emptyReviews = document.createElement("p");
            emptyReviews.textContent = "Пока нет отзывов.";
            reviewsSection.append(emptyReviews);
        }
        else {
            for (const review of recipe.reviews) {
                const reviewItem = document.createElement("article");
                reviewItem.className = "review";
                const author = document.createElement("strong");
                author.textContent = review.author;
                const reviewText = document.createElement("p");
                reviewText.textContent = review.text;
                const likeButton = document.createElement("button");
                likeButton.type = "button";
                likeButton.dataset.action = "review-like";
                likeButton.dataset.id = recipe.id;
                likeButton.dataset.reviewId = review.id;
                likeButton.setAttribute("aria-pressed", String(review.liked));
                likeButton.textContent = `${review.liked ? "♥" : "♡"} Нравится (${review.likes})`;
                reviewItem.append(author, reviewText, likeButton);
                reviewsSection.append(reviewItem);
            }
        }
        const reviewForm = document.createElement("form");
        reviewForm.className = "review-form";
        reviewForm.dataset.recipeId = recipe.id;
        const authorLabel = document.createElement("label");
        authorLabel.textContent = "Ваше имя";
        const authorInput = document.createElement("input");
        authorInput.name = "author";
        authorInput.required = true;
        authorInput.maxLength = 50;
        authorLabel.append(authorInput);
        const textLabel = document.createElement("label");
        textLabel.textContent = "Отзыв";
        const textInput = document.createElement("textarea");
        textInput.name = "text";
        textInput.required = true;
        textInput.maxLength = 500;
        textLabel.append(textInput);
        const submitReview = document.createElement("button");
        submitReview.type = "submit";
        submitReview.textContent = "Добавить отзыв";
        reviewForm.append(authorLabel, textLabel, submitReview);
        reviewsSection.append(reviewForm);
        const favoriteButton = document.createElement("button");
        favoriteButton.type = "button";
        favoriteButton.dataset.action = "favorite";
        favoriteButton.dataset.id = recipe.id;
        favoriteButton.textContent = recipe.favorite
            ? "★ Убрать из избранного"
            : "☆ В избранное";
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = recipe.id;
        deleteButton.textContent = "Удалить";
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.dataset.action = "edit";
        editButton.dataset.id = recipe.id;
        editButton.textContent = "Редактировать";
        const detailsButton = document.createElement("button");
        detailsButton.type = "button";
        detailsButton.dataset.action = "details";
        detailsButton.dataset.id = recipe.id;
        detailsButton.textContent = "Подробнее";
        const actions = document.createElement("div");
        actions.className = "recipe-actions";
        actions.append(favoriteButton, detailsButton, editButton, deleteButton);
        content.append(title, meta, recipeDetails, reviewsSection, actions);
        card.append(content);
        recipeList.append(card);
    }
}
export function renderMessage(text) {
    recipeList.innerHTML = "";
    const p = document.createElement("p");
    p.textContent = text;
    recipeList.append(p);
}
export function renderRecentRecipes(recipes) {
    recentRecipesContainer.replaceChildren();
    if (recipes.length === 0) {
        const message = document.createElement("p");
        message.textContent = "Вы пока не открывали рецепты.";
        recentRecipesContainer.append(message);
        return;
    }
    for (const recipe of recipes) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.action = "details";
        button.dataset.id = recipe.id;
        button.textContent = recipe.title;
        recentRecipesContainer.append(button);
    }
}
//# sourceMappingURL=ui.js.map