import traceback

import anyio
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from serving.context import get_context, new_context
from serving.user.service_layer import exceptions as user_service_exceptions
from serving.tenant.service_layer import exceptions as tenant_service_exceptions
from serving.utils import decode_jwt
from serving.logging_setup import get_logger
import uuid


def add_cors_headers(response: JSONResponse, origin: str = None) -> JSONResponse:
	"""Add CORS headers to response"""
	import os
	allowed_origins_env = os.getenv("CORS_ALLOWED_ORIGINS", "")
	if allowed_origins_env:
		allowed_origins = [origin.strip() for origin in allowed_origins_env.split(",")]
	else:
		allowed_origins = [
			"http://localhost:3001",
			"http://localhost:3000",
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
	
	# Determine origin from response headers or use default
	origin_header = origin or response.headers.get("origin")
	if origin_header and origin_header in allowed_origins:
		response.headers["Access-Control-Allow-Origin"] = origin_header
	elif allowed_origins:
		response.headers["Access-Control-Allow-Origin"] = allowed_origins[0]
	
	response.headers["Access-Control-Allow-Credentials"] = "true"
	response.headers["Access-Control-Allow-Methods"] = "*"
	response.headers["Access-Control-Allow-Headers"] = "*"
	return response

logger = get_logger()


class ContextMiddleware(BaseHTTPMiddleware):
	async def dispatch(self, request: Request, call_next):
		logger.debug("start ContextMiddleware dispatch")
		token = None
		auth_header = request.headers.get("Authorization")
		if auth_header and auth_header.startswith("Bearer "):
			token = auth_header.split(" ")[1]

		user_id = None
		tenant_id = None
		if token:
			payload = decode_jwt(token)
			if payload:
				user_id = payload.get("id")
		request_id = str(uuid.uuid4())
		logger.debug("Setup context")
		new_context(user_id=user_id, tenant_id=tenant_id, request_id=request_id)
		logger.bind(
			request_id=request_id,
			user_id=user_id,
			tenant_id=tenant_id,
		)
		response = await call_next(request)
		return response


class ErrorHandlerMiddleware(BaseHTTPMiddleware):
	async def dispatch(self, request: Request, call_next):
		logger.debug("start ErrorHandlerMiddleware dispatch")
		try:
			return await call_next(request)

		except anyio.EndOfStream:
			response = JSONResponse(
				status_code=499,
				content={"detail": "Client disconnected"},
			)
			return add_cors_headers(response, request.headers.get("origin"))

		except Exception as err:
			ctx = get_context()
			logger.info(f"Context: {ctx}")
			request_id = ctx.request_id if ctx else "unknown"

			logger.error(
				f"[ERROR] Handle error while processing request: error={str(err)}"
			)
			traceback.print_exc()

			origin = request.headers.get("origin")
			
			if isinstance(err, user_service_exceptions.UserAlreadyExistsError):
				response = JSONResponse(
					status_code=409,
					content={"detail": "User already exists", "request_id": request_id},
				)
				return add_cors_headers(response, origin)
			elif isinstance(err, user_service_exceptions.UserNotFoundError):
				response = JSONResponse(
					status_code=404, content={"detail": "User not found", "request_id": request_id}
				)
				return add_cors_headers(response, origin)
			elif isinstance(err, user_service_exceptions.UserInvalidCredentialsError):
				response = JSONResponse(
					status_code=401,
					content={"detail": "Invalid credentials", "request_id": request_id},
				)
				return add_cors_headers(response, origin)
			elif isinstance(err, user_service_exceptions.UserNotAuthenticatedError):
				response = JSONResponse(
					status_code=401,
					content={"detail": "Not authenticated", "request_id": request_id},
				)
				return add_cors_headers(response, origin)
			elif isinstance(err, user_service_exceptions.UserNotAuthorizedError):
				response = JSONResponse(
					status_code=403, content={"detail": "Not authorized", "request_id": request_id}
				)
				return add_cors_headers(response, origin)
			elif isinstance(err, tenant_service_exceptions.UserNotAuthorizedError):
				response = JSONResponse(
					status_code=403, content={"detail": "Not authorized", "request_id": request_id}
				)
				return add_cors_headers(response, origin)
			elif isinstance(err, tenant_service_exceptions.ParticipantNotFoundError):
				response = JSONResponse(
					status_code=404, content={"detail": "Participant not found", "request_id": request_id}
				)
				return add_cors_headers(response, origin)
			elif isinstance(err, tenant_service_exceptions.ParticipantAlreadyExistsError):
				response = JSONResponse(
					status_code=409, content={"detail": "Participant already exists", "request_id": request_id}
				)
				return add_cors_headers(response, origin)

			# fallback
			response = JSONResponse(
				status_code=500,
				content={"detail": "Internal Server Error", "request_id": request_id},
			)
			return add_cors_headers(response, origin)
