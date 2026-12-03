import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Import Routes
import clientsRouter from './routes/clients';
import documentsRouter from './routes/documents';
import trainingRouter from './routes/training';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

// Security: Restrict CORS to allowed domains & localhost
const allowedOrigins = [
  'https://www.srimanagement.in',
  'https://srimanagement.in',
  'http://localhost:3000',
  'http://localhost:5000'
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, or server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
      return callback(null, true);
    }
    return callback(new Error('Blocked by CORS security policy.'));
  },
  credentials: true
}));

// Security: Protect against payload flooding by setting maximum body size
app.use(express.json({ limit: '50kb' }));

// API Routes
app.use('/api/clients', clientsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/training', trainingRouter);

app.get('/', (req: Request, res: Response) => {
  res.send('API is running successfully!');
});

if (process.env.NODE_ENV !== 'production') {
  app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
  });
}

export default app;
