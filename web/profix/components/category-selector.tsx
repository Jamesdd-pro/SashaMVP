"use client"

import { useEffect, useState } from "react"
import { Label } from "@/components/ui/label"
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { getCategories, getSubcategories, type CategorySummaryResponse, type USALICategoryResponse } from "@/lib/api"

interface CategorySelectorProps {
	tenantId: number
	value: number | null
	initialCategoryName?: string | null  // Название родительской категории для предзаполнения
	onChange: (categoryId: number | null) => void
	disabled?: boolean
}

export function CategorySelector({ tenantId, value, initialCategoryName, onChange, disabled }: CategorySelectorProps) {
	const [categories, setCategories] = useState<CategorySummaryResponse[]>([])
	const [subcategories, setSubcategories] = useState<USALICategoryResponse[]>([])
	const [selectedCategory, setSelectedCategory] = useState<string | null>(initialCategoryName || null)
	const [loading, setLoading] = useState(false)
	const [subcategoriesLoading, setSubcategoriesLoading] = useState(false)
	const [initialized, setInitialized] = useState(false)

	// Обновляем selectedCategory когда меняется initialCategoryName
	useEffect(() => {
		if (initialCategoryName && !initialized) {
			setSelectedCategory(initialCategoryName)
			setInitialized(true)
		}
	}, [initialCategoryName, initialized])

	useEffect(() => {
		async function loadCategories() {
			if (!tenantId) return
			try {
				setLoading(true)
				const data = await getCategories(tenantId)
				setCategories(data)
			} catch (error) {
				console.error("Error loading categories:", error)
			} finally {
				setLoading(false)
			}
		}
		loadCategories()
	}, [tenantId])

	useEffect(() => {
		async function loadSubcategories() {
			if (!selectedCategory || !tenantId) {
				setSubcategories([])
				return
			}
			try {
				setSubcategoriesLoading(true)
				const data = await getSubcategories(selectedCategory, tenantId)
				setSubcategories(data)
			} catch (error) {
				console.error("Error loading subcategories:", error)
			} finally {
				setSubcategoriesLoading(false)
			}
		}
		loadSubcategories()
	}, [selectedCategory, tenantId])

	// Если есть выбранная категория, определяем category name из subcategories
	useEffect(() => {
		if (value && subcategories.length > 0) {
			const selectedSubcategory = subcategories.find((sub) => sub.id === value)
			if (selectedSubcategory) {
				setSelectedCategory(selectedSubcategory.category)
			}
		}
	}, [value, subcategories])

	const handleCategoryChange = (categoryName: string) => {
		setSelectedCategory(categoryName)
		onChange(null) // Сбрасываем выбор подкатегории при смене категории
	}

	const handleSubcategoryChange = (subcategoryId: string) => {
		onChange(subcategoryId ? Number(subcategoryId) : null)
	}

	// Определяем выбранную подкатегорию для отображения
	const selectedSubcategoryId = value?.toString() || undefined

	return (
		<div className="space-y-4">
			<div className="space-y-2">
				<Label htmlFor="category-select">Category</Label>
				{loading ? (
					<div className="flex items-center gap-2 text-sm text-muted-foreground">
						<Loader2 className="h-4 w-4 animate-spin" />
						Loading categories...
					</div>
				) : (
					<Select
						value={selectedCategory || ""}
						onValueChange={handleCategoryChange}
						disabled={disabled || loading}
					>
						<SelectTrigger id="category-select">
							<SelectValue placeholder="Select category" />
						</SelectTrigger>
						<SelectContent>
							{categories.map((cat) => (
								<SelectItem key={cat.category} value={cat.category}>
									{cat.category} ({cat.subcategories_count} subcategories)
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
			</div>

			{selectedCategory && (
				<div className="space-y-2">
					<Label htmlFor="subcategory-select">Subcategory</Label>
					{subcategoriesLoading ? (
						<div className="flex items-center gap-2 text-sm text-muted-foreground">
							<Loader2 className="h-4 w-4 animate-spin" />
							Loading subcategories...
						</div>
					) : (
						<Select
							value={selectedSubcategoryId}
							onValueChange={handleSubcategoryChange}
							disabled={disabled || subcategoriesLoading}
						>
							<SelectTrigger id="subcategory-select">
								<SelectValue placeholder="Select subcategory" />
							</SelectTrigger>
						<SelectContent>
							{subcategories.map((sub) => (
								<SelectItem key={sub.id} value={sub.id.toString()}>
									{sub.expense_name}
								</SelectItem>
							))}
						</SelectContent>
						</Select>
					)}
				</div>
			)}
		</div>
	)
}

