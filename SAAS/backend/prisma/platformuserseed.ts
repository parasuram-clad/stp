import "dotenv/config";

import { prisma } from "../src/db/prisma";
import { hashPassword } from "../src/utils/password";

async function main() {
    try {
        console.log("🌱 Starting platform seed...\n");

        // =====================================================
        // ✅ 0. Seed Platform Roles (SUPER_ADMIN / PLATFORM_ADMIN / PLATFORM_USER)
        // =====================================================
        const rolesToSeed = [
            { key: "SUPER_ADMIN", name: "Super Admin", description: "Full platform access", isSystem: true },
            { key: "PLATFORM_ADMIN", name: "Platform Admin", description: "Limited platform configuration access", isSystem: true },
            { key: "PLATFORM_USER", name: "Platform User", description: "Read-only/support access", isSystem: true },
        ] as const;

        const roleMap: Record<string, { id: string; key: string }> = {};

        for (const r of rolesToSeed) {
            const role = await prisma.platformRole.upsert({
                where: { key: r.key },
                update: {
                    name: r.name,
                    description: r.description,
                    isSystem: r.isSystem,
                    isDeleted: false,
                },
                create: {
                    key: r.key,
                    name: r.name,
                    description: r.description,
                    isSystem: r.isSystem,
                    isDeleted: false,
                },
                select: { id: true, key: true },
            });

            roleMap[r.key] = role;
        }

        console.log("✅ Platform roles seeded:", Object.keys(roleMap).join(", "), "\n");

        // =====================================================
        // ✅ Helper: create platform user with role
        // =====================================================
        const upsertPlatformUser = async (args: {
            email: string;
            name: string;
            plainPassword: string;
            roleKey: "SUPER_ADMIN" | "PLATFORM_ADMIN" | "PLATFORM_USER";
            createdById?: string | null;
        }) => {
            const passwordHash = await hashPassword(args.plainPassword);

            const existing = await prisma.platformUser.findUnique({
                where: { email: args.email },
                select: { id: true, email: true },
            });

            if (!existing) {
                const created = await prisma.platformUser.create({
                    data: {
                        email: args.email,
                        name: args.name,
                        password: passwordHash,
                        roleId: roleMap[args.roleKey].id,
                        isActive: true,
                        isDeleted: false,
                        createdById: args.createdById ?? null,
                    },
                    select: { id: true, email: true },
                });

                console.log(`✅ Platform user created (${args.roleKey}): ${created.email} / ${args.plainPassword}`);
                return created;
            } else {
                // Optional: keep role updated if you want (safe to do)
                await prisma.platformUser.update({
                    where: { email: args.email },
                    data: {
                        roleId: roleMap[args.roleKey].id,
                        isDeleted: false,
                        isActive: true,
                    },
                });

                console.log(`ℹ️  Platform user already exists (${args.roleKey}): ${args.email}`);
                return existing;
            }
        };

        // =====================================================
        // ✅ 1. Seed Platform Superadmin
        // =====================================================
        const superAdminEmail = "superadmin@stp.com";
        const superAdminPassword = "Super@123";

        const superAdmin = await upsertPlatformUser({
            email: superAdminEmail,
            name: "Platform Superadmin",
            plainPassword: superAdminPassword,
            roleKey: "SUPER_ADMIN",
            createdById: null,
        });

        // =====================================================
        // ✅ 2. Seed Platform Admin (created by superadmin)
        // =====================================================
        const platformAdminEmail = "platformadmin@stp.com";
        const platformAdminPassword = "Platform@123";

        await upsertPlatformUser({
            email: platformAdminEmail,
            name: "Platform Admin",
            plainPassword: platformAdminPassword,
            roleKey: "PLATFORM_ADMIN",
            createdById: superAdmin.id,
        });

        // =====================================================
        // ✅ 3. Seed Platform User (created by superadmin)
        // =====================================================
        const platformUserEmail = "platformuser@stp.com";
        const platformUserPassword = "PlatformUser@123";

        await upsertPlatformUser({
            email: platformUserEmail,
            name: "Platform User",
            plainPassword: platformUserPassword,
            roleKey: "PLATFORM_USER",
            createdById: superAdmin.id,
        });

        // =====================================================
        // ✅ Summary
        // =====================================================
        console.log("\n🎉 Seed completed successfully!\n");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("📋 LOGIN CREDENTIALS");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        console.log("🔐 SUPERADMIN LOGIN:");
        console.log(`   Email:    ${superAdminEmail}`);
        console.log(`   Password: ${superAdminPassword}`);

        console.log("\n🔐 PLATFORM ADMIN LOGIN:");
        console.log(`   Email:    ${platformAdminEmail}`);
        console.log(`   Password: ${platformAdminPassword}`);

        console.log("\n🔐 PLATFORM USER LOGIN:");
        console.log(`   Email:    ${platformUserEmail}`);
        console.log(`   Password: ${platformUserPassword}`);

        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
    } catch (err) {
        console.error("Seed error:", err);
        process.exitCode = 1;
    } finally {
        await prisma.$disconnect();
    }
}

main();
