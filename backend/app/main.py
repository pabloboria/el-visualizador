import logging
import os
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

logger = logging.getLogger("uvicorn.error")

from app.core.config import settings
from app.api.routes import (
    auth,
    users,
    companies,
    diagnostics,
    processes,
    steps,
    applications,
    data_flows,
    overlaps,
    leakages,
    opportunities,
    ops_canvas,
    heatmap,
    interviews,
    ai_import,
    insights,
)

ROOT_PATH = os.getenv("ROOT_PATH", "").removesuffix("/api")

app = FastAPI(
    title="El Visualizador - Apralize Innovations",
    version="1.0.0",
    root_path=ROOT_PATH,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    logger.error("422 Validation error on %s: %s", request.url.path, exc.errors())
    return JSONResponse(status_code=422, content={"detail": exc.errors()})

_allowed_origins = list({
    origin.strip()
    for origin in settings.FRONTEND_URL.split(",")
    if origin.strip()
} | {"http://localhost:5173"})

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_PREFIX = "/api"

app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(users.router, prefix=API_PREFIX)
app.include_router(companies.router, prefix=API_PREFIX)
app.include_router(diagnostics.router, prefix=API_PREFIX)
app.include_router(processes.router, prefix=API_PREFIX)
app.include_router(steps.router, prefix=API_PREFIX)
app.include_router(applications.router, prefix=API_PREFIX)
app.include_router(data_flows.router, prefix=API_PREFIX)
app.include_router(overlaps.router, prefix=API_PREFIX)
app.include_router(leakages.router, prefix=API_PREFIX)
app.include_router(opportunities.router, prefix=API_PREFIX)
app.include_router(ops_canvas.router, prefix=API_PREFIX)
app.include_router(heatmap.router, prefix=API_PREFIX)
app.include_router(interviews.router, prefix=API_PREFIX)
app.include_router(ai_import.router, prefix=API_PREFIX)
app.include_router(insights.router, prefix=API_PREFIX)


@app.get("/api/health")
def health():
    return {"status": "ok", "app": "El Visualizador", "root_path": ROOT_PATH}
