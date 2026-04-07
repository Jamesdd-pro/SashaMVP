from pydantic import BaseModel
from serving.compute.dto.schemas import USALIClassificationDTO, CostTypeEnum


class USALICategoryResponse(BaseModel):
	id: int
	expense_name: str
	category: str
	cost_type: str

	class Config:
		from_attributes = True


class CategorySummaryResponse(BaseModel):
	category: str
	subcategories_count: int


class UpdateUSALICategoryRequest(BaseModel):
	expense_name: str
	category: str
	cost_type: str


class CreateCategoryRequest(BaseModel):
	category: str
	expense_name: str
	cost_type: str = "fixed"


class CreateSubcategoryRequest(BaseModel):
	expense_name: str
	cost_type: str = "fixed"


class UpdateCategoryNameRequest(BaseModel):
	new_category_name: str

