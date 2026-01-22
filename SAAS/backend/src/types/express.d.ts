
import { RoleScope } from '@prisma/client';

declare global {
    namespace Express {
        interface Request {
            tenantId?: string;
            userId?: string;
            scope?: RoleScope;
            platformUserId?: string;
            membershipId?: string;
            role?: string;
            auth?: any; // To match 'auth' usage in middleware if needed, though strictly we should define it
        }
    }
}
