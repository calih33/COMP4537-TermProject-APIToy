// Reads environment variables once so other files import config, not process.env.
import 'dotenv/config';

const isProduction = process.env.NODE_ENV === 'production';

// DB_CA holds the provider's ca.pem text (DB_SSL_CA is accepted as another name for it).
// Hosting dashboards sometimes turn the line breaks into a literal "\n", so those are
// turned back into real line breaks.
function readCertificate(value) {
  return value ? value.replace(/\\n/g, '\n') : undefined;
}

export const config = {
  isProduction,
  port: Number(process.env.PORT ?? 3000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',

  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    // Most hosted MySQL providers require TLS. Set DB_SSL=true for them.
    // Providers that sign with their own certificate authority (e.g. Aiven) also need DB_CA,
    // or the connection fails with "self-signed certificate in certificate chain".
    ssl: process.env.DB_SSL === 'true'
      ? { rejectUnauthorized: true, ca: readCertificate(process.env.DB_CA ?? process.env.DB_SSL_CA) }
      : undefined,
  },

  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: '1h',

  // Every user gets this many free API calls. Service continues afterwards, with a warning.
  freeApiCalls: Number(process.env.FREE_API_CALLS ?? 20),

  aiApiKey: process.env.AI_API_KEY,
  aiModel: process.env.AI_MODEL ?? 'jev-latest',
  maxFireSeconds: Number(process.env.MAX_FIRE_SECONDS ?? 2),

  // Python turret service (hardware/), reached over HTTP.
  turretUrl: process.env.TURRET_URL ?? 'http://127.0.0.1:5000',
  turretTimeoutMs: Number(process.env.TURRET_TIMEOUT_MS ?? 10000),
};

if (!config.jwtSecret) {
  throw new Error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.');
}
