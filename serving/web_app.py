import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from serving.middleware import ContextMiddleware, ErrorHandlerMiddleware
from serving.user.entrypoints.auth import router as auth_router
from serving.compute.entrypoints.usali import router as usali_router
from serving.tenant.entrypoints.api import router as tenant_router
from serving.invoice.entrypoints.api import router as invoice_router
from serving.purchase_order.entrypoints.api import router as purchase_order_router
from serving.contract.entrypoints.api import router as contract_router


app = FastAPI(
	title="Data Source Layer",
	description="API for managing data source layer.",
	version="0.0.1",
	docs_url="/docs",
	redoc_url="/redoc",
)

# Get allowed origins from environment or use defaults
allowed_origins_env = os.getenv("CORS_ALLOWED_ORIGINS", "")
if allowed_origins_env:
	# Parse comma-separated origins from environment
	allowed_origins = [origin.strip() for origin in allowed_origins_env.split(",")]
else:
	# Default origins for development and production
	allowed_origins = [
		"http://localhost:3000",
		"http://localhost:3001",
		"http://localhost:3002",
		"http://127.0.0.1:3000",
		"http://127.0.0.1:3001",
		"http://127.0.0.1:3002",
		"http://0.0.0.0:3000",
		"http://0.0.0.0:3001",
		"http://0.0.0.0:3002",
		"http://157.230.100.85",
		"http://157.230.100.85:3000",
		"http://157.230.100.85:80",
		"https://157.230.100.85",
	]

app.add_middleware(
	CORSMiddleware,
	allow_origins=allowed_origins,
	allow_credentials=True,
	allow_methods=["*"],
	allow_headers=["*"],
	expose_headers=["*"],
)
app.add_middleware(ErrorHandlerMiddleware)
app.add_middleware(ContextMiddleware)

app.include_router(auth_router, prefix="/api")
app.include_router(usali_router, prefix="/api")
app.include_router(tenant_router, prefix="/api")
app.include_router(invoice_router, prefix="/api")
app.include_router(purchase_order_router, prefix="/api")
app.include_router(contract_router, prefix="/api")
