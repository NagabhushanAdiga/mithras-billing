import dotenv from 'dotenv'

dotenv.config()

function cleanEnv(value) {
  if (!value) return value
  let v = value.trim()
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1).trim()
  }
  return v
}

const mongodbUri =
  cleanEnv(process.env.MONGODB_URI) || 'mongodb://127.0.0.1:27017/billing'

export const env = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin:
    process.env.CORS_ORIGIN ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL},http://localhost:5173`
      : 'http://localhost:5173'),
  isVercel: process.env.VERCEL === '1',
  controlApiUrl: cleanEnv(process.env.CONTROL_API_URL) || '',
  licenseKey: cleanEnv(process.env.LICENSE_KEY) || '',
  clientId: cleanEnv(process.env.CLIENT_ID) || '',
}

export function reloadControlEnv() {
  const parsed = dotenv.config({ override: true }).parsed || {}
  env.controlApiUrl = cleanEnv(parsed.CONTROL_API_URL) || env.controlApiUrl
  env.licenseKey = cleanEnv(parsed.LICENSE_KEY) || env.licenseKey
  env.clientId = cleanEnv(parsed.CLIENT_ID) || env.clientId
}
