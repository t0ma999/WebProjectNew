import "dotenv/config";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { ensureDatabase, pool } from "./db.js";

async function seed() {
  await ensureDatabase();

  const fileUrl = new URL("../db.json", import.meta.url);
  const sourceText = await readFile(fileUrl, "utf8");
  const source = JSON.parse(sourceText);
  const recipes = Array.isArray(source.recipes) ? source.recipes : [];

  let imported = 0;
  for (const recipe of recipes) {
    if (!recipe || typeof recipe !== "object") continue;
    const id = typeof recipe.id === "string" && recipe.id
      ? recipe.id
      : randomUUID();

    await pool.execute(
      `INSERT INTO recipes
       (id, title, category, servings, cookingTime, ingredients, instructions, favorite, imageUrl, reviews)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
       title = VALUES(title),
       category = VALUES(category),
       servings = VALUES(servings),
       cookingTime = VALUES(cookingTime),
       ingredients = VALUES(ingredients),
       instructions = VALUES(instructions),
       favorite = VALUES(favorite),
       imageUrl = VALUES(imageUrl),
       reviews = VALUES(reviews)`,
      [
        id,
        String(recipe.title ?? "").trim(),
        String(recipe.category ?? "").trim(),
        Number(recipe.servings),
        Number(recipe.cookingTime),
        JSON.stringify(Array.isArray(recipe.ingredients) ? recipe.ingredients : []),
        String(recipe.instructions ?? "").trim(),
        Boolean(recipe.favorite),
        typeof recipe.imageUrl === "string" ? recipe.imageUrl : null,
        JSON.stringify(Array.isArray(recipe.reviews) ? recipe.reviews : [])
      ]
    );
    imported += 1;
  }

  console.log(`Импортировано рецептов: ${imported}`);
  await pool.end();
}

seed().catch((error) => {
  console.error("Ошибка импорта рецептов:", error.message);
  process.exitCode = 1;
});