import app from './app.js'
import { env } from './config/env.js'
import { connectDb } from './config/db.js'
import { startControlHeartbeat } from './services/controlClient.js'
import { resumeWhatsAppSession } from './services/whatsappClient.js'
import './models/schemas/index.js'

try {
  await connectDb()
} catch (err) {
  console.error('MongoDB unavailable:', err.message)
  console.error('License and support still run. Other API routes need MongoDB.')
}

app.listen(env.port, () => {
  console.log(`Billing API running on http://localhost:${env.port}`)
  console.log(`Health: http://localhost:${env.port}/api/health`)
  startControlHeartbeat()
  resumeWhatsAppSession()
})
