@echo off
echo Fixing prisma import paths...

powershell -Command "(Get-Content 'src\middleware\permission.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\middleware\permission.ts'"
powershell -Command "(Get-Content 'src\middleware\feature.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\middleware\feature.ts'"
powershell -Command "(Get-Content 'src\controllers\userController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\userController.ts'"
powershell -Command "(Get-Content 'src\controllers\tenantController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\tenantController.ts'"
powershell -Command "(Get-Content 'src\controllers\taskController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\taskController.ts'"
powershell -Command "(Get-Content 'src\controllers\subscriptionController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\subscriptionController.ts'"
powershell -Command "(Get-Content 'src\controllers\scadaController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\scadaController.ts'"
powershell -Command "(Get-Content 'src\controllers\roleController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\roleController.ts'"
powershell -Command "(Get-Content 'src\controllers\reportController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\reportController.ts'"
powershell -Command "(Get-Content 'src\controllers\platformController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\platformController.ts'"
powershell -Command "(Get-Content 'src\controllers\expenseController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\expenseController.ts'"
powershell -Command "(Get-Content 'src\controllers\checklistController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\checklistController.ts'"
powershell -Command "(Get-Content 'src\controllers\attendanceController.ts') -replace \"from '../prisma/client'\", \"from '../db/prisma'\" | Set-Content 'src\controllers\attendanceController.ts'"

echo Done! All prisma imports have been updated.
