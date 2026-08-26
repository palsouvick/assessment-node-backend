import { createApp } from './src/app.js'
import { config } from './src/config/config.js'
import * as authService from './src/services/authService.js'

async function bootstrap() {
  await authService.ensureInitialAdmin()

  const app = createApp()

  app.listen(config.port, () => {
    console.log(`Node/Express/PostgreSQL API listening on http://127.0.0.1:${config.port}`)
  })
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
