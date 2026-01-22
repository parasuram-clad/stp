const fs = require('fs');
const path = require('path');

const files = [
    'src/middleware/permission.ts',
    'src/middleware/feature.ts',
    'src/controllers/userController.ts',
    'src/controllers/tenantController.ts',
    'src/controllers/taskController.ts',
    'src/controllers/subscriptionController.ts',
    'src/controllers/scadaController.ts',
    'src/controllers/roleController.ts',
    'src/controllers/reportController.ts',
    'src/controllers/platformController.ts',
    'src/controllers/expenseController.ts',
    'src/controllers/checklistController.ts',
    'src/controllers/attendanceController.ts'
];

console.log('🔧 Fixing prisma import paths...\n');

files.forEach(file => {
    const filePath = path.join(__dirname, file);

    try {
        let content = fs.readFileSync(filePath, 'utf8');
        const oldImport = "from '../prisma/client'";
        const newImport = "from '../db/prisma'";

        if (content.includes(oldImport)) {
            content = content.replace(oldImport, newImport);
            fs.writeFileSync(filePath, content, 'utf8');
            console.log(`✅ Fixed: ${file}`);
        } else {
            console.log(`ℹ️  Skipped: ${file} (already correct or not found)`);
        }
    } catch (err) {
        console.error(`❌ Error processing ${file}:`, err.message);
    }
});

console.log('\n✨ Done!');
