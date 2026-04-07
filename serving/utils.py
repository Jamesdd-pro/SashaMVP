from datetime import datetime, timedelta, timezone

import jwt
from passlib.context import CryptContext

from serving.config import settings

pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")


def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
	to_encode = data.copy()
	if expires_delta:
		expire = datetime.now(timezone.utc) + expires_delta
	else:
		expire = datetime.now(timezone.utc) + timedelta(minutes=15)
	to_encode.update({"exp": expire})
	encoded_jwt = jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)
	return str(encoded_jwt)


def create_refresh_token(data: dict, expires_delta: timedelta | None = None) -> str:
	to_encode = data.copy()
	if expires_delta:
		expire = datetime.now(timezone.utc) + expires_delta
	else:
		expire = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_epxire_days)
	to_encode.update({"exp": expire, "type": "refresh"})
	encoded_jwt = jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)
	return str(encoded_jwt)


def get_password_hash(password: str) -> str:
	return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
	return pwd_context.verify(plain_password, hashed_password)


def decode_jwt(token: str) -> dict | None:
	try:
		return jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
	except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, jwt.DecodeError):
		return None
