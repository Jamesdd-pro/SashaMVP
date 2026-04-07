from fastapi import HTTPException, status


class InvoiceNotFoundError(HTTPException):
	def __init__(self) -> None:
		super().__init__(
			status_code=status.HTTP_404_NOT_FOUND,
			detail="Invoice not found",
		)


class UserNotAuthorizedForTenantError(HTTPException):
	def __init__(self) -> None:
		super().__init__(
			status_code=status.HTTP_403_FORBIDDEN,
			detail="User does not have access to this tenant",
		)


class TenantRequiredError(HTTPException):
	def __init__(self) -> None:
		super().__init__(
			status_code=status.HTTP_400_BAD_REQUEST,
			detail="Tenant ID is required",
		)

