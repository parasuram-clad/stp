import "dotenv/config";

import { prisma } from "../src/db/prisma";
import { hashPassword } from "../src/utils/password";

async function main() {
    try {
        console.log('🌱 Starting tenant seed...\n');

        // // ============================================
        // // ✅ 1. Seed Platform Superadmin
        // // ============================================
        // const superAdminEmail = 'superadmin@stp.com';
        // const superAdminPassword = 'Super@123';
        // const superAdminHash = await hashPassword(superAdminPassword);

        // const existingSuperAdmin = await prisma.platformUser.findUnique({
        //     where: { email: superAdminEmail },
        // });

        // if (!existingSuperAdmin) {
        //     await prisma.platformUser.create({
        //         data: {
        //             email: superAdminEmail,
        //             name: 'Platform Superadmin',
        //             password: superAdminHash,
        //             isActive: true,
        //             isDeleted: false,
        //         },
        //     });
        //     console.log(`✅ Platform Superadmin created: ${superAdminEmail} / ${superAdminPassword}`);
        // } else {
        //     console.log(`ℹ️  Platform Superadmin already exists: ${superAdminEmail}`);
        // }

        // ============================================
        // ✅ 2. Create Demo Tenant
        // ============================================
        const demoTenantCode = 'demo';
        let demoTenant = await prisma.tenant.findUnique({
            where: { code: demoTenantCode },
        });

        if (!demoTenant) {
            demoTenant = await prisma.tenant.create({
                data: {
                    name: 'Demo Organization',
                    code: demoTenantCode,
                    status: 'Active',
                    isDeleted: false,
                },
            });
            console.log(`✅ Demo Tenant created: ${demoTenant.name} (code: ${demoTenantCode})`);
        } else {
            console.log(`ℹ️  Demo Tenant already exists: ${demoTenant.name} (code: ${demoTenantCode})`);
        }

        // ============================================
        // ✅ 3. Create Tenant Admin Role
        // ============================================
        let adminRole = await prisma.role.findUnique({
            where: {
                tenantId_key: {
                    tenantId: demoTenant.id,
                    key: 'ADMIN'
                }
            },
        });

        if (!adminRole) {
            adminRole = await prisma.role.create({
                data: {
                    tenantId: demoTenant.id,
                    key: 'ADMIN',
                    name: 'Administrator',
                    description: 'Full access to tenant resources',
                    level: 1,
                    isSystem: true,
                    isDeleted: false,
                },
            });
            console.log(`✅ Admin Role created for tenant: ${adminRole.name}`);
        } else {
            console.log(`ℹ️  Admin Role already exists for tenant: ${adminRole.name}`);
        }

        // ============================================
        // ✅ 4. Create Tenant Admin User
        // ============================================
        const tenantAdminEmail = 'admin@demo.com';
        const tenantAdminPassword = 'Admin@123';
        const tenantAdminHash = await hashPassword(tenantAdminPassword);

        let tenantAdminUser = await prisma.user.findUnique({
            where: {
                tenantId_email: {
                    tenantId: demoTenant.id,
                    email: tenantAdminEmail
                }
            },
        });

        if (!tenantAdminUser) {
            tenantAdminUser = await prisma.user.create({
                data: {
                    tenantId: demoTenant.id,
                    name: 'Demo Admin',
                    email: tenantAdminEmail,
                    password: tenantAdminHash,
                    isActive: true,
                    isDeleted: false,
                },
            });
            console.log(`✅ Tenant Admin User created: ${tenantAdminEmail} / ${tenantAdminPassword}`);
        } else {
            console.log(`ℹ️  Tenant Admin User already exists: ${tenantAdminEmail}`);
        }

        // ============================================
        // ✅ 5. Create Membership (Link User to Role)
        // ============================================
        const existingMembership = await prisma.membership.findUnique({
            where: {
                tenantId_userId: {
                    tenantId: demoTenant.id,
                    userId: tenantAdminUser.id
                }
            },
        });

        if (!existingMembership) {
            await prisma.membership.create({
                data: {
                    tenantId: demoTenant.id,
                    userId: tenantAdminUser.id,
                    roleId: adminRole.id,
                    status: 'Active',
                    isDeleted: false,
                },
            });
            console.log(`✅ Membership created: ${tenantAdminUser.name} → ${adminRole.name}`);
        } else {
            console.log(`ℹ️  Membership already exists: ${tenantAdminUser.name} → ${adminRole.name}`);
        }

        // ============================================
        // ✅ Summary
        // ============================================
        console.log('\n🎉 Seed completed successfully!\n');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📋 LOGIN CREDENTIALS');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        console.log('🔐 SUPERADMIN LOGIN:');
        // console.log(`   Email:    ${superAdminEmail}`);
        // console.log(`   Password: ${superAdminPassword}`);
        console.log(`   Endpoint: POST /api/auth/platform/login\n`);

        console.log('🏢 TENANT ADMIN LOGIN:');
        console.log(`   Email:       ${tenantAdminEmail}`);
        console.log(`   Password:    ${tenantAdminPassword}`);
        console.log(`   Tenant Code: ${demoTenantCode}`);
        console.log(`   Endpoint:    POST /api/auth/tenant/login\n`);

        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    } catch (err) {
        console.error('❌ Seed failed:', err);
        process.exitCode = 1;
    } finally {
        await prisma.$disconnect();
    }
}

main();
