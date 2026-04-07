# Connecting to Profix Database via DBeaver

## Connection Details (Read-Only Access)

| Parameter | Value |
|-----------|-------|
| **Host** | `134.209.84.21` |
| **Port** | `5432` |
| **Database** | `profix` |
| **Username** | `readonly_user` |
| **Password** | `ReadOnly2024!@#` |

> ⚠️ This user has **read-only** permissions (SELECT only). INSERT, UPDATE, and DELETE operations are not allowed.

---

## Step-by-Step Guide

### Step 1: Create a New Connection

1. Open DBeaver
2. Click **Database** → **New Database Connection** (or use shortcut `Ctrl+Shift+N` / `Cmd+Shift+N` on Mac)
3. Select **PostgreSQL** from the list and click **Next**

### Step 2: Configure Connection Settings

On the **Main** tab, fill in the following fields:

| Field | Value |
|-------|-------|
| Host | `134.209.84.21` |
| Port | `5432` |
| Database | `profix` |
| Username | `readonly_user` |
| Password | `ReadOnly2024!@#` |

✅ Check **Save password** to avoid entering the password each time.

### Step 3: Test the Connection

1. Click the **Test Connection...** button in the bottom left corner
2. If prompted to download the PostgreSQL driver, click **Download**
3. Wait for the **"Connected"** message
4. Click **Finish**

---

## Database Schema Overview

The Profix database follows a multi-tenant architecture for hotel procurement and invoice management. Below is a complete description of all tables.

### Entity Relationship Diagram

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────┐
│   tenants   │────<│  participations  │>────│    users    │
└─────────────┘     └──────────────────┘     └─────────────┘
       │
       ├────────────< invoices >────────────< invoice_lines
       │                  │                        │
       │                  ├────< invoice_files     └──> tenant_usali_categories
       │                  └────< invoice_events
       │
       ├────────────< contracts >───────────< contract_invoices
       │                  │
       │                  ├────< contract_files
       │                  └────< contract_history
       │
       ├────────────< purchase_orders >─────< purchase_order_invoices
       │                  │
       │                  ├────< purchase_order_files
       │                  └────< purchase_order_history
       │
       ├────────────< tenant_usali_categories
       ├────────────< tenant_features
       ├────────────< tenant_ai_contexts
       └────────────< address_presets
```

---

## Table Descriptions

### Core Tables

#### `tenants`
**Purpose:** Represents organizations (hotels) in the multi-tenant system. Each tenant is an isolated workspace.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| name | varchar | Unique tenant name (hotel name) |
| is_active | boolean | Whether the tenant is active |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `users`
**Purpose:** System users who can access the platform. Users can belong to multiple tenants.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| email | varchar | Unique email address (login) |
| full_name | varchar | User's full name |
| hashed_password | varchar | Bcrypt-hashed password |
| is_active | boolean | Whether the user account is active |
| role | enum | Global role: `ADMIN`, `USER`, `UNDEFINED` |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `participations`
**Purpose:** Many-to-many relationship linking users to tenants with specific roles.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| tenant_id | integer | FK → tenants.id |
| user_id | integer | FK → users.id |
| role | enum | Tenant-level role: `OWNER`, `ADMIN`, `MANAGER`, `VIEWER` |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

---

### Invoice Management

#### `invoices`
**Purpose:** Stores supplier invoices uploaded for processing. Invoices go through AI-powered classification workflow.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| supplier_name | varchar | Name of the vendor/supplier |
| invoice_date | date | Date on the invoice |
| total_amount | numeric | Total invoice amount |
| vat_amount | numeric | VAT/tax amount |
| currency | varchar(3) | Currency code (default: EUR) |
| status | enum | `REVIEW`, `APPROVED`, `REJECTED`, `PROCESSING`, `FAILED` |
| usali_categories_summary | text[] | Array of USALI categories found in this invoice |
| classification_confidence | numeric | AI classification confidence (0.00-1.00) |
| ai_reasoning_summary | text | AI's explanation for classification |
| processing_attempts | integer | Number of AI processing attempts |
| uploaded_by | integer | FK → users.id (who uploaded) |
| tenant_id | integer | FK → tenants.id |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `invoice_lines`
**Purpose:** Individual line items from parsed invoices. Each line gets AI-classified into USALI categories.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| invoice_id | integer | FK → invoices.id |
| description | varchar | Line item description |
| quantity | numeric | Quantity ordered |
| unit_price | numeric | Price per unit |
| total_amount | numeric | Line total (qty × price - discount) |
| vat_rate | numeric | VAT percentage for this line |
| referencia | varchar | Product reference/SKU code |
| discount | numeric | Discount percentage |
| usali_category | varchar | USALI expense category name |
| expense_account | varchar | Accounting expense account |
| department | varchar | Department (F&B, Rooms, etc.) |
| tenant_usali_category_id | integer | FK → tenant_usali_categories.id |
| ai_confidence | numeric | AI classification confidence |
| ai_reasoning | text | AI's explanation for this classification |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `invoice_files`
**Purpose:** Stores files (PDF, images) attached to invoices.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| invoice_id | integer | FK → invoices.id |
| file_url | text | MinIO object storage URL |
| file_type | enum | `PDF`, `IMAGE`, `OTHER` |
| source | enum | `UPLOAD`, `EMAIL`, `API` |
| ocr_text | text | Extracted text from OCR |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `invoice_events`
**Purpose:** Audit log of all actions performed on invoices.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| invoice_id | integer | FK → invoices.id |
| event_type | enum | `CREATED`, `UPDATED`, `STATUS_CHANGED`, `APPROVED`, `REJECTED`, etc. |
| user_id | integer | FK → users.id (who performed action) |
| description | text | Human-readable description |
| event_metadata | json | Additional event data |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

---

### Contract Management

#### `contracts`
**Purpose:** Vendor contracts with recurring billing. Used to match incoming invoices against expected payments.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| vendor | varchar | Vendor/supplier name |
| tax_id | varchar | Vendor's tax identification number |
| billing_frequency | enum | `MONTHLY`, `QUARTERLY`, `YEARLY`, `ONE_TIME` |
| amount | numeric | Contract amount per billing period |
| contract_term | varchar | Term description |
| contract_description | text | Detailed contract description |
| contract_start_date | date | Contract start date |
| contract_end_date | date | Contract end date |
| department | varchar | Responsible department |
| tax_rate | numeric | Tax rate percentage |
| tax_treatment | varchar | Tax handling method |
| payment_terms | varchar | Payment terms (Net 30, etc.) |
| contact_name | varchar | Vendor contact person |
| contact_email | varchar | Vendor contact email |
| vendor_address | text | Full vendor address |
| status | enum | `PENDING_FOR_APPROVAL`, `APPROVED`, `REJECTED`, `EXPIRED` |
| tenant_id | integer | FK → tenants.id |
| created_by | integer | FK → users.id |
| updated_by | integer | FK → users.id |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `contract_files`
**Purpose:** PDF files attached to contracts.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| contract_id | integer | FK → contracts.id |
| file_url | text | MinIO object storage URL |
| file_type | enum | `PDF`, `IMAGE`, `OTHER` |
| source | enum | `UPLOAD`, `EMAIL`, `API` |
| ocr_text | text | Extracted text from OCR |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `contract_history`
**Purpose:** Audit log of contract status changes.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| contract_id | integer | FK → contracts.id |
| old_status | enum | Previous status |
| new_status | enum | New status |
| user_id | integer | FK → users.id |
| comment | text | Change comment/reason |
| update_date | timestamp | When the change occurred |

#### `contract_invoices`
**Purpose:** Links contracts to their matched invoices (3-way matching).

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| contract_id | integer | FK → contracts.id |
| invoice_id | integer | FK → invoices.id |
| match_percentage | numeric | How well the invoice matches the contract (%) |
| linked_date | timestamp | When the link was created |

---

### Purchase Order Management

#### `purchase_orders`
**Purpose:** Purchase orders created for procurement. Used for 3-way matching (PO → Invoice → Contract).

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| po_number | varchar | Unique PO number (within tenant) |
| sn_number | varchar | Serial/reference number |
| order_date | date | Order date |
| total_amount | numeric | Total PO amount |
| currency | varchar(3) | Currency code (default: EUR) |
| items | jsonb | JSON array of line items |
| notes | text | Additional notes |
| status | enum | `DRAFT`, `PENDING`, `APPROVED`, `SENT`, `RECEIVED`, `CLOSED` |
| category | varchar | Order category |
| tenant_id | integer | FK → tenants.id |
| created_by | integer | FK → users.id |
| ship_to_* | varchar | Delivery address fields |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `purchase_order_files`
**Purpose:** Files attached to purchase orders.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| purchase_order_id | integer | FK → purchase_orders.id |
| file_url | varchar | MinIO object storage URL |
| file_type | varchar | File type |
| source | varchar | How file was added |
| ocr_text | text | Extracted text from OCR |
| uploaded_date | timestamp | When file was uploaded |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `purchase_order_history`
**Purpose:** Audit log of PO status changes.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| purchase_order_id | integer | FK → purchase_orders.id |
| old_status | enum | Previous status |
| new_status | enum | New status |
| user_id | integer | FK → users.id |
| user_name | varchar | User name (denormalized for history) |
| comment | text | Change comment |
| update_date | timestamp | When the change occurred |

#### `purchase_order_invoices`
**Purpose:** Links purchase orders to matched invoices (3-way matching).

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| purchase_order_id | integer | FK → purchase_orders.id |
| invoice_id | integer | FK → invoices.id |
| match_percentage | numeric | How well the invoice matches the PO (%) |
| linked_date | timestamp | When the link was created |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `address_presets`
**Purpose:** Saved delivery addresses for quick PO creation.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| tenant_id | integer | FK → tenants.id |
| name | varchar | Preset name |
| street_address | varchar | Street address |
| city | varchar | City |
| state | varchar | State/province |
| postal_code | varchar | Postal/ZIP code |
| country | varchar | Country |
| contact_name | varchar | Contact person |
| contact_phone | varchar | Contact phone |
| department | varchar | Department |
| is_default | boolean | Whether this is the default address |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

---

### USALI Categories & Accounting

#### `usali_categories`
**Purpose:** Global USALI (Uniform System of Accounts for the Lodging Industry) expense categories. System-wide reference data.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| expense_name | varchar | Unique expense name |
| category | varchar | Parent category (Food, Beverage, etc.) |
| cost_type | enum | `FIXED`, `VARIABLE` |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `tenant_usali_categories`
**Purpose:** Tenant-specific USALI categories. Hotels can customize expense categories for their needs.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| expense_name | varchar | Expense name |
| category | varchar | Parent category |
| cost_type | varchar | `FIXED`, `VARIABLE` |
| tenant_id | integer | FK → tenants.id |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `accounting_entries`
**Purpose:** Individual accounting entries for expense tracking and P&L reporting.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| date | timestamp | Entry date |
| entry_type | enum | `DEBIT`, `CREDIT` |
| amount | numeric | Entry amount |
| account_id | integer | Account number |
| usali_classification_id | integer | FK → usali_categories.id |
| tenant_usali_category_id | integer | FK → tenant_usali_categories.id |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `accounting_historical_data`
**Purpose:** Historical P&L data imported from Excel/PMS for budget comparison and forecasting.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| year | integer | Year |
| month | integer | Month (1-12) |
| period | integer | Accounting period |
| scenario | varchar | `ACTUAL`, `BUDGET`, `FORECAST` |
| entity | varchar | Business entity code |
| currency_code | varchar(3) | Currency |
| account_crossing | varchar | Account crossing code |
| amount | numeric | Amount |
| account_id | integer | Account ID |
| account_name | varchar | Account name (= expense_name) |
| period_date | timestamp | Period date for aggregation |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

---

### Tenant Configuration

#### `tenant_features`
**Purpose:** Feature flags for enabling/disabling functionality per tenant.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| tenant_id | integer | FK → tenants.id |
| feature_name | varchar | Feature identifier |
| is_enabled | boolean | Whether feature is enabled |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

#### `tenant_ai_contexts`
**Purpose:** AI personalization context for each tenant. Stores learned patterns, rules, and few-shot examples for Gemini AI.

| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| tenant_id | integer | FK → tenants.id (unique) |
| custom_instructions | text | Custom AI prompts |
| category_rules | json | Mapping rules: `{"coffee beans": 1234}` |
| known_vendors | json | Vendor-specific rules |
| learned_patterns | json | Patterns learned from user corrections |
| few_shot_examples | json | Example classifications for few-shot learning |
| gemini_cache_id | varchar | Gemini context cache ID |
| gemini_cache_expires_at | timestamp | Cache expiration time |
| context_version | integer | Version (incremented on changes) |
| total_invoices_processed | integer | Counter for processed invoices |
| total_corrections_learned | integer | Counter for learned corrections |
| created_at | timestamp | Record creation timestamp |
| updated_at | timestamp | Last update timestamp |

---

### System Tables

#### `alembic_version`
**Purpose:** Database migration version tracking (used by Alembic).

| Column | Type | Description |
|--------|------|-------------|
| version_num | varchar | Current migration version hash |

---

## Useful Queries

### List All Tables
```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
```

### Row Count for All Tables
```sql
SELECT 
    schemaname,
    relname as table_name,
    n_live_tup as row_count
FROM pg_stat_user_tables
ORDER BY n_live_tup DESC;
```

### Invoice Statistics by Status
```sql
SELECT 
    status,
    COUNT(*) as count,
    SUM(total_amount) as total
FROM invoices
GROUP BY status
ORDER BY count DESC;
```

### Invoices with Lines by Tenant
```sql
SELECT 
    t.name as tenant,
    COUNT(DISTINCT i.id) as invoices,
    COUNT(il.id) as lines
FROM tenants t
LEFT JOIN invoices i ON t.id = i.tenant_id
LEFT JOIN invoice_lines il ON i.id = il.invoice_id
GROUP BY t.name;
```

### Top USALI Categories
```sql
SELECT 
    usali_category,
    COUNT(*) as usage_count,
    SUM(total_amount) as total_amount
FROM invoice_lines
WHERE usali_category IS NOT NULL
GROUP BY usali_category
ORDER BY usage_count DESC
LIMIT 20;
```

---

## Troubleshooting

### Error: "Connection refused"
- Verify that the server `134.209.84.21` is reachable (try `ping 134.209.84.21`)
- Check that port 5432 is open in the firewall

### Error: "Password authentication failed"
- Double-check the password: `ReadOnly2024!@#`
- Ensure the user `readonly_user` exists in the database

### Error: "Permission denied"
- This user has read-only access
- For write operations, use the `backend` user (requires admin permissions)
