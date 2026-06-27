import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'path';
import mongoose from 'mongoose';
import { env } from './config/environment';
import { globalRateLimit } from './middleware/rate-limit.middleware';
import { errorMiddleware, notFoundMiddleware } from './middleware/error.middleware';
import apiRoutes from './routes/index';

const app = express();

// Behind Render/nginx/Vercel proxies — required so req.ip (and therefore
// rate limiting) reflects the real client, not the proxy.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// The API serves JSON and user-uploaded files; it never serves first-party HTML
// (the SPA is hosted separately). A locked-down CSP plus HSTS hardens the
// /uploads surface and any error pages. cross-origin-resource-policy is relaxed
// to 'cross-origin' so the separately-hosted SPA can load avatar/attachment URLs.
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
      imgSrc: ["'self'", 'data:'],
      objectSrc: ["'none'"],
    },
  },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  hsts: { maxAge: 15552000, includeSubDomains: true }, // 180 days
  referrerPolicy: { policy: 'no-referrer' },
}));
const allowedOrigins = env.CLIENT_URL.split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(compression());
// File uploads go through multer (multipart), so JSON bodies stay small.
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(globalRateLimit);

// Liveness + readiness in one: reports the Mongo connection state and returns
// 503 when the DB isn't connected, so orchestrators (Docker/K8s/Render) stop
// routing traffic to an instance that can't serve requests.
app.get('/health', (_req, res) => {
  const states: Record<number, string> = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting', 99: 'uninitialized' };
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'degraded',
    db: states[mongoose.connection.readyState] ?? 'unknown',
    timestamp: new Date().toISOString(),
    env: env.NODE_ENV,
  });
});

app.use('/uploads', express.static(path.join(process.cwd(), 'uploads'), {
  setHeaders: (res, filePath) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Force download for types a browser would execute as an active document
    // (stored-XSS vector via uploaded SVG/HTML/script files).
    if (/\.(svg|html?|xml|xhtml|js|mjs|css)$/i.test(filePath)) {
      res.setHeader('Content-Disposition', 'attachment');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    }
  },
}));
app.use('/api', apiRoutes);
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
