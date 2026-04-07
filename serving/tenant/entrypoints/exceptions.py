from fastapi import HTTPException


class UserAlreadyExistsError(HTTPException):
	def __init__(self, detail: str = "User already exists"):
		super().__init__(status_code=400, detail=detail)


class UserNotFoundError(HTTPException):
	def __init__(self, detail: str = "User not found"):
		super().__init__(status_code=404, detail=detail)


class UserInvalidCredentialsError(HTTPException):
	def __init__(self, detail: str = "Invalid credentials"):
		super().__init__(
			status_code=401,
			detail=detail,
			headers={"WWW-Authenticate": "Bearer"},
		)


class UserNotAuthenticatedError(HTTPException):
	def __init__(self, detail: str = "User not authenticated"):
		super().__init__(status_code=401, detail=detail)


class UserNotAuthorizedError(HTTPException):
	def __init__(self, detail: str = "User not authorized"):
		super().__init__(status_code=403, detail=detail)


class EmailMappingAlreadyExistsError(HTTPException):
	def __init__(self, detail: str = "Email mapping already exists"):
		super().__init__(status_code=400, detail=detail)


class EmailMappingNotFoundError(HTTPException):
	def __init__(self, detail: str = "Email mapping not found"):
		super().__init__(status_code=404, detail=detail)
