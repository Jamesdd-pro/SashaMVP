class UserAlreadyExistsError(Exception):
	pass


class UserNotFoundError(Exception):
	pass


class UserInvalidCredentialsError(Exception):
	pass


class UserNotAuthenticatedError(Exception):
	pass


class UserNotAuthorizedError(Exception):
	pass
