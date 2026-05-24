import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorMiddleware, notFoundMiddleware } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import backupRoutes from './routes/backupRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import exerciseRoutes from './routes/exerciseRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import progressRoutes from './routes/progressRoutes.js';
import programTemplateRoutes from './routes/programTemplateRoutes.js';
import programRoutes from './routes/programRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';
import scheduledWorkoutRoutes from './routes/scheduledWorkoutRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import workoutLogRoutes from './routes/workoutLogRoutes.js';

export function createApp() {
  const app = express();

  app.use(cors(createCorsOptions()));
  app.use(express.json({ limit: '5mb' }));

  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'fit-crm-backend'
    });
  });

  app.use('/auth', authRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/exercises', exerciseRoutes);
  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/program-templates', programTemplateRoutes);
  app.use('/api/clients', clientRoutes);
  app.use('/backup', backupRoutes);
  app.use('/clients', clientRoutes);
  app.use('/progress', progressRoutes);
  app.use('/reminders', reminderRoutes);
  app.use('/settings', settingsRoutes);
  app.use('/', programRoutes);
  app.use('/scheduled-workouts', scheduledWorkoutRoutes);
  app.use('/workout-logs', workoutLogRoutes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}

function createCorsOptions() {
  const allowedOrigins = parseAllowedOrigins(env.corsOrigin);

  if (allowedOrigins.includes('*')) {
    return { origin: '*' };
  }

  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(null, false);
    }
  };
}

function parseAllowedOrigins(value) {
  return String(value || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
}
