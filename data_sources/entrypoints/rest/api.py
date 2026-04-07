from fastapi import APIRouter, Request

router = APIRouter(prefix="/integration")


@router.get("/{data_source_name}")
async def check_push_result(
	request: Request,
	data_source_name: str,
) -> dict: ...


@router.post("/{data_source_name}")
async def push_data(
	request: Request,
	data_source_name: str,
) -> dict: ...
