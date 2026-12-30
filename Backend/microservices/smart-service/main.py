"""MS5: live, read-only aggregate analytics. No medical records returned."""
import asyncio
import logging
import os
import socket
from contextlib import asynccontextmanager, suppress
from datetime import date, datetime, timedelta, timezone
from typing import Annotated
from urllib.parse import quote

import httpx
import jwt
from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

PORT = int(os.getenv("PORT", "8090"))
HOST = os.getenv("HOST", "127.0.0.1")
INSTANCE_HOST = os.getenv("EUREKA_INSTANCE_HOST", "127.0.0.1")
INSTANCE_IP = os.getenv("EUREKA_INSTANCE_IP") or socket.gethostbyname(INSTANCE_HOST)
EUREKA_URL = os.getenv("EUREKA_URL", "http://localhost:8761/eureka/").rstrip("/")
GATEWAY_URL = os.getenv("SMARTCARE_GATEWAY_URL", "http://localhost:8000").rstrip("/")
ISSUER = os.getenv("KEYCLOAK_ISSUER_URI", "http://localhost:9090/realms/SmartCare_Realm").rstrip("/")
JWKS = os.getenv("KEYCLOAK_JWK_SET_URI", ISSUER + "/protocol/openid-connect/certs")
TOKEN_URL = os.getenv("KEYCLOAK_TOKEN_URL", ISSUER + "/protocol/openid-connect/token")
CLIENTS = {v.strip() for v in os.getenv("SMARTCARE_ALLOWED_CLIENTS", "smartcare-frontend").split(",") if v.strip()}
AUDIENCE = os.getenv("SMARTCARE_REQUIRED_AUDIENCE", "").strip()
INSTANCE_ID = f"{INSTANCE_HOST}:smart-service:{PORT}"
REGISTRY = f"{EUREKA_URL}/apps/SMART-SERVICE"
INSTANCE_URL = f"{REGISTRY}/{quote(INSTANCE_ID, safe='')}"
logger = logging.getLogger("uvicorn.error")
key_client = jwt.PyJWKClient(JWKS, timeout=4, lifespan=300)
bearer = HTTPBearer(auto_error=False)
ANALYTICS_CLIENT = "smartcare-analytics"


def roles(claims, client):
    resource = claims.get("resource_access", {})
    entry = resource.get(client, {}) if isinstance(resource, dict) else {}
    value = entry.get("roles", []) if isinstance(entry, dict) else []
    return {r for r in value if isinstance(r, str)} if isinstance(value, list) else set()


def permissions(claims):
    realm = claims.get("realm_access", {})
    realm_roles = realm.get("roles", []) if isinstance(realm, dict) else []
    admin = "ADMIN" in {r.upper() for r in realm_roles if isinstance(r, str)} if isinstance(realm_roles, list) else False
    admin = admin or "admin" in roles(claims, "appointment-service")
    manager = "responsable_pharmacie" in roles(claims, "pharmacy-service")
    return admin, manager


def authenticate(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(401, "Bearer token required", headers={"WWW-Authenticate": "Bearer"})
    token = credentials.credentials
    try:
        # Only the configured realm's signing keys, never a token-supplied URL.
        key = key_client.get_signing_key_from_jwt(token)
        claims = jwt.decode(token, key.key, algorithms=["RS256"], issuer=ISSUER,
                            audience=AUDIENCE or None,
                            options={"require": ["exp", "iss", "sub", "azp"],
                                     "verify_aud": bool(AUDIENCE)})
        if claims.get("typ") != "Bearer" or claims.get("azp") not in CLIENTS:
            raise jwt.InvalidTokenError("not an allowed access token")
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(503, "Keycloak signing keys unavailable") from None
    except (jwt.PyJWTError, ValueError, TypeError):
        raise HTTPException(401, "Invalid access token", headers={"WWW-Authenticate": "Bearer"}) from None
    admin, manager = permissions(claims)
    if not (admin or manager):
        raise HTTPException(403, "Analytics role required")
    return token, admin, manager


def eureka_payload():
    base = f"http://{INSTANCE_HOST}:{PORT}"
    return {"instance": {
        "instanceId": INSTANCE_ID, "app": "SMART-SERVICE", "hostName": INSTANCE_HOST,
        "ipAddr": INSTANCE_IP, "status": "UP", "port": {"$": PORT, "@enabled": "true"},
        "securePort": {"$": 443, "@enabled": "false"},
        "homePageUrl": base + "/health", "statusPageUrl": base + "/health",
        "healthCheckUrl": base + "/health", "vipAddress": "smart-service",
        "secureVipAddress": "smart-service",
        "dataCenterInfo": {"@class": "com.netflix.appinfo.InstanceInfo$DefaultDataCenterInfo", "name": "MyOwn"},
        "leaseInfo": {"renewalIntervalInSecs": 30, "durationInSecs": 90},
        "metadata": {"management.port": str(PORT)}
    }}


async def maintain_registry(app):
    registered = False
    async with httpx.AsyncClient(timeout=4, trust_env=False) as client:
        try:
            while True:
                try:
                    if registered:
                        result = await client.put(INSTANCE_URL)
                        registered = result.status_code == 200
                    if not registered:
                        result = await client.post(REGISTRY, json=eureka_payload(), headers={"Accept": "application/json"})
                        registered = result.status_code in (200, 204)
                        if registered:
                            logger.info("Eureka: SMART-SERVICE registered at %s:%s", INSTANCE_HOST, PORT)
                        else:
                            logger.warning("Eureka registration returned HTTP %s; retrying", result.status_code)
                except httpx.HTTPError:
                    registered = False
                    logger.warning("Eureka unavailable; retrying in 5 seconds")
                app.state.registered = registered
                await asyncio.sleep(30 if registered else 5)
        finally:
            if registered:
                with suppress(httpx.HTTPError):
                    await client.delete(INSTANCE_URL)


@asynccontextmanager
async def lifespan(app):
    app.state.registered = False
    task = asyncio.create_task(maintain_registry(app))
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(
    title="SmartCare - Smart Service",
    description="Statistiques et previsions hospitalieres",
    version="2.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi/smart",
    servers=[
        {
            "url": "/",
            "description": "SmartCare API Gateway"
        }
    ],
    lifespan=lifespan
)

class SourceError(Exception):
    def __init__(self, status):
        self.status = status


def unavailable(code):
    return {"status": code}


def integer(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 0


async def read(client, path, params=None):
    try:
        response = await client.get(GATEWAY_URL + "/api/" + path, params=params)
        if response.status_code in (401, 403):
            raise SourceError("forbidden")
        if response.status_code != 200:
            raise SourceError("unavailable")
        body = response.json()
        if isinstance(body, dict) and body.get("degraded"):
            raise SourceError("unavailable")
        return body
    except (httpx.HTTPError, ValueError):
        raise SourceError("unavailable") from None


async def technical_token():
    """Obtain an independent short-lived service-account token; never forward the user's JWT."""
    secret = os.getenv("SMARTCARE_ANALYTICS_CLIENT_SECRET", "")
    if not secret:
        raise HTTPException(503, "Analytics technical account not configured")
    try:
        async with httpx.AsyncClient(timeout=4, trust_env=False, follow_redirects=False) as client:
            response = await client.post(TOKEN_URL,
                                         auth=(ANALYTICS_CLIENT, secret),
                                         data={"grant_type": "client_credentials"})
            response.raise_for_status()
            data = response.json()
            token = data.get("access_token")
            if not isinstance(token, str) or not token or data.get("token_type", "").lower() != "bearer":
                raise ValueError("Invalid token response")
            return token
    except (httpx.HTTPError, ValueError, TypeError, AttributeError):
        raise HTTPException(503, "Analytics technical account unavailable") from None


def checked_count(body, field):
    if not isinstance(body, dict) or not integer(body.get(field)):
        raise SourceError("invalid_response")
    return body[field]


async def count_summary(client, path, field):
    return checked_count(await read(client, path), field)

async def appointments(client):
    body = await read(client, "appointments/analytics/summary")

    total = checked_count(body, "totalAppointments")
    statuses = body.get("appointmentStatuses")

    known = (
        "SCHEDULED",
        "CONFIRMED",
        "DONE",
        "CANCELLED",
        "OTHER"
    )

    if not isinstance(statuses, dict) or any(
            not integer(statuses.get(k)) for k in known
    ):
        raise SourceError("invalid_response")

    counts = {k: statuses[k] for k in known}

    if sum(counts.values()) != total:
        raise SourceError("invalid_response")

    days = body.get("dailyCompleted")

    if not isinstance(days, dict) or len(days) != 28:
        raise SourceError("invalid_response")

    ordered = sorted(
        (date.fromisoformat(k), v)
        for k, v in days.items()
    )

    # Graphique des 7 derniers jours
    trend = [
        {
            "date": day.isoformat(),
            "count": value
        }
        for day, value in ordered[-7:]
    ]

    # Prévision sur les 10 dernières heures
    forecast = None
    last10h = body.get("completedLast10Hours")

    if (
            body.get("historyHours") == 10
            and integer(last10h)
            and 0 < last10h <= counts["DONE"]
    ):
        hourly_average = last10h / 10

        forecast = {
            "estimatedNext10Hours": round(
                hourly_average * 10
            ),
            "historyHours": 10,
            "observedCompleted": last10h,
            "method": "moving_average"
        }

    return total, counts, trend, forecast

async def stocks(client):
    body = await read(client, "stocks/analytics/summary")
    total, low = checked_count(body, "totalStocks"), checked_count(body, "lowStocks")
    if low > total:
        raise SourceError("invalid_response")
    return total, low


async def dispensations(client):
    body = await read(client, "dispensations/analytics/summary")
    total = checked_count(body, "totalDispensations")
    rows = body.get("topMedications")
    if not isinstance(rows, list) or len(rows) > 5:
        raise SourceError("invalid_response")
    result = []
    for row in rows:
        if (not isinstance(row, dict) or not isinstance(row.get("name"), str)
                or not row["name"].strip() or len(row["name"]) > 300 or not integer(row.get("quantity"))):
            raise SourceError("invalid_response")
        result.append({"name": row["name"], "quantity": row["quantity"]})
    return total, result, "ok"


async def collect(_user_token, admin, manager):
    if not (admin or manager):
        raise HTTPException(403, "Analytics role required")
    token = await technical_token()
    result = {"mode": "live", "generatedAt": datetime.now(timezone.utc).isoformat(),
              "totalPatients": None, "totalAppointments": None, "totalPrescriptions": None,
              "totalDispensations": None, "totalStocks": None, "lowStocks": None,
              "appointmentStatuses": None, "appointmentTrend": None, "forecast": None, "topMedications": None, "sources": {}}
    async with httpx.AsyncClient(timeout=httpx.Timeout(5), trust_env=False,
                                 headers={"Authorization": "Bearer " + token, "Accept": "application/json"},
                                 follow_redirects=False) as client:
        async def source(name, task, apply):
            try:
                value = await asyncio.wait_for(task(), timeout=7)
                apply(value)
                result["sources"][name] = unavailable("ok")
            except SourceError as exc:
                result["sources"][name] = unavailable(exc.status)
            except (TimeoutError, TypeError, KeyError, ValueError):
                result["sources"][name] = unavailable("unavailable")
        def appt(v):
            result["totalAppointments"], result["appointmentStatuses"], result["appointmentTrend"], result["forecast"] = v
        def stock(v):
            result["totalStocks"], result["lowStocks"] = v
        def disp(v):
            result["totalDispensations"], result["topMedications"], ranking_status = v
            result["sources"]["ranking"] = unavailable(ranking_status)
        await asyncio.gather(
            source("patients", lambda: count_summary(client, "patients/analytics/summary", "totalPatients"),
                   lambda v: result.update(totalPatients=v)),
            source("appointments", lambda: appointments(client), appt),
            source("prescriptions", lambda: count_summary(client, "prescriptions/analytics/summary", "totalPrescriptions"),
                   lambda v: result.update(totalPrescriptions=v)),
            source("stocks", lambda: stocks(client), stock),
            source("dispensations", lambda: dispensations(client), disp),
        )
    if "ranking" not in result["sources"]:
        result["sources"]["ranking"] = unavailable(result["sources"]["dispensations"]["status"])
    return result


@app.get("/api/smart/stats")
async def stats(auth: Annotated[tuple, Depends(authenticate)], response: Response):
    response.headers["Cache-Control"] = "no-store"
    return await collect(*auth)


@app.get("/api/smart/instance")
def instance(auth: Annotated[tuple, Depends(authenticate)]):
    return {"service": "smart-service", "port": str(PORT)}


@app.get("/health", include_in_schema=False)
def health():
    return {"status": "UP", "eurekaRegistered": app.state.registered if hasattr(app.state, "registered") else False}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=HOST, port=PORT)
