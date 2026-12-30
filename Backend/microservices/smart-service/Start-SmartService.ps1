# Run from IntelliJ Terminal or Windows PowerShell 5.1+.
[CmdletBinding()]
param(
 [ValidateRange(1,65535)][int]$Port=8090,
 [string]$GatewayUrl="http://localhost:8000",
 [string]$EurekaUrl="http://localhost:8761/eureka/",
 [string]$IssuerUri="http://localhost:9090/realms/SmartCare_Realm",
 [string]$InstanceHost="127.0.0.1",
 [string]$InstanceIp="127.0.0.1",
 [string]$BindHost="127.0.0.1",
 [switch]$Install
)
$ErrorActionPreference='Stop'
$existing=Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if($existing){
  $existing | Select-Object LocalAddress,LocalPort,OwningProcess | Format-Table
  throw "Port $Port already in use. Stop the previous SMART-SERVICE instance or select another port. No process was killed."
}
Push-Location $PSScriptRoot
try {
  $venv=Join-Path $PSScriptRoot '.venv'
  $python=Join-Path $venv 'Scripts\python.exe'
  if(!(Test-Path -LiteralPath $python -PathType Leaf)){
    if(Get-Command py -ErrorAction SilentlyContinue){ & py -3 -m venv $venv }
    elseif(Get-Command python -ErrorAction SilentlyContinue){ & python -m venv $venv }
    else {throw 'Python 3.11 or 3.12 is required.'}
    if($LASTEXITCODE -ne 0){throw 'Python virtual environment creation failed.'}
    $Install=$true
  }
  if($Install){
    & $python -m pip install -r (Join-Path $PSScriptRoot 'requirements.txt')
    if($LASTEXITCODE -ne 0){throw 'Dependency installation failed.'}
  }
  & $python -c "import fastapi, uvicorn, httpx, jwt, cryptography"
  if($LASTEXITCODE -ne 0){throw 'Run again with -Install to install dependencies.'}
  $env:PORT="$Port"
  $env:HOST=$BindHost
  $env:SMARTCARE_GATEWAY_URL=$GatewayUrl
  $env:EUREKA_URL=$EurekaUrl
  $env:KEYCLOAK_ISSUER_URI=$IssuerUri
  $env:EUREKA_INSTANCE_HOST=$InstanceHost
  $env:EUREKA_INSTANCE_IP=$InstanceIp
  Write-Host "Starting SMART-SERVICE on $BindHost port $Port. Ctrl+C to stop."
  & $python (Join-Path $PSScriptRoot 'main.py')
  if($LASTEXITCODE -ne 0){throw "SMART-SERVICE exited with code $LASTEXITCODE"}
} finally {Pop-Location}
