from contextvars import ContextVar
from typing import Optional

from pydantic import BaseModel


class ProcessingContext(BaseModel):
	request_id: str | None = None
	user_id: int | None = None
	tenant_id: str | None = None
	correlation_id: str | None = None


request_context: ContextVar[ProcessingContext] = ContextVar(
	"processing_context", default=None,
)


def get_context() -> ProcessingContext:
	return request_context.get()


def set_context(ctx: ProcessingContext):
	request_context.set(ctx)


def new_context(
		request_id: Optional[str] = None,
		user_id: Optional[int] = None,
		tenant_id: Optional[str] = None,
		correlation_id: Optional[str] = None,
	) -> ProcessingContext:
	ctx = ProcessingContext(
		request_id=request_id,
		user_id=user_id,
		tenant_id=tenant_id,
		correlation_id=correlation_id,
	)
	set_context(ctx)
	return ctx
