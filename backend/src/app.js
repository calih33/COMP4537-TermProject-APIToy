// Express app: CORS (client origin only), JSON body parser, routes, error handler.
// This file was written with help from Claude Code.
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { config } from './config/env.js';
import { openApiSpec } from './docs/openapi.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { trackUsage } from './middleware/trackUsage.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import deviceRoutes from './routes/device.routes.js';
import healthEventsRoutes from './routes/healthEvents.routes.js';
import userRoutes from './routes/user.routes.js';
import { USAGE_HEADERS } from './services/UsageService.js';

export const app = express();

// CLIENT_ORIGIN can list several origins separated by commas (e.g. local dev + deployed client).
const allowedOrigins = config.clientOrigin.split(',').map((origin) => origin.trim());

// exposedHeaders lets the client read the free-call usage headers on cross-origin responses.
app.use(cors({ origin: allowedOrigins, credentials: true, exposedHeaders: Object.values(USAGE_HEADERS) }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(trackUsage);

app.get('/', (req, res) => res.json({ status: 'ok' }));
app.use('/doc', swaggerUi.serve, swaggerUi.setup(openApiSpec)); // API documentation (Swagger UI)

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/devices', deviceRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/health-events', healthEventsRoutes);

app.use(notFound);
app.use(errorHandler);
