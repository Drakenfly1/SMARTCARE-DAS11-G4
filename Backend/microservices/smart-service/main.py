import os
from contextlib import asynccontextmanager

import py_eureka_client.eureka_client as eureka_client
from fastapi import APIRouter, FastAPI

PORT = int(os.getenv("PORT", "8090"))
EUREKA_URL = os.getenv("EUREKA_URL", "http://localhost:8761/eureka/")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await eureka_client.init_async(
        eureka_server=EUREKA_URL,
        app_name="smart-service",
        instance_host="localhost",
        instance_ip="127.0.0.1",
        instance_port=PORT,
        health_check_url=f"http://localhost:{PORT}/health",
    )
    yield
    await eureka_client.stop_async()


app = FastAPI(title="Smart Service", version="1.0.0", lifespan=lifespan)
router = APIRouter(prefix="/api/smart")


@router.get("/stats")
def stats():
    # Demo data, aggregated and anonymized (no personal medical data)
    return {
        "totalPatients": 120,
        "totalAppointments": 340,
        "totalPrescriptions": 210,
        "topMedications": ["Paracetamol", "Ibuprofen", "Amoxicillin"],
    }


@router.get("/instance")
def instance():
    # Used for the load balancing test
    return {"service": "smart-service", "port": str(PORT)}


app.include_router(router)


@app.get("/health")
def health():
    return {"status": "UP"}