# Test du circuit breaker + fallback via la gateway.
# 1) Lancer ce script avec e-prescription-service demarre : reponses 200.
# 2) Arreter e-prescription-service (stop dans IntelliJ), relancer le script : reponses 503 avec "fallback": true.
# 3) Redemarrer le service, attendre ~15 s (circuit half-open), relancer : retour a 200.
param([string]$Url = "http://localhost:8080/api/prescriptions", [int]$N = 12, [int]$DelayMs = 700)
1..$N | ForEach-Object {
    try {
        $r = Invoke-WebRequest $Url -UseBasicParsing
        $code = $r.StatusCode; $body = ($r.Content.Substring(0, [Math]::Min(80, $r.Content.Length)))
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        $body = if ($_.ErrorDetails) { $_.ErrorDetails.Message } else { "" }
    }
    "{0,2}  HTTP {1}  {2}" -f $_, $code, $body
    Start-Sleep -Milliseconds $DelayMs
}
