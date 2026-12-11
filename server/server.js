import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { ensureDatabase, pool } from "./db.js";

const app = express();
const PORT = Number(process.env.PORT || 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:3000";
const JWT_SECRET = process.env.JWT_SECRET;
const CATEGORIES = ["Завтрак", "Обед", "Ужин", "Десерт"];

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET не задан в .env");
}

app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

const COOKIE_NAME = "culinary_token";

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

function setAuthCookie(res, userId) {
  const token = jwt.sign({ userId }, JWT_SECRET, { expiresIn: "1h" });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 1000,
    path: "/"
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/"
  });
}

function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ error: "Необходимо войти в аккаунт." });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (!payload || typeof payload !== "object" || typeof payload.userId !== "number") {
      return res.status(401).json({ error: "Недействительный токен. Войдите повторно." });
    }
    req.user = { id: payload.userId };
    return next();
  } catch {
    return res.status(401).json({ error: "Недействительный токен. Войдите повторно." });
  }
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    created_at: user.created_at
  };
}

async function findRecipe(id, userId) {
  const [rows] = await pool.execute(
    "SELECT * FROM recipes WHERE id = ? AND user_id = ?",
    [id, userId]
  );
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {};
    if (typeof name !== "string" || name.trim().length === 0) {
      return res.status(400).json({ error: "Введите имя." });
    }
    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({ error: "Введите email." });
    }
    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({ error: "Пароль должен быть не меньше восьми символов." });
    }
    if (Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ error: "Пароль не должен превышать 72 байта." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute(
        "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
        [name.trim(), normalizedEmail, passwordHash]
      );
      const userId = result.insertId;
      await connection.execute(
        "UPDATE recipes SET user_id = ? WHERE user_id IS NULL",
        [userId]
      );
      await connection.commit();

      const [rows] = await pool.execute(
        "SELECT id, name, email, created_at FROM users WHERE id = ?",
        [userId]
      );
      const user = Array.isArray(rows) ? rows[0] : null;
      setAuthCookie(res, userId);
      return res.status(201).json({ user: publicUser(user) });
    } catch (error) {
      await connection.rollback();
      if (error?.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ error: "Этот email уже зарегистрирован." });
      }
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    return next(error);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "Введите email и пароль." });
    }
    const [rows] = await pool.execute(
      "SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?",
      [email.trim().toLowerCase()]
    );
    const user = Array.isArray(rows) ? rows[0] : null;
    if (!user) {
      return res.status(401).json({ error: "Неверный email или пароль." });
    }
    const isCorrect = await bcrypt.compare(password, user.password_hash);
    if (!isCorrect) {
      return res.status(401).json({ error: "Неверный email или пароль." });
    }
    setAuthCookie(res, user.id);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/auth/me", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      "SELECT id, name, email, created_at FROM users WHERE id = ?",
      [req.user.id]
    );
    const user = Array.isArray(rows) ? rows[0] : null;
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ error: "Пользователь не найден." });
    }
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/auth/logout", (req, res) => {
  clearAuthCookie(res);
  res.json({ message: "Вы вышли из аккаунта." });
});

app.use("/api/recipes", requireAuth);

app.get("/api/recipes", async (req, res, next) => {
  try {
    const search = typeof req.query.search === "string"
      ? req.query.search.trim()
      : "";

    let rows;
    if (search) {
      [rows] = await pool.execute(
        "SELECT * FROM recipes WHERE user_id = ? AND title LIKE ? ORDER BY createdAt DESC",
        [req.user.id, `%${search}%`]
      );
    } else {
      [rows] = await pool.execute(
        "SELECT * FROM recipes WHERE user_id = ? ORDER BY createdAt DESC",
        [req.user.id]
      );
    }
    res.json(rows.map(normalizeRecipe));
  } catch (error) {
    next(error);
  }
});

app.get("/api/recipes/:id", async (req, res, next) => {
  try {
    const recipe = await findRecipe(req.params.id, req.user.id);
    if (!recipe) return res.status(404).json({ error: "Рецепт не найден." });
    return res.json(normalizeRecipe(recipe));
  } catch (error) {
    return next(error);
  }
});

app.post("/api/recipes", async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== "object") {
      return res.status(400).json({ error: "Некорректное тело запроса." });
    }
    const errors = validateRecipe(body);
    if (errors.length > 0) return res.status(400).json({ errors });

    const id = typeof body.id === "string" && body.id ? body.id : randomUUID();
    await pool.execute(
      `INSERT INTO recipes
       (id, title, category, servings, cookingTime, ingredients, instructions, favorite, imageUrl, reviews, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        JSON.stringify(Array.isArray(body.reviews) ? body.reviews : []),
        req.user.id
      ]
    );

    const recipe = await findRecipe(id, req.user.id);
    if (!recipe) return res.status(500).json({ error: "Не удалось получить созданный рецепт." });
    return res.status(201).json(normalizeRecipe(recipe));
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

    const existing = await findRecipe(req.params.id, req.user.id);
    if (!existing) return res.status(404).json({ error: "Рецепт не найден." });

    const merged = normalizeRecipe(existing);
    Object.assign(merged, Object.fromEntries(entries));
    const errors = validateRecipe(merged);
    if (errors.length > 0) return res.status(400).json({ errors });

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

    values.push(req.params.id, req.user.id);
    const [result] = await pool.execute(
      `UPDATE recipes SET ${assignments.join(", ")} WHERE id = ? AND user_id = ?`,
      values
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Рецепт не найден." });
    }
    const updated = await findRecipe(req.params.id, req.user.id);
    return res.json(normalizeRecipe(updated));
  } catch (error) {
    return next(error);
  }
});

app.delete("/api/recipes/:id", async (req, res, next) => {
  try {
    const [result] = await pool.execute(
      "DELETE FROM recipes WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id]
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
