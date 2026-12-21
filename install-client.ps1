param(
  [string]$ShopName,
  [string]$MongoUri,
  [string]$ClientId,
  [string]$LicenseKey,
  [string]$ControlApiUrl = "http://localhost:4100/api",
  [string]$AdminUsername = "admin",
  [string]$AdminPassword,
  [string]$AdminName,
  [int]$Port = 4000,
  [switch]$Start
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Ask([string]$Label, [string]$Current) {
  if ($Current) { return $Current }
  $value = Read-Host $Label
  if (-not $value) { throw "$Label is required." }
  return $value
}

Write-Host ""
Write-Host "Billing software install" -ForegroundColor Cyan
Write-Host "Folder: $Root"
Write-Host ""

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  throw "Node.js is not installed. Install Node.js 20 or newer from https://nodejs.org and run this script again."
}
$nodeMajor = [int]((node -p "process.versions.node.split('.')[0]"))
if ($nodeMajor -lt 20) {
  throw "Node.js 20 or newer is required. This PC has Node $(node -v)."
}

$ShopName = Ask "Shop name" $ShopName
$MongoUri = Ask "MongoDB connection string" $MongoUri
$ClientId = Ask "Client id (example: ramesh-stores)" $ClientId
$LicenseKey = Ask "License key from billing admin" $LicenseKey
if (-not $AdminPassword) { $AdminPassword = Ask "Shop admin password (min 4 characters)" "" }
if (-not $AdminName) { $AdminName = $ShopName }
$ClientId = ($ClientId.Trim().ToLower() -replace '[^a-z0-9]+', '-').Trim('-')

$jwt = -join ((1..40) | ForEach-Object { '{0:x}' -f (Get-Random -Max 16) })

$backendEnv = @"
PORT=$Port
NODE_ENV=production
MONGODB_URI=$MongoUri
JWT_SECRET=$jwt
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
INITIAL_ADMIN_USERNAME=$AdminUsername
INITIAL_ADMIN_PASSWORD=$AdminPassword
INITIAL_ADMIN_NAME=$AdminName
CONTROL_API_URL=$ControlApiUrl
CLIENT_ID=$ClientId
LICENSE_KEY=$LicenseKey
"@

$frontendEnv = @"
VITE_API_URL=http://localhost:$Port/api
"@

Set-Content -Path (Join-Path $Root "backend\.env") -Value $backendEnv -Encoding utf8
Set-Content -Path (Join-Path $Root "frontend\.env") -Value $frontendEnv -Encoding utf8

$vitePath = Join-Path $Root "frontend\vite.config.js"
if (Test-Path $vitePath) {
  $vite = Get-Content $vitePath -Raw
  $updated = [regex]::Replace($vite, "target:\s*'http://localhost:\d+'", "target: 'http://localhost:$Port'")
  if ($updated -ne $vite) {
    Set-Content -Path $vitePath -Value $updated -Encoding utf8
  }
}

Write-Host "Installing backend packages..."
Push-Location (Join-Path $Root "backend")
npm install
if ($LASTEXITCODE -ne 0) { throw "Backend npm install failed." }
Write-Host "Creating the shop database and first admin..."
npm run db:reset
if ($LASTEXITCODE -ne 0) { throw "Database setup failed. Check the MongoDB connection string." }
Pop-Location

Write-Host "Installing frontend packages..."
Push-Location (Join-Path $Root "frontend")
npm install
if ($LASTEXITCODE -ne 0) { throw "Frontend npm install failed." }
Pop-Location

Write-Host ""
Write-Host "Installed for $ShopName." -ForegroundColor Green
Write-Host "Shop login: $AdminUsername / (the password you entered)"
Write-Host "Client id: $ClientId"
Write-Host ""
Write-Host "Start it with:"
Write-Host "  powershell -ExecutionPolicy Bypass -File `"$Root\install-client.ps1`" -Start"
Write-Host ""

if ($Start) {
  $backend = Join-Path $Root "backend"
  $frontend = Join-Path $Root "frontend"
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$backend`"; npm start" | Out-Null
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$frontend`"; npm run dev" | Out-Null
  Write-Host "Backend: http://localhost:$Port"
  Write-Host "Shop app: http://localhost:5173"
}
