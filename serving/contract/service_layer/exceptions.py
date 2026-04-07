from fastapi import HTTPException, status


class ContractNotFoundError(HTTPException):
	def __init__(self) -> None:
		super().__init__(
			status_code=status.HTTP_404_NOT_FOUND,
			detail="Contract not found",
		)


class UserNotAuthorizedForTenantError(HTTPException):
	def __init__(self) -> None:
		super().__init__(
			status_code=status.HTTP_403_FORBIDDEN,
			detail="User does not have access to this tenant",
		)


class ContractNotDeletableError(HTTPException):
	def __init__(self, detail: str = "Contract cannot be deleted.") -> None:
		super().__init__(
			status_code=status.HTTP_400_BAD_REQUEST,
			detail=detail,
		)

