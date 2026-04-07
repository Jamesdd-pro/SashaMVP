"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Edit2, Trash2, Save, X, Loader2 } from "lucide-react"
import {
	getInvoiceLines,
	createInvoiceLine,
	updateInvoiceLine,
	deleteInvoiceLine,
	getInvoice,
	type InvoiceLineResponse,
	type CreateInvoiceLineRequest,
	type UpdateInvoiceLineRequest,
} from "@/lib/api"
import { CategorySelector } from "@/components/category-selector"

interface InvoiceLinesProps {
	invoiceId: string
}

// Функция для округления денежных значений до 2 знаков после запятой
function roundCurrency(value: number): number {
	return Math.round(value * 100) / 100
}

// Функция для округления процентных расчетов до 3 знаков после запятой
function roundPercentage(value: number): number {
	return Math.round(value * 1000) / 1000
}

function formatCurrency(amount: number, currency: string = "EUR") {
	const roundedAmount = roundCurrency(amount)
	return new Intl.NumberFormat("en-US", {
		style: "currency",
		currency: currency,
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(roundedAmount)
}

export function InvoiceLines({ invoiceId }: InvoiceLinesProps) {
	const [lines, setLines] = useState<InvoiceLineResponse[]>([])
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState<string | null>(null)
	const [editingLineId, setEditingLineId] = useState<number | null>(null)
	const [isAdding, setIsAdding] = useState(false)
	const [saving, setSaving] = useState(false)
	const [deletingLineId, setDeletingLineId] = useState<number | null>(null)
	const [tenantId, setTenantId] = useState<number | null>(null)

	const [formData, setFormData] = useState<CreateInvoiceLineRequest & { tenant_usali_category_category?: string | null }>({
		description: "",
		quantity: 1,
		unit_price: 0,
		total_amount: undefined,
		vat_rate: null,
		referencia: null,
		discount: null,
		usali_category: null,
		expense_account: null,
		department: null,
		tenant_usali_category_id: null,
		tenant_usali_category_category: null,
	})

	const loadLines = async () => {
		try {
			setLoading(true)
			setError(null)
			const data = await getInvoiceLines(Number(invoiceId))
			setLines(data)
		} catch (err) {
			console.error("Error loading invoice lines:", err)
			setError(err instanceof Error ? err.message : "Ошибка при загрузке строк")
		} finally {
			setLoading(false)
		}
	}

	useEffect(() => {
		async function loadInvoiceData() {
			if (!invoiceId) return
			try {
				const invoice = await getInvoice(Number(invoiceId))
				setTenantId(invoice.tenant_id)
			} catch (err) {
				console.error("Error loading invoice:", err)
			}
		}
		loadInvoiceData()
	}, [invoiceId])

	useEffect(() => {
		if (invoiceId) {
			loadLines()
		}
	}, [invoiceId])

	const handleAdd = () => {
		setIsAdding(true)
		setFormData({
			description: "",
			quantity: 1,
			unit_price: 0,
			total_amount: undefined,
			vat_rate: null,
			referencia: null,
			discount: null,
			usali_category: null,
			expense_account: null,
			department: null,
			tenant_usali_category_id: null,
		})
	}

	const handleCancel = () => {
		setIsAdding(false)
		setEditingLineId(null)
		setFormData({
			description: "",
			quantity: 1,
			unit_price: 0,
			total_amount: undefined,
			vat_rate: null,
			referencia: null,
			discount: null,
			usali_category: null,
			expense_account: null,
			department: null,
		})
	}

	const handleSave = async () => {
		try {
			setSaving(true)
			setError(null)

			if (isAdding) {
				// Создаем новую строку
				const newLine = await createInvoiceLine(Number(invoiceId), formData)
				// Перезагружаем список строк для получения актуальных данных
				await loadLines()
				setIsAdding(false)
				// Отправляем событие для обновления истории
				window.dispatchEvent(new CustomEvent("invoiceHistoryUpdated", { detail: { invoiceId: Number(invoiceId) } }))
			} else if (editingLineId) {
				// Обновляем существующую строку
				const updateRequest: UpdateInvoiceLineRequest = {
					id: editingLineId,
					description: formData.description,
					quantity: formData.quantity ?? 1,
					unit_price: formData.unit_price,
					total_amount: formData.total_amount,
					vat_rate: formData.vat_rate,
					referencia: formData.referencia,
					discount: formData.discount,
					usali_category: formData.usali_category,
					expense_account: formData.expense_account,
					department: formData.department,
					tenant_usali_category_id: formData.tenant_usali_category_id,
					ai_confidence: formData.ai_confidence,
					ai_reasoning: formData.ai_reasoning,
				}
				await updateInvoiceLine(Number(invoiceId), editingLineId, updateRequest)
				// Перезагружаем список строк для получения актуальных данных
				await loadLines()
				setEditingLineId(null)
				// Отправляем событие для обновления истории
				window.dispatchEvent(new CustomEvent("invoiceHistoryUpdated", { detail: { invoiceId: Number(invoiceId) } }))
			}

		setFormData({
			description: "",
			quantity: 1,
			unit_price: 0,
			total_amount: undefined,
			vat_rate: null,
			usali_category: null,
			expense_account: null,
			department: null,
			tenant_usali_category_id: null,
		})
		} catch (err) {
			console.error("Error saving invoice line:", err)
			setError(err instanceof Error ? err.message : "Ошибка при сохранении строки")
		} finally {
			setSaving(false)
		}
	}

	const handleEdit = (line: InvoiceLineResponse) => {
		setEditingLineId(line.id)
		setIsAdding(false)
		setFormData({
			description: line.description,
			quantity: line.quantity,
			unit_price: line.unit_price,
			total_amount: line.total_amount,
			vat_rate: line.vat_rate,
			referencia: line.referencia,
			discount: line.discount,
			usali_category: line.usali_category,
			expense_account: line.expense_account,
			department: line.department,
			tenant_usali_category_id: line.tenant_usali_category_id,
			tenant_usali_category_category: line.tenant_usali_category_category,
		})
	}

	const handleDelete = async (lineId: number) => {
		if (!confirm("Вы уверены, что хотите удалить эту строку?")) {
			return
		}

		try {
			setDeletingLineId(lineId)
			setError(null)
			await deleteInvoiceLine(Number(invoiceId), lineId)
			// Перезагружаем список строк для получения актуальных данных
			await loadLines()
			// Отправляем событие для обновления истории
			window.dispatchEvent(new CustomEvent("invoiceHistoryUpdated", { detail: { invoiceId: Number(invoiceId) } }))
		} catch (err) {
			console.error("Error deleting invoice line:", err)
			setError(err instanceof Error ? err.message : "Ошибка при удалении строки")
		} finally {
			setDeletingLineId(null)
		}
	}

	const calculateTotal = () => {
		if (formData.quantity && formData.unit_price) {
			return roundCurrency(formData.quantity * formData.unit_price)
		}
		return 0
	}

	const calculateValor = (totalAmount: number, discount: number | null) => {
		if (discount && discount > 0) {
			// Сначала округляем процентный расчет до 3 знаков
			const valorWithDiscount = roundPercentage(totalAmount * (1 - discount / 100))
			// Затем округляем до 2 знаков для отображения валюты
			return roundCurrency(valorWithDiscount)
		}
		return roundCurrency(totalAmount)
	}

	if (loading) {
		return (
			<Card className="p-6">
				<div className="mb-6">
					<h2 className="text-lg font-semibold text-foreground">Invoice Lines</h2>
					<p className="text-sm text-muted-foreground mt-1">Positions in the invoice</p>
				</div>
				<div className="flex items-center justify-center py-8">
					<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
				</div>
			</Card>
		)
	}

	if (error && !loading) {
		return (
			<Card className="p-6">
				<div className="mb-6">
					<h2 className="text-lg font-semibold text-foreground">Invoice Lines</h2>
					<p className="text-sm text-muted-foreground mt-1">Positions in the invoice</p>
				</div>
				<div className="text-center py-8">
					<p className="text-destructive">{error}</p>
				</div>
			</Card>
		)
	}

	return (
		<Card className="p-6">
			<div className="mb-6 flex items-center justify-between">
				<div>
					<h2 className="text-lg font-semibold text-foreground">Invoice Lines</h2>
					<p className="text-sm text-muted-foreground mt-1">Positions in the invoice</p>
				</div>
				{!isAdding && !editingLineId && (
					<Button onClick={handleAdd} size="sm">
						<Plus className="h-4 w-4 mr-2" />
						Add Line
					</Button>
				)}
			</div>

			{isAdding && (
				<div className="mb-6 p-4 border rounded-lg space-y-4">
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label htmlFor="referencia">SKU (Referencia)</Label>
							<Input
								id="referencia"
								value={formData.referencia || ""}
								onChange={(e) => setFormData({ ...formData, referencia: e.target.value || null })}
								placeholder="Product code"
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="description">Description</Label>
							<Input
								id="description"
								value={formData.description}
								onChange={(e) => setFormData({ ...formData, description: e.target.value })}
								placeholder="Item description"
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="quantity">Quantity</Label>
							<Input
								id="quantity"
								type="number"
								step="0.01"
								value={formData.quantity}
								onChange={(e) => {
									const qty = parseFloat(e.target.value) || 0
									setFormData({
										...formData,
										quantity: qty,
										total_amount: roundCurrency(qty * formData.unit_price),
									})
								}}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="unit_price">Unit Price</Label>
							<Input
								id="unit_price"
								type="number"
								step="0.01"
								value={formData.unit_price}
								onChange={(e) => {
									const price = parseFloat(e.target.value) || 0
									setFormData({
										...formData,
										unit_price: price,
										total_amount: roundCurrency(formData.quantity! * price),
									})
								}}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="discount">Discount (%)</Label>
							<Input
								id="discount"
								type="number"
								step="0.01"
								value={formData.discount || ""}
								onChange={(e) => setFormData({ ...formData, discount: e.target.value ? parseFloat(e.target.value) : null })}
								placeholder="0.00"
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="valor">Valor (with discount)</Label>
							<Input
								id="valor"
								type="number"
								step="0.01"
								value={calculateValor(formData.total_amount || calculateTotal(), formData.discount ?? null).toFixed(2)}
								readOnly
								className="bg-muted"
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="vat_rate">VAT Rate (%)</Label>
							<Input
								id="vat_rate"
								type="number"
								step="0.01"
								value={formData.vat_rate || ""}
								onChange={(e) => setFormData({ ...formData, vat_rate: e.target.value ? parseFloat(e.target.value) : null })}
								placeholder="0.00"
							/>
						</div>
						{tenantId && (
							<div className="space-y-2 col-span-2">
								<CategorySelector
									tenantId={tenantId}
									value={formData.tenant_usali_category_id || null}
									onChange={(categoryId) => setFormData({ ...formData, tenant_usali_category_id: categoryId })}
									disabled={saving}
								/>
							</div>
						)}
					</div>
					<div className="flex justify-end gap-2">
						<Button variant="outline" onClick={handleCancel} disabled={saving}>
							<X className="h-4 w-4 mr-2" />
							Cancel
						</Button>
						<Button onClick={handleSave} disabled={saving || !formData.description || !formData.unit_price}>
							{saving ? (
								<>
									<Loader2 className="h-4 w-4 mr-2 animate-spin" />
									Saving...
								</>
							) : (
								<>
									<Save className="h-4 w-4 mr-2" />
									Save
								</>
							)}
						</Button>
					</div>
				</div>
			)}

			{error && <div className="mb-4 text-sm text-destructive">{error}</div>}

			{lines.length === 0 && !isAdding && !editingLineId ? (
				<div className="text-center py-8">
					<p className="text-sm text-muted-foreground">No lines found. Click "Add Line" to add a position.</p>
				</div>
			) : (
				<div className="overflow-x-auto">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>SKU</TableHead>
								<TableHead>Description</TableHead>
								<TableHead className="text-right">Quantity</TableHead>
								<TableHead className="text-right">Unit Price</TableHead>
								<TableHead className="text-right">Discount (%)</TableHead>
								<TableHead className="text-right">Valor</TableHead>
								<TableHead className="text-right">VAT Rate</TableHead>
								<TableHead>Category</TableHead>
								<TableHead className="text-right">Actions</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{lines.map((line) => (
								<TableRow key={line.id}>
									{editingLineId === line.id ? (
										<>
											<TableCell colSpan={9}>
												<div className="p-4 border rounded-lg space-y-4">
													<div className="grid grid-cols-2 gap-4">
														<div className="space-y-2">
															<Label htmlFor={`edit-referencia-${line.id}`}>SKU (Referencia)</Label>
															<Input
																id={`edit-referencia-${line.id}`}
																value={formData.referencia || ""}
																onChange={(e) => setFormData({ ...formData, referencia: e.target.value || null })}
																placeholder="Product code"
															/>
														</div>
														<div className="space-y-2">
															<Label htmlFor={`edit-description-${line.id}`}>Description</Label>
															<Input
																id={`edit-description-${line.id}`}
																value={formData.description}
																onChange={(e) => setFormData({ ...formData, description: e.target.value })}
															/>
														</div>
														<div className="space-y-2">
															<Label htmlFor={`edit-quantity-${line.id}`}>Quantity</Label>
															<Input
																id={`edit-quantity-${line.id}`}
																type="number"
																step="0.01"
																value={formData.quantity}
																onChange={(e) => {
																	const qty = parseFloat(e.target.value) || 0
																	setFormData({
																		...formData,
																		quantity: qty,
																		total_amount: roundCurrency(qty * formData.unit_price),
																	})
																}}
															/>
														</div>
														<div className="space-y-2">
															<Label htmlFor={`edit-unit_price-${line.id}`}>Unit Price</Label>
															<Input
																id={`edit-unit_price-${line.id}`}
																type="number"
																step="0.01"
																value={formData.unit_price}
																onChange={(e) => {
																	const price = parseFloat(e.target.value) || 0
																	setFormData({
																		...formData,
																		unit_price: price,
																		total_amount: roundCurrency(formData.quantity! * price),
																	})
																}}
															/>
														</div>
														<div className="space-y-2">
															<Label htmlFor={`edit-discount-${line.id}`}>Discount (%)</Label>
															<Input
																id={`edit-discount-${line.id}`}
																type="number"
																step="0.01"
																value={formData.discount || ""}
																onChange={(e) => setFormData({ ...formData, discount: e.target.value ? parseFloat(e.target.value) : null })}
																placeholder="0.00"
															/>
														</div>
														<div className="space-y-2">
															<Label htmlFor={`edit-valor-${line.id}`}>Valor (with discount)</Label>
															<Input
																id={`edit-valor-${line.id}`}
																type="number"
																step="0.01"
																value={calculateValor(formData.total_amount || calculateTotal(), formData.discount ?? null).toFixed(2)}
																readOnly
																className="bg-muted"
															/>
														</div>
														<div className="space-y-2">
															<Label htmlFor={`edit-vat_rate-${line.id}`}>VAT Rate (%)</Label>
															<Input
																id={`edit-vat_rate-${line.id}`}
																type="number"
																step="0.01"
																value={formData.vat_rate || ""}
																onChange={(e) => setFormData({ ...formData, vat_rate: e.target.value ? parseFloat(e.target.value) : null })}
															/>
														</div>
								{tenantId && (
									<div className="space-y-2 col-span-2">
										<CategorySelector
											tenantId={tenantId}
											value={formData.tenant_usali_category_id || null}
											initialCategoryName={formData.tenant_usali_category_category}
											onChange={(categoryId) => setFormData({ ...formData, tenant_usali_category_id: categoryId })}
											disabled={saving}
										/>
									</div>
								)}
							</div>
							<div className="flex justify-end gap-2">
								<Button variant="outline" onClick={handleCancel} disabled={saving}>
									<X className="h-4 w-4 mr-2" />
									Cancel
								</Button>
								<Button onClick={handleSave} disabled={saving || !formData.description || !formData.unit_price}>
									{saving ? (
										<>
											<Loader2 className="h-4 w-4 mr-2 animate-spin" />
											Saving...
										</>
									) : (
										<>
											<Save className="h-4 w-4 mr-2" />
											Save
										</>
									)}
								</Button>
							</div>
						</div>
					</TableCell>
										</>
									) : (
										<>
											<TableCell>{line.referencia || "-"}</TableCell>
											<TableCell className="font-medium">{line.description}</TableCell>
											<TableCell className="text-right">{line.quantity}</TableCell>
											<TableCell className="text-right">{formatCurrency(line.unit_price)}</TableCell>
											<TableCell className="text-right">{line.discount ? `${line.discount}%` : "-"}</TableCell>
											<TableCell className="text-right font-medium">{formatCurrency(calculateValor(line.total_amount, line.discount))}</TableCell>
											<TableCell className="text-right">{line.vat_rate ? `${line.vat_rate}%` : "-"}</TableCell>
											<TableCell>
												{line.tenant_usali_category_name
													? `${line.tenant_usali_category_category || ""} - ${line.tenant_usali_category_name}`
													: line.usali_category || "-"}
											</TableCell>
											<TableCell className="text-right">
												<div className="flex justify-end gap-2">
													<Button variant="ghost" size="sm" onClick={() => handleEdit(line)}>
														<Edit2 className="h-4 w-4" />
													</Button>
													<Button
														variant="ghost"
														size="sm"
														onClick={() => handleDelete(line.id)}
														disabled={deletingLineId === line.id}
													>
														{deletingLineId === line.id ? (
															<Loader2 className="h-4 w-4 animate-spin" />
														) : (
															<Trash2 className="h-4 w-4 text-destructive" />
														)}
													</Button>
												</div>
											</TableCell>
										</>
									)}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}
		</Card>
	)
}

