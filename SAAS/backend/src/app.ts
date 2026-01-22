import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';
import YAML from 'yamljs';

dotenv.config();

import { prisma } from './db/prisma';

import platformRouter from './routes/platform';
import authRouter from './routes/auth';
import tenantRouter from './routes/tenant';
import roleRouter from './routes/roles';
import userRouter from './routes/users';
import taskRouter from './routes/tasks';
import checklistRouter from './routes/checklists';
import checklistItemRouter from './routes/checklistitems';
import expenseRouter from './routes/expenses';
import attendanceRouter from './routes/attendance';
import scadaRouter from './routes/scada';
import reportRouter from './routes/reports';
import subscriptionRouter from './routes/subscriptions';
import categoryRouter from './routes/category';
import taskHistoryRouter from './routes/taskHistory';
import expenseDocumentsRouter from './routes/expenseDocuments';
import dailyLogRouter from './routes/dailyLogRoutes';
import revenueRouter from './routes/revenueRoutes';
import taskRecurrencesRouter from './routes/taskRecurrences';


const app = express();

// Global middlewares
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Routes
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api/platform', platformRouter);
app.use('/api/auth', authRouter);
app.use('/api/tenant', tenantRouter);
app.use('/api/roles', roleRouter);
app.use('/api/users', userRouter);
app.use('/api/tasks', taskRouter);
app.use('/api/checklists', checklistRouter);
app.use('/api/checklist-items', checklistItemRouter);
app.use('/api/expenses', expenseRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/scada', scadaRouter);
app.use('/api/reports', reportRouter);
app.use('/api/subscriptions', subscriptionRouter);
app.use('/api/categories', categoryRouter)
app.use('/api/task-history', taskHistoryRouter);
app.use('/api/expense-documents', expenseDocumentsRouter);
app.use('/api/daily-logs', dailyLogRouter);
app.use('/api/revenues', revenueRouter);
app.use('/api/tasks', taskRecurrencesRouter);


// Global error handler
app.use((err: any, _req, res, _next) => {
    console.error(err);
    res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

export default app;
