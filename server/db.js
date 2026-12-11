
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
}
