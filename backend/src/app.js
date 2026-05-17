import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorMiddleware, notFoundMiddleware } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import progressRoutes from './routes/progressRoutes.js';
import scheduledWorkoutRoutes from './routes/scheduledWorkoutRoutes.js';

export function createApp() {
  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json());

  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'fit-crm-backend'
    });
  });

  app.use('/auth', authRoutes);
  app.use('/clients', clientRoutes);
  app.use('/progress', progressRoutes);
  app.use('/scheduled-workouts', scheduledWorkoutRoutes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
