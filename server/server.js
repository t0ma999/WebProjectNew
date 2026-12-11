import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { ensureDatabase, pool } from "./db.js";

const app = express();
const PORT = Number(process.env.PORT || 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:3000";
const CATEGORIES = ["Завтрак", "Обед", "Ужин", "Десерт"];

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json({ limit: "1mb" }));

function parseJsonArray(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return fallback;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function normalizeRecipe(row) {
  return {
    id: String(row.id),
    title: row.title,
    category: row.category,
    servings: Number(row.servings),
    cookingTime: Number(row.cookingTime),
    ...(row.imageUrl ? { imageUrl: String(row.imageUrl) } : {}),
    ingredients: parseJsonArray(row.ingredients),
    instructions: row.instructions,
    favorite: Boolean(row.favorite),
    reviews: parseJsonArray(row.reviews)
  };
}

function validateRecipe(body) {
  const errors = [];
  if (typeof body.title !== "string" || body.title.trim().length === 0) {
    errors.push("Название должно быть непустой строкой.");
  } else if (body.title.length > 80) {
    errors.push("Название не должно превышать 80 символов.");
  }
  if (!CATEGORIES.includes(body.category)) {
    errors.push("Некорректная категория.");
  }
  if (!Number.isInteger(body.servings) || body.servings < 1 || body.servings > 30) {
    errors.push("Количество порций должно быть от 1 до 30.");
  }
  if (!Number.isInteger(body.cookingTime) || body.cookingTime < 1 || body.cookingTime > 600) {
    errors.push("Время приготовления должно быть от 1 до 600 минут.");
  }
  if (!Array.isArray(body.ingredients) ||
      body.ingredients.length === 0 ||
      !body.ingredients.every((item) => typeof item === "string" && item.trim())) {
    errors.push("Ингредиенты должны быть непустым массивом строк.");
  }
  if (typeof body.instructions !== "string" || body.instructions.trim().length === 0) {
    errors.push("Инструкция должна быть непустой строкой.");
  }
  if (body.favorite !== undefined && typeof body.favorite !== "boolean") {
    errors.push("favorite должно быть boolean.");
  }
  return errors;
}

app.get("/api/recipes", async (req, res, next) => {
  try {
    const search = typeof req.query.search === "string"
      ? req.query.search.trim()
      : "";

    let rows;
    if (search) {
      [rows] = await pool.execute(
        "SELECT * FROM recipes WHERE title LIKE ? ORDER BY createdAt DESC",
        [`%${search}%`]
      );
    } else {
      [rows] = await pool.execute(
        "SELECT * FROM recipes ORDER BY createdAt DESC"
      );
    }

    res.json(rows.map(normalizeRecipe));
  } catch (error) {
    next(error);
  }
});

app.post("/api/recipes", async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== "object") {
      return res.status(400).json({ error: "Некорректное тело запроса." });
    }
    const errors = validateRecipe(body);
    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    const id = typeof body.id === "string" && body.id ? body.id : randomUUID();
    await pool.execute(
      `INSERT INTO recipes
       (id, title, category, servings, cookingTime, ingredients, instructions, favorite, imageUrl, reviews)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.title.trim(),
        body.category,
        body.servings,
        body.cookingTime,
        JSON.stringify(body.ingredients),
        body.instructions.trim(),
        body.favorite ?? false,
        typeof body.imageUrl === "string" ? body.imageUrl.trim() : null,
        JSON.stringify(Array.isArray(body.reviews) ? body.reviews : [])
      ]
    );

    const [rows] = await pool.execute("SELECT * FROM recipes WHERE id = ?", [id]);
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(500).json({ error: "Не удалось получить созданный рецепт." });
    }
    return res.status(201).json(normalizeRecipe(rows[0]));
  } catch (error) {
    return next(error);
  }
});

app.patch("/api/recipes/:id", async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== "object") {
      return res.status(400).json({ error: "Некорректное тело запроса." });
    }

    const allowed = new Set([
      "title", "category", "servings", "cookingTime",
      "ingredients", "instructions", "favorite", "imageUrl", "reviews"
    ]);
    const entries = Object.entries(body).filter(([key]) => allowed.has(key));
    if (entries.length === 0) {
      return res.status(400).json({ error: "Нет полей для обновления." });
    }

    const [existingRows] = await pool.execute(
      "SELECT * FROM recipes WHERE id = ?",
      [req.params.id]
    );
    if (!Array.isArray(existingRows) || existingRows.length === 0) {
      return res.status(404).json({ error: "Рецепт не найден." });
    }

    const merged = normalizeRecipe(existingRows[0]);
    Object.assign(merged, Object.fromEntries(entries));
    const errors = validateRecipe(merged);
    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    const assignments = [];
    const values = [];
    for (const [key, value] of entries) {
      if (key === "ingredients" || key === "reviews") {
        assignments.push(`${key} = ?`);
        values.push(JSON.stringify(value));
      } else if (key === "imageUrl") {
        assignments.push("imageUrl = ?");
        values.push(typeof value === "string" ? value.trim() : null);
      } else {
        assignments.push(`${key} = ?`);
        values.push(value);
      }
    }

    values.push(req.params.id);
    await pool.execute(
      `UPDATE recipes SET ${assignments.join(", ")} WHERE id = ?`,
      values
    );

    const [rows] = await pool.execute("SELECT * FROM recipes WHERE id = ?", [req.params.id]);
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(404).json({ error: "Рецепт не найден." });
    }
    return res.json(normalizeRecipe(rows[0]));
  } catch (error) {
    return next(error);
  }
});

app.delete("/api/recipes/:id", async (req, res, next) => {
  try {
    const [result] = await pool.execute(
      "DELETE FROM recipes WHERE id = ?",
      [req.params.id]
    );
    if (typeof result.affectedRows === "number" && result.affectedRows === 0) {
      return res.status(404).json({ error: "Рецепт не найден." });
    }
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: "Ошибка сервера базы данных." });
});

ensureDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running: http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Не удалось подключиться к MySQL:", error.message);
    process.exitCode = 1;
  });