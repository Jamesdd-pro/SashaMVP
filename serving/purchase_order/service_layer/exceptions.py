from fastapi import HTTPException, status


class PurchaseOrderNotFoundError(HTTPException):
	def __init__(self) -> None:
		super().__init__(
			status_code=status.HTTP_404_NOT_FOUND,
			detail="Purchase order not found",
		)


class AddressPresetNotFoundError(HTTPException):
	def __init__(self) -> None:
		super().__init__(
			status_code=status.HTTP_404_NOT_FOUND,
			detail="Address preset not found",
		)


class UserNotAuthorizedForTenantError(HTTPException):
	def __init__(self) -> None:
		super().__init__(
			status_code=status.HTTP_403_FORBIDDEN,
			detail="User does not have access to this tenant",
		)


class PurchaseOrderNotDeletableError(HTTPException):
	def __init__(self, detail: str = "Purchase order cannot be deleted. Only DRAFT purchase orders can be deleted.") -> None:
		super().__init__(
			status_code=status.HTTP_400_BAD_REQUEST,
			detail=detail,
		)

