class TenantAlreadyExistsError(Exception):
	pass


class TenantNotFoundError(Exception):
	pass


class ParticipantAlreadyExistsError(Exception):
	pass


class ParticipantNotFoundError(Exception):
	pass


class UserNotAuthorizedError(Exception):
	pass


class EmailMappingAlreadyExistsError(Exception):
	pass


class EmailMappingNotFoundError(Exception):
	pass
