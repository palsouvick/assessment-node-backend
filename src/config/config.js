import 'dotenv/config'

export const config = {
  port: parseInt(process.env.PORT ?? '4000', 10),
  debug: process.env.APP_DEBUG === 'true',
  db: {
    host: process.env.PG_HOST ?? '127.0.0.1',
    port: parseInt(process.env.PG_PORT ?? '5432', 10),
    database: process.env.PG_DATABASE ?? '',
    user: process.env.PG_USER ?? '',
    password: process.env.PG_PASSWORD ?? '',
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET ?? '',
    jwtTtlSeconds: parseInt(process.env.JWT_TTL ?? '3600', 10),
  },
  admin: {
    initialName: process.env.INITIAL_ADMIN_NAME ?? 'System Administrator',
    initialEmail: (process.env.INITIAL_ADMIN_EMAIL ?? '').trim().toLowerCase(),
    initialPassword: process.env.INITIAL_ADMIN_PASSWORD ?? '',
  },
}
