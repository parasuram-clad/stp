// // prisma.config.ts
// import "dotenv/config";

// // Explicitly type process.env for TypeScript
// declare global {
//     namespace NodeJS {
//         interface ProcessEnv {
//             DATABASE_URL: string;
//             // Add other env variables you use
//         }
//     }
// }

// const connectionString = process.env.DATABASE_URL;
// if (!connectionString) {
//     throw new Error("DATABASE_URL is missing in .env");
// }

// export default {
//     datasourceUrl: connectionString,
// };



// prisma.config.ts
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
    schema: "prisma/schema.prisma",
    datasource: {
        url: process.env.DATABASE_URL!,
    },
});
