
import "dotenv/config";
import mysql from "mysql2/promise";

export const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "culinary_app",
};

export const pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: "utf8mb4"
});

export async function ensureDatabase() {
  const admin = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    charset: "utf8mb4"
  });

  try {
    await admin.query(
      "CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
      [dbConfig.database]
    );
  } finally {
    await admin.end();
  }

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS recipes (
      id VARCHAR(50) PRIMARY KEY,
      title VARCHAR(80) NOT NULL,
      category VARCHAR(30) NOT NULL,
      servings INT NOT NULL,
      cookingTime INT NOT NULL,
      ingredients JSON NOT NULL,
      instructions TEXT NOT NULL,
      favorite BOOLEAN NOT NULL DEFAULT FALSE,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const [imageColumns] = await pool.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'recipes' AND COLUMN_NAME = 'imageUrl'",
    [dbConfig.database]
  );
  if (!Array.isArray(imageColumns) || imageColumns.length === 0) {
    await pool.execute("ALTER TABLE recipes ADD COLUMN imageUrl VARCHAR(2048)");
  }

  const [reviewColumns] = await pool.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'recipes' AND COLUMN_NAME = 'reviews'",
    [dbConfig.database]
  );
  if (!Array.isArray(reviewColumns) || reviewColumns.length === 0) {
    await pool.execute("ALTER TABLE recipes ADD COLUMN reviews JSON");
  }

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(80) NOT NULL,
      email VARCHAR(254) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const [userIdColumns] = await pool.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'recipes' AND COLUMN_NAME = 'user_id'",
    [dbConfig.database]
  );
  if (!Array.isArray(userIdColumns) || userIdColumns.length === 0) {
    await pool.execute("ALTER TABLE recipes ADD COLUMN user_id INT NULL");
  }

  const [indexes] = await pool.query(
    "SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'recipes' AND INDEX_NAME = 'idx_recipes_user_id'",
    [dbConfig.database]
  );
  if (!Array.isArray(indexes) || indexes.length === 0) {
    await pool.execute("CREATE INDEX idx_recipes_user_id ON recipes(user_id)");
  }

  const [foreignKeys] = await pool.query(
    "SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'recipes' AND CONSTRAINT_TYPE = 'FOREIGN KEY'",
    [dbConfig.database]
  );
  const hasUserForeignKey = Array.isArray(foreignKeys) &&
    foreignKeys.some((row) => row.CONSTRAINT_NAME === "fk_recipes_user");
  if (!hasUserForeignKey) {
    await pool.execute(`
      ALTER TABLE recipes
      ADD CONSTRAINT fk_recipes_user
      FOREIGN KEY (user_id) REFERENCES users(id)
      ON DELETE SET NULL
    `);
  }
}
