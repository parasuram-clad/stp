import "dotenv/config";

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
    throw new Error("DATABASE_URL is missing in .env (backend/.env)");
}

const adapter = new PrismaPg({ connectionString });

// ✅ Prisma 7: adapter-based client
export const prisma = new PrismaClient({ adapter });

