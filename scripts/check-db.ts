import "dotenv/config";
import { createDatabase } from "../src/server/database.ts";

async function check() {
  const db = createDatabase();
  try {
    await db.foundation.findUniqueOrThrow({ where: { id: 1 } });
    console.log("PostgreSQL connected. Foundation migration marker verified.");
  } finally {
    await db.$disconnect();
  }
}

check().catch(() => {
  console.error("Database check failed. Verify DATABASE_URL, connectivity and migrations.");
  process.exitCode = 1;
});
