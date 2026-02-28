import express, { Application } from 'express';
import identifyRouter from './routes/identify.route';
import { errorHandler } from './middleware/errorHandler';

const app: Application = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/', identifyRouter);

app.use(errorHandler);

export default app;
