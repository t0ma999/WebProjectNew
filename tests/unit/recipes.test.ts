import { describe, expect, it } from "vitest";
import { filterRecipes, paginate } from "../../src/recipes";
import type { Recipe } from "../../src/types";

describe("paginate", () => {
    it("возвращает элементы второй страницы", () => {
        const items = ["A", "B", "C", "D", "E"];
        const result = paginate(items, 2, 2);
        expect(result).toEqual(["C", "D"]);
    });

    it("возвращает пустой массив за пределами списка", () => {
        expect(paginate(["A"], 3, 2)).toEqual([]);
    });

    it("возвращает пустой массив за пределами списка", () => {
        expect(paginate(["A"], 3, 2)).toEqual([]);
    });

    it("возвращает первую страницу", () => {
        expect(paginate([1, 2, 3], 1, 2)).toEqual([1, 2]);
    });

    it("возвращает последнюю неполную страницу", () => {
        expect(paginate([1, 2, 3], 2, 2)).toEqual([3]);
    });

    it("работает с пустым массивом", () => {
        expect(paginate([], 1, 2)).toEqual([]);
    });
});

describe("filterRecipes", () => {
  it("ищет без учёта регистра", () => {
    const recipes: Recipe[] = [
      {
        id: "1",
        title: "Сырники",
        category: "Десерт",
        servings: 2,
        cookingTime: 20,
        ingredients: [],
        instructions: "",
        favorite: false,
        reviews: []
      },
      {
        id: "2",
        title: "Борщ",
        category: "Обед",
        servings: 4,
        cookingTime: 60,
        ingredients: [],
        instructions: "",
        favorite: false,
        reviews: []
      },
      {
        id: "3",
        title: "Печенье с шоколадом",
        category: "Десерт",
        servings: 4,
        cookingTime: 35,
        ingredients: [],
        instructions: "",
        favorite: false,
        reviews: []
      }
    ];

    const result = filterRecipes(recipes, {
      query: "СЫРНИКИ",
      category: "Все",
      favoritesOnly: false,
      underThirtyMinutes: false,
      sortByTime: "none"
    });

    expect(result).toHaveLength(1);
    expect(result[0]?.title).toBe("Сырники");

  });
});


