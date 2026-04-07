"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { FolderTree, Edit2, Save, X, Plus, Loader2, ChevronRight, Trash2 } from "lucide-react"
import {
  getCategories,
  getSubcategories,
  createCategory,
  createSubcategory,
  updateCategoryName,
  updateUSALICategory,
  deleteSubcategory,
  deleteCategory,
  ValidationError,
  type CategorySummaryResponse,
  type USALICategoryResponse,
  type CreateCategoryRequest,
  type CreateSubcategoryRequest,
} from "@/lib/api"

export function CategorySettings() {
  const [categories, setCategories] = useState<CategorySummaryResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [subcategories, setSubcategories] = useState<USALICategoryResponse[]>([])
  const [subcategoriesLoading, setSubcategoriesLoading] = useState(false)
  const [editingCategoryName, setEditingCategoryName] = useState<string | null>(null)
  const [editingSubcategoryId, setEditingSubcategoryId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [createCategoryOpen, setCreateCategoryOpen] = useState(false)
  const [createSubcategoryOpen, setCreateSubcategoryOpen] = useState(false)

  const [newCategoryForm, setNewCategoryForm] = useState<CreateCategoryRequest>({
    category: "",
    expense_name: "",
    cost_type: "fixed",
  })

  const [newSubcategoryForm, setNewSubcategoryForm] = useState<CreateSubcategoryRequest>({
    expense_name: "",
    cost_type: "fixed",
  })

  const [editCategoryName, setEditCategoryName] = useState("")
  const [editSubcategoryForm, setEditSubcategoryForm] = useState<{
    expense_name: string
    category: string
    cost_type: string
  }>({
    expense_name: "",
    category: "",
    cost_type: "fixed",
  })

  const [highlightedCategory, setHighlightedCategory] = useState<string | null>(null)

  const getTenantId = (): number | null => {
    if (typeof window === "undefined") return null
    const selectedTenantId = localStorage.getItem("selectedTenantId")
    return selectedTenantId ? Number(selectedTenantId) : null
  }

  const loadCategories = async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true)
      }
      setError(null)
      const tenantId = getTenantId()
      if (!tenantId) {
        setError("No tenant selected")
        return
      }
      const data = await getCategories(tenantId)
      setCategories(data)
      console.log("Categories loaded:", data)
    } catch (err) {
      console.error("Error loading categories:", err)
      setError(err instanceof Error ? err.message : "Error loading categories")
    } finally {
      if (showLoading) {
        setLoading(false)
      }
    }
  }

  const loadSubcategories = async (categoryName: string) => {
    try {
      setSubcategoriesLoading(true)
      setError(null)
      const tenantId = getTenantId()
      if (!tenantId) {
        setError("No tenant selected")
        return
      }
      const data = await getSubcategories(categoryName, tenantId)
      setSubcategories(data)
    } catch (err) {
      console.error("Error loading subcategories:", err)
      setError(err instanceof Error ? err.message : "Error loading subcategories")
    } finally {
      setSubcategoriesLoading(false)
    }
  }

  useEffect(() => {
    loadCategories()
  }, [])

  useEffect(() => {
    if (selectedCategory) {
      loadSubcategories(selectedCategory)
    }
  }, [selectedCategory])

  // Автоматическая прокрутка к подсвеченной категории
  useEffect(() => {
    if (highlightedCategory) {
      // Небольшая задержка для гарантии, что DOM обновлен
      setTimeout(() => {
        const element = document.querySelector(`[data-category-name="${highlightedCategory}"]`)
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "nearest" })
        }
      }, 100)
    }
  }, [highlightedCategory, categories])

  const handleCategoryClick = (categoryName: string) => {
    setSelectedCategory(categoryName)
  }

  const handleBack = () => {
    setSelectedCategory(null)
    setSubcategories([])
    setEditingCategoryName(null)
    setEditingSubcategoryId(null)
  }

  const handleCreateCategory = async () => {
    try {
      setSaving(true)
      setError(null)
      const tenantId = getTenantId()
      if (!tenantId) {
        setError("No tenant selected")
        return
      }
      const result = await createCategory(newCategoryForm, tenantId)
      console.log("Category created:", result)
      
      // Сохраняем имя новой категории для подсветки
      const newCategoryName = newCategoryForm.category
      
      // Закрываем диалог и сбрасываем форму
      setCreateCategoryOpen(false)
      setNewCategoryForm({ category: "", expense_name: "", cost_type: "fixed" })
      
      // Небольшая задержка для гарантии, что сервер обработал запрос
      await new Promise((resolve) => setTimeout(resolve, 200))
      
      // Принудительно обновляем список категорий без показа loading индикатора
      await loadCategories(false)
      
      // Подсвечиваем новую категорию
      setHighlightedCategory(newCategoryName)
      
      // Убираем подсветку через 4 секунды
      setTimeout(() => {
        setHighlightedCategory(null)
      }, 4000)
      
      // Если категория не появилась, пробуем еще раз через небольшую задержку
      setTimeout(async () => {
        await loadCategories(false)
        // Если категория появилась после повторной загрузки, подсвечиваем её
        if (newCategoryName) {
          setHighlightedCategory(newCategoryName)
          setTimeout(() => {
            setHighlightedCategory(null)
          }, 4000)
        }
      }, 500)
    } catch (err) {
      // Extract error message
      let errorMessage = "Error creating category"
      if (err instanceof ValidationError) {
        // Validation errors are expected and should not be logged as errors
        errorMessage = err.message
      } else if (err instanceof Error) {
        // System errors should be logged
        console.error("Error creating category:", err)
        errorMessage = err.message
        // API message already contains clear text, use it directly
        if (errorMessage && errorMessage !== "Failed to create category") {
          // Remove extra characters if any
          errorMessage = errorMessage.trim()
        }
      }
      setError(errorMessage)
      // Don't close dialog on error so user can fix the data
    } finally {
      setSaving(false)
    }
  }

  const handleCreateSubcategory = async () => {
    if (!selectedCategory) return
    try {
      setSaving(true)
      setError(null)
      const tenantId = getTenantId()
      if (!tenantId) {
        setError("No tenant selected")
        return
      }
      await createSubcategory(selectedCategory, newSubcategoryForm, tenantId)
      setCreateSubcategoryOpen(false)
      setNewSubcategoryForm({ expense_name: "", cost_type: "fixed" })
      await loadSubcategories(selectedCategory)
    } catch (err) {
      // Extract error message
      let errorMessage = "Error creating subcategory"
      if (err instanceof ValidationError) {
        // Validation errors are expected and should not be logged as errors
        errorMessage = err.message
      } else if (err instanceof Error) {
        // System errors should be logged
        console.error("Error creating subcategory:", err)
        errorMessage = err.message
        // API message already contains clear text, use it directly
        if (errorMessage && errorMessage !== "Failed to create subcategory") {
          // Remove extra characters if any
          errorMessage = errorMessage.trim()
        }
      }
      setError(errorMessage)
      // Don't close dialog on error so user can fix the data
    } finally {
      setSaving(false)
    }
  }

  const handleEditCategoryName = (categoryName: string) => {
    setEditingCategoryName(categoryName)
    setEditCategoryName(categoryName)
  }

  const handleSaveCategoryName = async () => {
    if (!editingCategoryName || !editCategoryName) return
    try {
      setSaving(true)
      setError(null)
      const tenantId = getTenantId()
      if (!tenantId) {
        setError("No tenant selected")
        return
      }
      await updateCategoryName(editingCategoryName, editCategoryName, tenantId)
      setEditingCategoryName(null)
      await loadCategories()
      if (selectedCategory === editingCategoryName) {
        setSelectedCategory(editCategoryName)
      }
    } catch (err) {
      console.error("Error updating category name:", err)
      setError(err instanceof Error ? err.message : "Error updating category name")
    } finally {
      setSaving(false)
    }
  }

  const handleEditSubcategory = (subcategory: USALICategoryResponse) => {
    setEditingSubcategoryId(subcategory.id)
    setEditSubcategoryForm({
      expense_name: subcategory.expense_name,
      category: subcategory.category,
      cost_type: subcategory.cost_type.toLowerCase(),
    })
  }

  const handleSaveSubcategory = async (subcategoryId: number) => {
    try {
      setSaving(true)
      setError(null)
      const tenantId = getTenantId()
      if (!tenantId) {
        setError("No tenant selected")
        return
      }
      await updateUSALICategory(subcategoryId, editSubcategoryForm, tenantId)
      setEditingSubcategoryId(null)
      if (selectedCategory) {
        await loadSubcategories(selectedCategory)
      }
    } catch (err) {
      console.error("Error updating subcategory:", err)
      setError(err instanceof Error ? err.message : "Error updating subcategory")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteSubcategory = async (subcategoryId: number) => {
    if (!confirm("Are you sure you want to delete this subcategory?")) {
      return
    }
    try {
      setSaving(true)
      setError(null)
      const tenantId = getTenantId()
      if (!tenantId) {
        setError("No tenant selected")
        return
      }
      await deleteSubcategory(subcategoryId, tenantId)
      if (selectedCategory) {
        await loadSubcategories(selectedCategory)
      }
    } catch (err) {
      console.error("Error deleting subcategory:", err)
      setError(err instanceof Error ? err.message : "Error deleting subcategory")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteCategory = async () => {
    if (!selectedCategory) return
    if (!confirm(`Are you sure you want to delete the category "${selectedCategory}" and all its subcategories?`)) {
      return
    }
    try {
      setSaving(true)
      setError(null)
      const tenantId = getTenantId()
      if (!tenantId) {
        setError("No tenant selected")
        return
      }
      await deleteCategory(selectedCategory, tenantId)
      handleBack()
      await loadCategories()
    } catch (err) {
      console.error("Error deleting category:", err)
      setError(err instanceof Error ? err.message : "Error deleting category")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (error && categories.length === 0) {
    return (
      <Card className="p-6">
        <div className="text-center py-12">
          <p className="text-destructive">{error}</p>
          <Button onClick={() => loadCategories()} className="mt-4">
            Try Again
          </Button>
        </div>
      </Card>
    )
  }

  // Show subcategories list for selected category
  if (selectedCategory) {
    return (
      <div className="space-y-6">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={handleBack}>
                <ChevronRight className="h-4 w-4 rotate-180" />
              </Button>
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  {editingCategoryName === selectedCategory ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={editCategoryName}
                        onChange={(e) => setEditCategoryName(e.target.value)}
                        className="w-64"
                      />
                      <Button
                        size="sm"
                        onClick={handleSaveCategoryName}
                        disabled={saving || !editCategoryName}
                      >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingCategoryName(null)
                          setEditCategoryName("")
                        }}
                        disabled={saving}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      {selectedCategory}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEditCategoryName(selectedCategory)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">Manage subcategories</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Dialog 
                open={createSubcategoryOpen} 
                onOpenChange={(open) => {
                  setCreateSubcategoryOpen(open)
                  if (!open) {
                    setError(null)
                    setNewSubcategoryForm({ expense_name: "", cost_type: "fixed" })
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Subcategory
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Subcategory</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 mt-4">
                    {error && (
                      <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm border border-destructive/20">
                        {error}
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="subcategory-name">Subcategory Name</Label>
                      <Input
                        id="subcategory-name"
                        value={newSubcategoryForm.expense_name}
                        onChange={(e) => {
                          setNewSubcategoryForm({ ...newSubcategoryForm, expense_name: e.target.value })
                          setError(null) // Очищаем ошибку при изменении поля
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subcategory-cost-type">Cost Type</Label>
                      <Select
                        value={newSubcategoryForm.cost_type}
                        onValueChange={(value) => setNewSubcategoryForm({ ...newSubcategoryForm, cost_type: value })}
                      >
                        <SelectTrigger id="subcategory-cost-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fixed">Fixed</SelectItem>
                          <SelectItem value="variable">Variable</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setCreateSubcategoryOpen(false)
                          setError(null)
                          setNewSubcategoryForm({ expense_name: "", cost_type: "fixed" })
                        }}
                      >
                        Cancel
                      </Button>
                      <Button onClick={handleCreateSubcategory} disabled={saving || !newSubcategoryForm.expense_name}>
                        {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                        Create
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              <Button
                size="sm"
                variant="destructive"
                onClick={handleDeleteCategory}
                disabled={saving}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Category
              </Button>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>
          )}

          {subcategoriesLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : subcategories.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-muted-foreground">No subcategories</p>
            </div>
          ) : (
            <div className="space-y-2">
              {subcategories.map((subcategory) => (
                <div
                  key={subcategory.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/30 transition-colors"
                >
                  {editingSubcategoryId === subcategory.id ? (
                    <div className="flex-1 grid gap-3 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor={`subcategory-expense-${subcategory.id}`}>Name</Label>
                        <Input
                          id={`subcategory-expense-${subcategory.id}`}
                          value={editSubcategoryForm.expense_name}
                          onChange={(e) =>
                            setEditSubcategoryForm({ ...editSubcategoryForm, expense_name: e.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`subcategory-cost-${subcategory.id}`}>Cost Type</Label>
                        <Select
                          value={editSubcategoryForm.cost_type}
                          onValueChange={(value) =>
                            setEditSubcategoryForm({ ...editSubcategoryForm, cost_type: value })
                          }
                        >
                          <SelectTrigger id={`subcategory-cost-${subcategory.id}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="fixed">Fixed</SelectItem>
                            <SelectItem value="variable">Variable</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">{subcategory.expense_name}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Cost Type: {subcategory.cost_type.charAt(0).toUpperCase() + subcategory.cost_type.slice(1)}
                      </p>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    {editingSubcategoryId === subcategory.id ? (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleSaveSubcategory(subcategory.id)}
                          disabled={saving}
                        >
                          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingSubcategoryId(null)
                            setEditSubcategoryForm({ expense_name: "", category: "", cost_type: "fixed" })
                          }}
                          disabled={saving}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEditSubcategory(subcategory)}
                          disabled={editingSubcategoryId !== null || saving}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteSubcategory(subcategory.id)}
                          disabled={editingSubcategoryId !== null || saving}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    )
  }

  // Show categories list
  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-start gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <FolderTree className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-foreground">USALI Categories</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Manage expense categories and subcategories for your property
            </p>
          </div>
          <Dialog 
            open={createCategoryOpen} 
            onOpenChange={(open) => {
              setCreateCategoryOpen(open)
              if (!open) {
                setError(null)
                setNewCategoryForm({ category: "", expense_name: "", cost_type: "fixed" })
              }
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Create Category
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Category</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                {error && (
                  <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm border border-destructive/20">
                    {error}
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="category-name">Category Name</Label>
                  <Input
                    id="category-name"
                    value={newCategoryForm.category}
                    onChange={(e) => {
                      setNewCategoryForm({ ...newCategoryForm, category: e.target.value })
                      setError(null) // Очищаем ошибку при изменении поля
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="first-subcategory">First Subcategory</Label>
                  <Input
                    id="first-subcategory"
                    value={newCategoryForm.expense_name}
                    onChange={(e) => {
                      setNewCategoryForm({ ...newCategoryForm, expense_name: e.target.value })
                      setError(null) // Очищаем ошибку при изменении поля
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category-cost-type">Cost Type</Label>
                  <Select
                    value={newCategoryForm.cost_type}
                    onValueChange={(value) => setNewCategoryForm({ ...newCategoryForm, cost_type: value })}
                  >
                    <SelectTrigger id="category-cost-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">Fixed</SelectItem>
                      <SelectItem value="variable">Variable</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end gap-2">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setCreateCategoryOpen(false)
                      setError(null)
                      setNewCategoryForm({ category: "", expense_name: "", cost_type: "fixed" })
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleCreateCategory}
                    disabled={saving || !newCategoryForm.category || !newCategoryForm.expense_name}
                  >
                    {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                    Create
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="space-y-3">
          {categories.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-muted-foreground">No categories. Create your first category.</p>
            </div>
          ) : (
            categories.map((category) => {
              const isHighlighted = highlightedCategory === category.category
              return (
                <div
                  key={category.category}
                  data-category-name={category.category}
                  className={`flex items-center justify-between p-4 rounded-lg border transition-all duration-500 cursor-pointer ${
                    isHighlighted
                      ? "border-primary bg-primary/10 shadow-lg shadow-primary/20 animate-pulse"
                      : "border-border bg-card hover:bg-muted/30"
                  }`}
                  onClick={() => handleCategoryClick(category.category)}
                >
                  <div className="flex items-center gap-4 flex-1">
                    <FolderTree className={`h-5 w-5 ${isHighlighted ? "text-primary" : "text-muted-foreground"}`} />
                    <div className="flex-1">
                      <p className={`text-sm font-medium ${isHighlighted ? "text-primary font-semibold" : "text-foreground"}`}>
                        {category.category}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {category.subcategories_count} subcategories
                      </p>
                    </div>
                  </div>
                  <ChevronRight className={`h-4 w-4 ${isHighlighted ? "text-primary" : "text-muted-foreground"}`} />
                </div>
              )
            })
          )}
        </div>
      </Card>
    </div>
  )
}
