"""
Central import of all ORM models.

Import this module to ensure all SQLAlchemy models are registered
and relationships can be resolved correctly.
"""

# Import all ORM models to register them with SQLAlchemy
from serving.user.adapters.orm import User
from serving.tenant.adapters.orm import Tenant, Participation, TenantFeature, TenantAIContext
from serving.invoice.adapters.orm import Invoice, InvoiceFile, InvoiceEvent, InvoiceLine
from serving.compute.adapters.orm import USALICategory, TenantUSALICategory, AccountingEntry, AccountingHistoricalData
from serving.contract.adapters.orm import Contract, ContractFile, ContractHistory, ContractInvoice

# This ensures all models are loaded and relationships are configured
__all__ = [
    "User",
    "Tenant",
    "Participation",
    "TenantFeature",
    "TenantAIContext",
    "Invoice",
    "InvoiceFile",
    "InvoiceEvent",
    "InvoiceLine",
    "USALICategory",
    "TenantUSALICategory",
    "AccountingEntry",
    "AccountingHistoricalData",
    "Contract",
    "ContractFile",
    "ContractHistory",
    "ContractInvoice",
]
