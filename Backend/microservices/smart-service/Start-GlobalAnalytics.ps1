# Local development launcher. Secret is entered without display and only inherited by this process.
[CmdletBinding()]
param([ValidateRange(1,65535)][int]$Port=8090,[switch]$Install)
$ErrorActionPreference='Stop'
$old=$env:SMARTCARE_ANALYTICS_CLIENT_SECRET
$secret=Read-Host 'Keycloak client secret for smartcare-analytics' -AsSecureString
$bstr=[System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
 $env:SMARTCARE_ANALYTICS_CLIENT_SECRET=[System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
} finally {
 [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
 $secret.Dispose()
}
try {
 if([string]::IsNullOrWhiteSpace($env:SMARTCARE_ANALYTICS_CLIENT_SECRET)){throw 'A client secret is required.'}
 & (Join-Path $PSScriptRoot 'Start-SmartService.ps1') -Port $Port -Install:$Install
} finally {
 if($null -eq $old){Remove-Item Env:SMARTCARE_ANALYTICS_CLIENT_SECRET -ErrorAction SilentlyContinue}
 else {$env:SMARTCARE_ANALYTICS_CLIENT_SECRET=$old}
 $old=$null
}
