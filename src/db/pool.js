import pg from 'pg'
import { config } from '../config/config.js'

// node-postgres parses DATE/TIMESTAMP columns into JS Date objects by default;
// return raw strings instead to sidestep timezone conversion.
pg.types.setTypeParser(1082, (value) => value)
pg.types.setTypeParser(1114, (value) => value)

// BIGINT/BIGSERIAL come back as strings by default (they can exceed JS's safe
// integer range); our ids never get close to that, so parse them as numbers.
pg.types.setTypeParser(20, (value) => parseInt(value, 10))

export const pool = new pg.Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  max: 10,
  idleTimeoutMillis: 30_000,
})
