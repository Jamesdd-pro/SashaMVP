from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.security import OAuth2PasswordRequestForm

from serving.context import get_context
from serving.compute.service_layer.manager import USALIManager
from serving.compute.entrypoints import schemas
from serving.compute.dto.schemas import USALIClassificationDTO, CostTypeEnum
from serving.user.entrypoints.schemas import UserResponse
from serving.user.service_layer.manager import UserManager
from serving.logging_setup import get_logger

logger = get_logger()

router = APIRouter(prefix="/usali")


@router.get("/load")
async def load_usali_classification(
	# current_user: Annotated[schemas.UserResponse, Depends(UserManager.get_current_user)],
	usali_manager: USALIManager = Depends(USALIManager),
) -> None:
	logger.info(f"Loading USALI classification")
	await usali_manager.load_usali_classification()
	return None

@router.get("/load_accounting_entries")
async def load_accounting_entries(
	usali_manager: USALIManager = Depends(USALIManager),
) -> None:
	logger.info(f"Loading accounting entries")
	await usali_manager.load_accounting_entries()
	return None


@router.get("/load_accounting_entries24")
async def load_accounting_entries24(
	usali_manager: USALIManager = Depends(USALIManager),
) -> None:
	logger.info(f"Loading accounting entries")
	await usali_manager.load_accounting_entries(year=2024)
	return None

@router.get("/load_accounting_historical_data")
async def load_accounting_historical_data(
	usali_manager: USALIManager = Depends(USALIManager),
) -> None:
	logger.info(f"Loading accounting historical data")
	await usali_manager.load_accounting_historical_data()
	return None


@router.get("/categories", response_model=List[schemas.CategorySummaryResponse])
async def get_categories(
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	usali_manager: USALIManager = Depends(USALIManager),
) -> List[schemas.CategorySummaryResponse]:
	"""Получает список всех категорий с количеством подкатегорий для указанного tenant"""
	try:
		async with usali_manager.uow:
			all_categories = await usali_manager.uow.usali_categories.get_all(tenant_id=tenant_id)
			unique_categories = await usali_manager.uow.usali_categories.get_unique_categories(tenant_id=tenant_id)
			
			# Подсчитываем количество подкатегорий для каждой категории
			category_counts = {}
			for cat in all_categories:
				category_counts[cat.category] = category_counts.get(cat.category, 0) + 1
			
			return [
				schemas.CategorySummaryResponse(
					category=cat,
					subcategories_count=category_counts.get(cat, 0),
				)
				for cat in unique_categories
			]
	except Exception as e:
		logger.error(f"Error getting categories: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Error getting categories: {str(e)}")


@router.get("/categories/{category_name}/subcategories", response_model=List[schemas.USALICategoryResponse])
async def get_subcategories(
	category_name: str,
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	usali_manager: USALIManager = Depends(USALIManager),
) -> List[schemas.USALICategoryResponse]:
	"""Получает все подкатегории для указанной категории"""
	try:
		async with usali_manager.uow:
			subcategories = await usali_manager.uow.usali_categories.get_by_category(category_name, tenant_id=tenant_id)
			return [
				schemas.USALICategoryResponse(
					id=cat.id or 0,
					expense_name=cat.expense_name,
					category=cat.category,
					cost_type=str(cat.cost_type),
				)
				for cat in subcategories
			]
	except Exception as e:
		logger.error(f"Error getting subcategories: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Error getting subcategories: {str(e)}")


@router.post("/categories", response_model=schemas.USALICategoryResponse)
async def create_category(
	category_request: schemas.CreateCategoryRequest,
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	usali_manager: USALIManager = Depends(USALIManager),
) -> schemas.USALICategoryResponse:
	"""Создает новую категорию с первой подкатегорией для указанного tenant"""
	try:
		try:
			cost_type = CostTypeEnum(category_request.cost_type.lower())
		except ValueError:
			raise HTTPException(status_code=400, detail=f"Invalid cost_type: {category_request.cost_type}")

		category_dto = USALIClassificationDTO(
			expense_name=category_request.expense_name,
			category=category_request.category,
			cost_type=cost_type,
		)

		async with usali_manager.uow:
			await usali_manager.uow.usali_categories.add(category_dto, tenant_id=tenant_id)
			await usali_manager.uow.commit()
			# Получаем созданную категорию
			created = await usali_manager.uow.usali_categories.get_by_expense_name(category_request.expense_name, tenant_id=tenant_id)
			if not created:
				raise HTTPException(status_code=500, detail="Failed to retrieve created category")
			
			return schemas.USALICategoryResponse(
				id=created.id or 0,
				expense_name=created.expense_name,
				category=created.category,
				cost_type=str(created.cost_type),
			)
	except HTTPException:
		raise
	except Exception as e:
		error_str = str(e)
		# Проверяем на нарушение уникального ограничения
		if "duplicate key" in error_str.lower() or "unique constraint" in error_str.lower() or "already exists" in error_str.lower():
			if "expense_name" in error_str:
				raise HTTPException(
					status_code=409,
					detail=f"Subcategory with name '{category_request.expense_name}' already exists for this tenant. Please choose a different name."
				)
			else:
				raise HTTPException(
					status_code=409,
					detail=f"Category '{category_request.category}' already exists for this tenant. Please choose a different name."
				)
		logger.error(f"Error creating category: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Error creating category: {str(e)}")


@router.post("/categories/{category_name}/subcategories", response_model=schemas.USALICategoryResponse)
async def create_subcategory(
	category_name: str,
	subcategory_request: schemas.CreateSubcategoryRequest,
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	usali_manager: USALIManager = Depends(USALIManager),
) -> schemas.USALICategoryResponse:
	"""Добавляет подкатегорию в существующую категорию для указанного tenant"""
	try:
		try:
			cost_type = CostTypeEnum(subcategory_request.cost_type.lower())
		except ValueError:
			raise HTTPException(status_code=400, detail=f"Invalid cost_type: {subcategory_request.cost_type}")

		category_dto = USALIClassificationDTO(
			expense_name=subcategory_request.expense_name,
			category=category_name,
			cost_type=cost_type,
		)

		async with usali_manager.uow:
			await usali_manager.uow.usali_categories.add(category_dto, tenant_id=tenant_id)
			await usali_manager.uow.commit()
			# Получаем созданную подкатегорию
			created = await usali_manager.uow.usali_categories.get_by_expense_name(subcategory_request.expense_name, tenant_id=tenant_id)
			if not created:
				raise HTTPException(status_code=500, detail="Failed to retrieve created subcategory")
			
			return schemas.USALICategoryResponse(
				id=created.id or 0,
				expense_name=created.expense_name,
				category=created.category,
				cost_type=str(created.cost_type),
			)
	except HTTPException:
		raise
	except Exception as e:
		error_str = str(e)
		# Проверяем на нарушение уникального ограничения
		if "duplicate key" in error_str.lower() or "unique constraint" in error_str.lower() or "already exists" in error_str.lower():
			if "expense_name" in error_str:
				raise HTTPException(
					status_code=409,
					detail=f"Subcategory with name '{subcategory_request.expense_name}' already exists for this tenant. Please choose a different name."
				)
		logger.error(f"Error creating subcategory: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Error creating subcategory: {str(e)}")


@router.put("/categories/{category_name}/name", response_model=dict)
async def update_category_name(
	category_name: str,
	update_request: schemas.UpdateCategoryNameRequest,
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	usali_manager: USALIManager = Depends(USALIManager),
) -> dict:
	"""Переименовывает категорию (обновляет название для всех подкатегорий) для указанного tenant"""
	try:
		async with usali_manager.uow:
			await usali_manager.uow.usali_categories.update_category_name(category_name, update_request.new_category_name, tenant_id=tenant_id)
			await usali_manager.uow.commit()
			return {"success": True, "message": f"Category '{category_name}' renamed to '{update_request.new_category_name}'"}
	except Exception as e:
		logger.error(f"Error updating category name: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Error updating category name: {str(e)}")


@router.put("/categories/{category_id}", response_model=schemas.USALICategoryResponse)
async def update_usali_category(
	category_id: int,
	category_request: schemas.UpdateUSALICategoryRequest,
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	usali_manager: USALIManager = Depends(USALIManager),
) -> schemas.USALICategoryResponse:
	"""Обновляет USALI категорию для указанного tenant"""
	try:
		# Валидируем cost_type
		try:
			cost_type = CostTypeEnum(category_request.cost_type.lower())
		except ValueError:
			raise HTTPException(status_code=400, detail=f"Invalid cost_type: {category_request.cost_type}")

		category_dto = USALIClassificationDTO(
			id=category_id,
			expense_name=category_request.expense_name,
			category=category_request.category,
			cost_type=cost_type,
		)

		async with usali_manager.uow:
			updated_category = await usali_manager.uow.usali_categories.update(category_dto, tenant_id=tenant_id)
			await usali_manager.uow.commit()

			return schemas.USALICategoryResponse(
				id=updated_category.id or 0,
				expense_name=updated_category.expense_name,
				category=updated_category.category,
				cost_type=str(updated_category.cost_type),
			)
	except HTTPException:
		raise
	except Exception as e:
		logger.error(f"Error updating USALI category: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Error updating category: {str(e)}")


@router.delete("/categories/{category_id}", response_model=dict)
async def delete_subcategory(
	category_id: int,
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	usali_manager: USALIManager = Depends(USALIManager),
) -> dict:
	"""Удаляет подкатегорию для указанного tenant"""
	try:
		async with usali_manager.uow:
			await usali_manager.uow.usali_categories.delete(category_id, tenant_id=tenant_id)
			await usali_manager.uow.commit()
			return {"success": True, "message": f"Subcategory with ID {category_id} deleted"}
	except ValueError as e:
		logger.error(f"Error deleting subcategory: {e}", exc_info=True)
		raise HTTPException(status_code=404, detail=str(e))
	except Exception as e:
		logger.error(f"Error deleting subcategory: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Error deleting subcategory: {str(e)}")


@router.delete("/categories/{category_name}/all", response_model=dict)
async def delete_category(
	category_name: str,
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	usali_manager: USALIManager = Depends(USALIManager),
) -> dict:
	"""Удаляет всю категорию со всеми подкатегориями для указанного tenant"""
	try:
		async with usali_manager.uow:
			await usali_manager.uow.usali_categories.delete_category(category_name, tenant_id=tenant_id)
			await usali_manager.uow.commit()
			return {"success": True, "message": f"Category '{category_name}' and all its subcategories deleted"}
	except Exception as e:
		logger.error(f"Error deleting category: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Error deleting category: {str(e)}")
