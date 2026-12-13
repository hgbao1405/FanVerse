export type RuntimeEnvironment = 'development' | 'test' | 'production';

export interface AppSettings {
  environment: RuntimeEnvironment;
  port: number;
  webOrigins: string[];
  logLevel: string;
  mongoUri: string;
  mongoDatabase: string;
  mongoServerSelectionTimeoutMs: number;
}

export function parseSettings(env: NodeJS.ProcessEnv): AppSettings {
  const environment = env.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(environment)) {
    throw new Error('NODE_ENV must be development, test, or production');
  }

  const port = parseInteger(env.API_PORT ?? '3000', 'API_PORT', 1, 65535);
  const timeout = parseInteger(
    env.MONGODB_SERVER_SELECTION_TIMEOUT_MS ?? '5000',
    'MONGODB_SERVER_SELECTION_TIMEOUT_MS',
    100,
    120000,
  );
  const mongoUri = env.MONGODB_URI ?? '';
  let parsedMongoUri: URL;
  try {
    parsedMongoUri = new URL(mongoUri);
  } catch {
    throw new Error('MONGODB_URI must be a valid mongodb:// or mongodb+srv:// URL');
  }
  if (!['mongodb:', 'mongodb+srv:'].includes(parsedMongoUri.protocol)) {
    throw new Error('MONGODB_URI must use mongodb:// or mongodb+srv://');
  }

  const mongoDatabase = env.MONGODB_DB ?? '';
  if (!/^[A-Za-z0-9_-]{1,63}$/.test(mongoDatabase)) {
    throw new Error('MONGODB_DB must be 1–63 letters, numbers, underscores, or hyphens');
  }

  const webOrigins = (env.WEB_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  for (const origin of webOrigins) {
    try {
      const parsed = new URL(origin);
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) {
        throw new Error();
      }
    } catch {
      throw new Error(`WEB_ORIGIN contains an invalid origin: ${origin}`);
    }
  }

  return {
    environment: environment as RuntimeEnvironment,
    port,
    webOrigins,
    logLevel: env.LOG_LEVEL ?? 'log',
    mongoUri,
    mongoDatabase,
    mongoServerSelectionTimeoutMs: timeout,
  };
}

function parseInteger(value: string, name: string, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return parsed;
}
