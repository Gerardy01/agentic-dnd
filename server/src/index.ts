import express, { Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { sequelize } from '@/models';
import rootRouter from '@/routes';
import { apiLimiter } from '@/utils/rateLimit';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

// Behind the Vite proxy on this machine: take the client IP from X-Forwarded-For
app.set('trust proxy', 'loopback');

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use('/api', apiLimiter);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Mount API routes
app.use('/api', rootRouter);

// Health check endpoint
app.get('/api/health', async (_req: Request, res: Response) => {
  let dbStatus = 'disconnected';
  try {
    await sequelize.authenticate();
    dbStatus = 'connected';
  } catch (error) {
    dbStatus = `error: ${error instanceof Error ? error.message : 'cannot connect'}`;
  }

  res.json({
    status: 'ok',
    message: 'Express TypeScript Server is running',
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection has been established successfully.');
  } catch (error) {
    console.warn('Unable to connect to the database (check if PostgreSQL is running):', error);
  }

  const server = app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });

  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    server.close(() => {
      console.log('HTTP server closed');
    });
  });
};

startServer();
