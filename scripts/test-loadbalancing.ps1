# Test du load balancing : envoie N requetes a la gateway et affiche quelle instance a repondu.
# Pre-requis : Eureka, la gateway (8080) et DEUX instances de e-prescription-service (ex. 8083 et 8093) demarres.
param([string]$Base = "http://localhost:8080", [int]$N = 10)
$compte = @{}
1..$N | ForEach-Object {
    $r = Invoke-WebRequest "$Base/api/prescriptions" -UseBasicParsing
    $instance = ($r.Headers["X-Served-By"] | Select-Object -First 1)
    $compte[$instance] = 1 + [int]$compte[$instance]
    "{0,2}  HTTP {1}  servi par {2}" -f $_, $r.StatusCode, $instance
}
""
"Repartition :"
$compte.GetEnumerator() | ForEach-Object { "  {0} : {1} requetes" -f $_.Key, $_.Value }
