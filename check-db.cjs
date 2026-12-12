const Database = require("better-sqlite3");
const path = require("path");

const files = [
  ".tmp/data.db",
  ".tmp/data-backup-before-admin-check.db",
];

for (const file of files) {
  const db = new Database(path.resolve(file), { readonly: true });

  console.log("\n========== " + file + " ==========");

  const tables = db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table'"
  ).all();

  console.log("Tables:", tables.map(t => t.name));

  for (const table of [
    "admin_users",
    "offerings",
    "deities",
    "nakshatras",
    "customers",
    "bookings"
  ]) {
    if (tables.some(t => t.name === table)) {
      const result = db.prepare(
        `SELECT COUNT(*) AS count FROM "${table}"`
      ).get();

      console.log(`${table}: ${result.count}`);
    }
  }

  db.close();
}
