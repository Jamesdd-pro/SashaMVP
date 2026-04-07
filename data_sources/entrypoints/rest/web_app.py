from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api import router

app = FastAPI(
	title="Data Source Layer",
	description="API for managing data source layer.",
	version="0.0.1",
	docs_url="/docs",
	redoc_url="/redoc",
)


app.add_middleware(
	CORSMiddleware,
	allow_origins=["*"],
	allow_credentials=True,
	allow_methods=["*"],
	allow_headers=["*"],
)

app.include_router(router, prefix="/api")
