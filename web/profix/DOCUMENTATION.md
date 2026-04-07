# Profix Hotel Invoice Intelligence Platform - Complete Documentation

## Table of Contents
1. [Platform Overview](#platform-overview)
2. [Authentication & Onboarding](#authentication--onboarding)
3. [Dashboard](#dashboard)
4. [Invoice Management](#invoice-management)
5. [Finance Module](#finance-module)
6. [Operations Module](#operations-module)
7. [Settings & Configuration](#settings--configuration)
8. [AI & Automation Features](#ai--automation-features)
9. [Technical Architecture](#technical-architecture)

---

## Platform Overview

**Profix** is an AI-powered Hotel Invoice Intelligence Platform designed specifically for the hospitality industry. It automates invoice processing, provides USALI-compliant financial reporting, and delivers actionable insights for hotel operations and finance teams.

### Key Value Propositions
- **AI-Powered Invoice Verification**: Automatically extracts, classifies, and verifies invoice data using advanced AI
- **USALI Compliance**: Full adherence to Uniform System of Accounts for the Lodging Industry standards
- **Financial Forecasting**: 3, 6, and 12-month projections based on historical data and occupancy patterns
- **Operational Insights**: Detailed cost analysis for Labor, Utilities, and Procurement
- **Multi-Hotel Management**: Manage multiple properties from a single dashboard

### Target Users
- Hotel Finance Managers
- Controllers
- General Managers
- Operations Managers
- Accounting Teams

---

## Authentication & Onboarding

### 1. Sign-Up Page (`/signup`)

**Purpose**: First point of entry for new users to create an account.

**Features**:
- Split-screen design with branded left panel
- Profix white logo on deep green background (#0B3D2E)
- Key benefits showcase:
  - AI-Powered Invoice Verification
  - USALI Compliance
  - Financial Forecasting & Insights
- Registration form fields:
  - Full Name
  - Work Email
  - Hotel Name
  - Phone Number
  - Password (with strength indicator)
  - Terms & Conditions checkbox
- Link to login page for existing users
- Decorative circular patterns for visual appeal

**User Flow**: Sign up → Onboarding → Dashboard

### 2. Login Page (`/login`)

**Purpose**: Authentication for returning users.

**Features**:
- Consistent branding with signup page
- Login form fields:
  - Email
  - Password
  - "Remember me" checkbox
- "Forgot password?" link
- Link to signup page for new users
- Same split-screen design as signup

**User Flow**: Login → Dashboard (direct access)

### 3. Onboarding Page (`/onboarding`)

**Purpose**: Guide new users through initial invoice upload to populate the platform.

**Features**:
- Welcome message with user's hotel name
- Progress indicator (Step 1 of 1)
- Drag-and-drop invoice upload area
  - Supports PDF, PNG, JPG formats
  - Visual feedback on drag-over
  - File size and format validation
- Uploaded files list with:
  - File name
  - File size
  - Remove option
- Platform benefits cards:
  - AI-Powered Processing
  - USALI Compliance
  - Instant Insights
- Action buttons:
  - "Continue to Dashboard" (primary)
  - "Skip for Now" (secondary)

**User Flow**: Upload invoices → Continue to Dashboard

---

## Dashboard

### Main Dashboard (`/dashboard`)

**Purpose**: Central hub providing a comprehensive overview of hotel financial health and invoice processing status.

**Features**:

#### 1. Header Section
- Hotel selector dropdown (multi-property support)
  - Grand Plaza Hotel
  - Ocean View Resort
  - Mountain Lodge
  - City Center Inn
- Month/date range selector
- "Upload Invoice" button (quick access)
- User profile menu

#### 2. Key Performance Indicators (7 Animated Cards)

**Financial Metrics**:
1. **GOPPAR** (Gross Operating Profit Per Available Room)
   - Current value: $89.50
   - Comparison: +12.3% vs forecast
   - Icon: Trending Up
   - Color: Primary (green)

2. **Total Profit**
   - Current value: $284,500
   - Comparison: +8.2% vs last month
   - Icon: Dollar Sign
   - Color: Success (green)

3. **Total Costs**
   - Current value: $156,800
   - Comparison: 62% of revenue
   - Icon: Receipt
   - Color: Warning (amber)

**Invoice Processing Metrics**:
4. **Total Invoices**
   - Current value: 248
   - Comparison: +12 this month
   - Icon: File Text
   - Color: Primary

5. **Verified Invoices**
   - Current value: 186
   - Comparison: 75% completion
   - Icon: Check Circle
   - Color: Success

6. **Invoices Pending Review**
   - Current value: 42
   - Comparison: 17% of total
   - Icon: Clock
   - Color: Warning

7. **Invoices Needing Attention**
   - Current value: 20
   - Comparison: Low confidence
   - Icon: Alert Circle
   - Color: Destructive (red)

#### 3. Visual Features
- Animated counter effects on page load
- Staggered fade-in animations
- Hover effects on cards
- Responsive grid layout (1-4 columns based on screen size)

---

## Invoice Management

### 1. Invoice List Page (`/invoices`)

**Purpose**: Comprehensive view and management of all invoices.

**Features**:

#### Header Section
- Page title and description
- "Upload Invoice" button
- Quick stats summary

#### Filter Panel
- **Status Filter**:
  - All Invoices
  - Verified
  - Pending Review
  - Needs Attention
  - Rejected
- **Date Range Filter**:
  - Custom date picker
  - Preset ranges (This Month, Last Month, Last Quarter)
- **Category Filter**:
  - All Categories
  - Rooms
  - Food & Beverage
  - Housekeeping
  - Maintenance
  - Utilities
  - Labor
  - Marketing
  - Administrative
- **Supplier Filter**:
  - Search and select suppliers
  - Multi-select capability
- **Amount Range Filter**:
  - Min and Max amount inputs
  - Currency formatting
- **Search Bar**:
  - Search by invoice number, supplier, or description

#### Invoice Table
**Columns**:
1. **Invoice #**: Unique identifier with link to detail page
2. **Supplier**: Vendor name
3. **Date**: Invoice date (formatted)
4. **Amount**: Total amount with currency
5. **Category**: 
   - Single category display
   - "Multiple Categories" indicator for split invoices
   - Tooltip showing breakdown for splits
6. **Status**: 
   - Verified (green badge)
   - Pending Review (yellow badge)
   - Needs Attention (red badge)
   - Rejected (gray badge)
7. **Confidence**: AI confidence score (0-100%)
8. **Actions**: 
   - View details
   - Edit
   - Download
   - Delete

**Table Features**:
- Sortable columns
- Pagination (10, 25, 50, 100 items per page)
- Row selection for bulk actions
- Hover effects
- Responsive design (stacks on mobile)

#### Bulk Actions
- Verify selected
- Mark for review
- Export selected
- Delete selected

### 2. Invoice Detail Page (`/invoices/[id]`)

**Purpose**: Detailed view and editing of individual invoices.

**Layout**: Two-column layout (responsive)

#### Left Column

**Invoice Preview Card**:
- PDF/Image viewer
- Zoom controls (+/-)
- Download button
- Full-screen mode
- Page navigation (for multi-page invoices)

**Invoice History Card**:
- Timeline of all changes
- User who made changes
- Timestamp
- Action type (Created, Verified, Edited, etc.)
- Previous and new values for edits

#### Right Column

**Invoice Data Card**:
- **Basic Information**:
  - Invoice Number
  - Supplier Name
  - Invoice Date
  - Due Date
  - Payment Terms
- **Financial Details**:
  - Subtotal
  - Tax Amount
  - Tax Rate
  - Total Amount
  - Currency
- **USALI Classification**:
  - Primary Category
  - Subcategory
  - Department
  - Cost Center
- **Category Split** (if applicable):
  - Multiple category allocation
  - Percentage distribution
  - Amount per category
  - Subcategory for each split
- **Line Items Table**:
  - Description
  - Quantity
  - Unit Price
  - Amount
  - Category assignment
- **Notes Section**:
  - Internal notes
  - Supplier notes
  - Payment instructions
- **Edit Mode**:
  - Toggle edit button
  - Inline editing of all fields
  - Save/Cancel actions
  - Validation feedback

**AI Reasoning Card**:
- **Confidence Score**: Overall AI confidence (0-100%)
- **Classification Reasoning**:
  - Why this category was chosen
  - Key factors considered
  - Alternative categories considered
- **Data Extraction Confidence**:
  - Per-field confidence scores
  - Supplier: 98%
  - Amount: 95%
  - Date: 92%
  - Category: 87%
- **Flags & Warnings**:
  - Duplicate invoice detection
  - Unusual amount warnings
  - Missing information alerts
  - Supplier validation issues
- **Suggested Actions**:
  - Recommendations for review
  - Correction suggestions

#### Action Buttons
- **Verify**: Mark invoice as verified
- **Request Review**: Flag for human review
- **Reject**: Reject invoice with reason
- **Edit**: Enter edit mode
- **Download**: Download original file
- **Delete**: Remove invoice (with confirmation)

---

## Finance Module

### Finance Hub (`/finance`)

**Purpose**: Gateway to all financial analysis tools.

**Features**:
- Three main sections with preview cards:
  1. P&L (Profit & Loss Statement)
  2. Cashflow (Liquidity Analysis)
  3. Forecast (Future Projections)
- Each card shows:
  - Icon and title
  - Description
  - Key metrics preview
  - Hover animation
  - Click to navigate

### 1. Profit & Loss Statement (`/finance/pl`)

**Purpose**: USALI-formatted P&L with budget variance analysis.

**Features**:

#### Header
- Title: "Profit & Loss"
- Description: "USALI-formatted P&L statement with actual vs. budget variance analysis"
- Date range selector
- Export options (PDF, Excel, CSV)

#### P&L Table Structure

**Revenue Section**:
- **Rooms Revenue**
  - Actual amount
  - Budget amount
  - Variance ($)
  - Variance (%)
  - Color-coded performance
- **Food & Beverage Revenue**
- **Other Operated Departments**
- **Miscellaneous Income**
- **Total Operating Revenue** (subtotal)

**Departmental Expenses**:
- **Rooms Expenses**
  - Payroll & Related
  - Other Expenses
- **Food & Beverage Expenses**
  - Cost of Sales
  - Payroll & Related
  - Other Expenses
- **Other Departmental Expenses**
- **Total Departmental Expenses** (subtotal)

**Gross Operating Profit (GOP)**:
- Calculated: Revenue - Departmental Expenses
- GOP Margin %
- Variance analysis

**Undistributed Operating Expenses**:
- **Administrative & General**
- **Sales & Marketing**
- **Property Operations & Maintenance**
- **Utilities**
- **Total Undistributed Expenses** (subtotal)

**Fixed Charges**:
- **Management Fees**
- **Property & Other Taxes**
- **Insurance**
- **Total Fixed Charges** (subtotal)

**Net Operating Income**:
- Final profit/loss figure
- Net margin %
- Variance vs budget

#### Visual Features
- Hierarchical indentation
- Bold subtotals and totals
- Color-coded variances:
  - Green: Favorable (revenue up, expenses down)
  - Red: Unfavorable (revenue down, expenses up)
  - Yellow: Within ±5% (normal variance)
- Expandable/collapsible sections
- Drill-down to invoice details

### 2. Cashflow Analysis (`/finance/cashflow`)

**Purpose**: Track liquidity with opening/closing balances and cash movements.

**Features**:

#### Summary Cards (4 cards)
1. **Opening Balance**
   - Starting cash position
   - Date reference
   - Comparison to previous period

2. **Total Inflows**
   - Sum of all cash received
   - Breakdown by source
   - Growth indicator

3. **Total Outflows**
   - Sum of all cash paid
   - Breakdown by category
   - Comparison to budget

4. **Closing Balance**
   - Ending cash position
   - Net change
   - Days of cash on hand

#### Cashflow Trend Chart
- **Historical Data** (Jun-Nov):
  - Solid gray/blue area chart
  - Actual cash positions
  - Month-by-month progression
- **Forecast Data** (Nov-Feb):
  - Dashed amber/yellow line
  - Projected cash positions
  - Continues from historical endpoint
- **Visual Elements**:
  - "Current" marker at transition point
  - Shaded forecast region
  - Legend (Historical vs Forecast)
  - Hover tooltips with exact values
  - Responsive chart sizing

#### Cashflow Breakdown Table

**Inflows**:
- Room Revenue Collections
- F&B Revenue Collections
- Other Revenue
- **Total Inflows**

**Outflows**:
- Payroll & Benefits
- Supplier Payments
- Utilities
- Rent & Lease Payments
- Loan Payments
- Capital Expenditures
- Other Operating Expenses
- **Total Outflows**

**Net Cashflow**:
- Inflows - Outflows
- Percentage change
- Trend indicator

#### Features
- Month-over-month comparison
- Budget vs actual
- Export functionality
- Drill-down to transactions

### 3. Forecast (`/finance/forecast`)

**Purpose**: 3, 6, and 12-month USALI projections with budget comparison.

**Features**:

#### Forecast Period Selector
- Tabs for 3, 6, and 12-month views
- Active tab highlighting
- Smooth transitions

#### Summary KPI Cards (4 cards per period)
1. **Projected Revenue**
   - Total for period
   - Growth vs current run rate
   - Confidence level

2. **Projected Expenses**
   - Total for period
   - Variance vs budget
   - Cost ratio

3. **Projected GOP**
   - Gross Operating Profit
   - GOP margin %
   - Trend indicator

4. **Projected Net Profit**
   - Bottom line projection
   - Net margin %
   - Growth rate

#### Full USALI Forecast Table

**Table Structure**:
- **Category Column**: All USALI line items
- **Month Columns**: Individual months in forecast period
  - Month 1, Month 2, Month 3... (up to 12)
  - Each cell contains:
    - Forecasted amount
    - Variance % vs budget (below amount)
    - Color-coded background:
      - Green: Favorable variance
      - Red: Unfavorable variance
      - Amber: Normal variance (±5%)

**USALI Categories Included**:
1. **Operating Revenue**
   - Rooms
   - Food & Beverage
   - Other Operated Departments
   - Miscellaneous Income
   - **Total Operating Revenue**

2. **Departmental Expenses**
   - Rooms Expenses
   - F&B Expenses
   - Other Departmental Expenses
   - **Total Departmental Expenses**

3. **Gross Operating Profit (GOP)**

4. **Undistributed Operating Expenses**
   - Administrative & General
   - Sales & Marketing
   - Property Operations & Maintenance
   - Utilities
   - **Total Undistributed Expenses**

5. **Fixed Charges**
   - Management Fees
   - Property & Other Taxes
   - Insurance
   - **Total Fixed Charges**

6. **Net Operating Income**

#### Variance Color Coding Logic
- **Revenue & Profit Lines**:
  - Green: Above budget (good)
  - Red: Below budget (bad)
  - Amber: Within ±5% (normal)
- **Expense Lines**:
  - Green: Below budget (good)
  - Red: Above budget (bad)
  - Amber: Within ±5% (normal)

#### Methodology Section
- **Data Sources**:
  - Historical invoice data
  - Occupancy patterns
  - RMS (Revenue Management System) forecasts
  - Seasonal trends
  - Market conditions
- **Calculation Methods**:
  - Time series analysis
  - Regression models
  - Seasonal adjustments
  - Growth rate projections
- **Assumptions**:
  - Occupancy rate assumptions
  - ADR (Average Daily Rate) projections
  - Cost inflation rates
  - Staffing levels

#### Features
- Horizontally scrollable for 12-month view
- Export to Excel with formatting
- Print-friendly layout
- Drill-down to assumptions
- Scenario comparison (coming soon)

---

## Operations Module

### Operations Hub (`/operations`)

**Purpose**: Gateway to operational cost analysis.

**Features**:
- Three main sections with preview cards:
  1. Labor
  2. Utilities
  3. Procurement
- Each card shows:
  - Colored icon and gradient background
  - Title and description
  - Key metrics preview
  - Arrow indicator
  - Hover animation

### 1. Labor Metrics (`/operations/labor`)

**Purpose**: Track labor costs, efficiency, and productivity.

**Color Theme**: Blue (professional, workforce-related)

**Features**:

#### Summary Cards (6 cards)
1. **Total Labor Cost**
   - Monthly total
   - Variance vs budget
   - Trend indicator
   - Blue theme

2. **Labor Cost Per Occupied Room**
   - Key efficiency metric
   - Industry benchmark comparison
   - Blue theme

3. **Labor Cost as % of Revenue**
   - Labor ratio
   - Target vs actual
   - Blue theme

4. **Average Hourly Rate**
   - Blended rate across all staff
   - Department breakdown
   - Blue theme

5. **Total Hours Worked**
   - Monthly hours
   - FTE (Full-Time Equivalent) calculation
   - Blue theme

6. **Labor Efficiency Score**
   - Productivity metric
   - Comparison to previous period
   - Blue theme

#### Labor Cost Breakdown Chart
- Pie or bar chart showing:
  - Rooms Department
  - Food & Beverage
  - Housekeeping
  - Maintenance
  - Administrative
  - Sales & Marketing

#### Department Detail Table
**Columns**:
- Department Name
- Total Cost
- Hours Worked
- Average Rate
- Cost Per Occupied Room
- % of Total Labor
- Variance vs Budget

#### Trend Analysis
- Month-over-month labor cost trend
- Occupancy correlation
- Seasonal patterns

### 2. Utilities Metrics (`/operations/utilities`)

**Purpose**: Monitor water, electricity, and gas consumption and costs.

**Color Theme**: Teal/Cyan (environmental, resources, water-related)

**Features**:

#### Summary Cards (6 cards)
1. **Total Utilities Cost**
   - Monthly total
   - Variance vs budget
   - Teal theme

2. **Cost Per Occupied Room**
   - Efficiency metric
   - Benchmark comparison
   - Teal theme

3. **Electricity Cost**
   - Largest utility expense
   - kWh consumption
   - Teal theme

4. **Water Cost**
   - Water usage
   - Gallons consumed
   - Teal theme

5. **Gas Cost**
   - Heating/cooking gas
   - Therms consumed
   - Teal theme

6. **Utilities as % of Revenue**
   - Cost ratio
   - Target vs actual
   - Teal theme

#### Consumption Breakdown
- Pie chart showing:
  - Electricity (typically 60-70%)
  - Water (typically 20-25%)
  - Gas (typically 10-15%)

#### Monthly Trend Chart
- Line chart showing:
  - Total utilities cost
  - Cost per occupied room
  - Occupancy overlay
  - Seasonal patterns

#### Utility Detail Table
**Columns**:
- Utility Type
- Consumption (units)
- Cost
- Rate per Unit
- Cost Per Occupied Room
- Variance vs Budget
- Variance vs Last Year

### 3. Procurement Metrics (`/operations/procurement`)

**Purpose**: Analyze purchasing spend, supplier pricing, and food costs.

**Color Theme**: Orange/Amber (commerce, purchasing, transactions)

**Features**:

#### Summary Cards (6 cards)
1. **Total Procurement Spend**
   - Monthly total
   - Variance vs budget
   - Orange theme

2. **Food Cost Per Guest**
   - Key F&B metric
   - Menu pricing impact
   - Orange theme

3. **Food Cost Percentage**
   - Cost of sales ratio
   - Target vs actual
   - Orange theme

4. **Active Suppliers**
   - Number of vendors
   - Supplier diversity
   - Orange theme

5. **Average Order Value**
   - Spend per order
   - Bulk purchasing efficiency
   - Orange theme

6. **Top Supplier Spend**
   - Largest vendor
   - Concentration risk
   - Orange theme

#### Spend by Category Chart
- Bar chart showing:
  - Food & Beverage Supplies
  - Housekeeping Supplies
  - Maintenance Supplies
  - Guest Amenities
  - Office Supplies
  - Other

#### Supplier Analysis Table
**Columns**:
- Supplier Name
- Category
- Total Spend
- Number of Orders
- Average Order Value
- Payment Terms
- Last Order Date
- Actions (View Details, Contact)

#### Top Items Table
**Columns**:
- Item Description
- Category
- Quantity Purchased
- Total Spend
- Average Unit Price
- Supplier
- Trend

---

## Settings & Configuration

### Settings Page (`/settings`)

**Purpose**: Platform configuration and administration.

**Features**:

#### Tab Navigation (4 tabs)
1. Users
2. Integrations
3. Categories
4. Export

### 1. User Management Tab

**Purpose**: Manage user accounts, roles, and permissions.

**Features**:

#### User List Table
**Columns**:
- Name
- Email
- Role (Admin, Manager, Viewer)
- Status (Active, Inactive, Pending)
- Last Login
- Actions (Edit, Deactivate, Delete)

#### Add User Form
- Full Name
- Email Address
- Role Selection:
  - **Admin**: Full access, can manage users
  - **Manager**: Can verify invoices, view all reports
  - **Viewer**: Read-only access
- Hotel Assignment (multi-select for multi-property)
- Send invitation email checkbox

#### Role Permissions Matrix
- View Invoices
- Upload Invoices
- Verify Invoices
- Edit Invoices
- Delete Invoices
- View Financial Reports
- Export Data
- Manage Users
- Configure Settings

#### Bulk Actions
- Invite multiple users (CSV upload)
- Deactivate selected
- Change roles
- Export user list

### 2. Integrations Tab

**Purpose**: Connect external systems and data sources.

**Features**:

#### Available Integrations

**Accounting Systems**:
- QuickBooks
- Xero
- Sage Intacct
- NetSuite
- Connection status
- Sync frequency
- Last sync timestamp

**Property Management Systems (PMS)**:
- Opera
- Protel
- Mews
- Cloudbeds
- Data sync: Occupancy, ADR, Revenue

**Revenue Management Systems (RMS)**:
- IDeaS
- Duetto
- Atomize
- Forecast data import

**Email Integration**:
- Gmail
- Outlook
- Automatic invoice extraction from email
- Forwarding address setup

**Cloud Storage**:
- Google Drive
- Dropbox
- OneDrive
- Auto-import from folders

#### Integration Configuration
- API key management
- Sync settings
- Field mapping
- Error logs
- Test connection

### 3. Categories Tab

**Purpose**: Customize USALI categories and subcategories.

**Features**:

#### Category Management
- **Add New Category**:
  - Category name
  - USALI code
  - Parent category
  - Description
  - Active/Inactive status

- **Edit Existing Categories**:
  - Rename
  - Change USALI mapping
  - Set default subcategories
  - Define keywords for auto-classification

#### Subcategory Management
- Add subcategories under main categories
- Set allocation rules
- Define cost centers

#### Category Rules
- **Auto-Classification Rules**:
  - Supplier-based rules (e.g., "ABC Linen → Housekeeping")
  - Keyword-based rules (e.g., "cleaning supplies → Housekeeping")
  - Amount-based rules
  - Priority ordering

- **Validation Rules**:
  - Required fields per category
  - Amount thresholds
  - Approval workflows

#### Import/Export
- Export category structure
- Import from template
- Bulk updates via CSV

### 4. Export Tab

**Purpose**: Configure data export settings and schedules.

**Features**:

#### Export Templates
- **Financial Reports**:
  - P&L Statement
  - Cashflow Report
  - Forecast Report
  - Custom date ranges

- **Invoice Reports**:
  - Invoice Register
  - Supplier Summary
  - Category Summary
  - Aging Report

- **Operational Reports**:
  - Labor Report
  - Utilities Report
  - Procurement Report

#### Export Formats
- PDF (formatted reports)
- Excel (.xlsx with formulas)
- CSV (raw data)
- JSON (API integration)

#### Scheduled Exports
- **Frequency**:
  - Daily
  - Weekly
  - Monthly
  - Quarterly
- **Recipients**: Email distribution list
- **Delivery Method**: Email, FTP, Cloud Storage
- **Time**: Scheduled time for generation

#### Export History
- List of past exports
- Download links
- Generation timestamp
- File size
- Expiration date

---

## AI & Automation Features

### 1. Invoice Processing AI

**Capabilities**:

#### Data Extraction
- **OCR (Optical Character Recognition)**:
  - Extracts text from PDF and images
  - Handles handwritten invoices
  - Multi-language support
  - Table detection and extraction

- **Field Identification**:
  - Invoice number
  - Supplier name and address
  - Invoice date and due date
  - Line items (description, quantity, price)
  - Subtotal, tax, total
  - Payment terms
  - Bank details

#### Classification
- **Category Assignment**:
  - USALI category prediction
  - Subcategory recommendation
  - Department allocation
  - Cost center assignment

- **Confidence Scoring**:
  - Per-field confidence (0-100%)
  - Overall invoice confidence
  - Threshold-based routing:
    - >90%: Auto-verify
    - 70-90%: Review queue
    - <70%: Needs attention

#### Validation
- **Duplicate Detection**:
  - Checks against existing invoices
  - Fuzzy matching on invoice number
  - Supplier + amount + date matching

- **Anomaly Detection**:
  - Unusual amounts for supplier
  - Price variance from historical
  - Missing required fields
  - Invalid formats

- **Supplier Validation**:
  - Matches against supplier database
  - Verifies tax ID
  - Checks payment terms
  - Flags new suppliers

### 2. AI Reasoning & Explainability

**Features**:

#### Classification Reasoning
- **Why This Category?**:
  - Supplier history (e.g., "This supplier typically provides housekeeping supplies")
  - Keywords detected (e.g., "Found keywords: 'linen', 'towels', 'cleaning'")
  - Amount patterns (e.g., "Amount consistent with housekeeping expenses")
  - Invoice description analysis

- **Alternative Categories**:
  - Second-best match with confidence
  - Third-best match with confidence
  - Reasoning for rejection

#### Confidence Breakdown
- **Per-Field Confidence**:
  - Supplier: 98% (clear text, matched in database)
  - Amount: 95% (clearly printed, validated format)
  - Date: 92% (standard format, logical date)
  - Category: 87% (based on supplier history and keywords)

#### Suggested Actions
- "Review line item #3 - unusual quantity"
- "Verify supplier address - doesn't match records"
- "Consider splitting into multiple categories"
- "Amount exceeds typical range for this supplier"

### 3. Smart Workflows

**Automation Rules**:

#### Auto-Verification
- Invoices with >90% confidence
- From trusted suppliers
- Within expected amount range
- All required fields present

#### Review Routing
- Low confidence invoices → Review queue
- High-value invoices → Manager approval
- New suppliers → Admin review
- Duplicate suspects → Investigation

#### Notifications
- Email alerts for:
  - Invoices needing review
  - Verification completed
  - Duplicate detected
  - Budget threshold exceeded
- In-app notifications
- Slack/Teams integration (optional)

### 4. Learning & Improvement

**Continuous Learning**:
- User corrections feed back into model
- Supplier patterns learned over time
- Category rules refined automatically
- Confidence thresholds adjusted

**Performance Metrics**:
- Accuracy rate (% correctly classified)
- Auto-verification rate
- Average processing time
- User correction frequency

---

## Technical Architecture

### Technology Stack

#### Frontend
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4
- **UI Components**: shadcn/ui
- **Charts**: Recharts
- **State Management**: React hooks, SWR
- **Forms**: React Hook Form
- **Animations**: Framer Motion (implied)

#### Backend
- **Runtime**: Next.js API Routes
- **Language**: TypeScript
- **Authentication**: NextAuth.js (implied)
- **File Upload**: Vercel Blob Storage (implied)

#### AI/ML
- **OCR**: Custom AI model or third-party API
- **Classification**: Machine learning model
- **NLP**: Natural language processing for text analysis

#### Database
- **Type**: SQL (PostgreSQL implied)
- **ORM**: Prisma (implied)
- **Schema**: USALI-compliant structure

### Key Features

#### Performance
- Server-side rendering (SSR)
- Static generation where possible
- Image optimization
- Code splitting
- Lazy loading

#### Security
- Role-based access control (RBAC)
- Encrypted data storage
- Secure file upload
- API authentication
- Audit logging

#### Scalability
- Multi-tenant architecture
- Horizontal scaling capability
- CDN for static assets
- Database indexing
- Caching strategies

### Data Models

#### Invoice Model
\`\`\`typescript
{
  id: string
  invoiceNumber: string
  supplier: Supplier
  invoiceDate: Date
  dueDate: Date
  subtotal: number
  taxAmount: number
  taxRate: number
  totalAmount: number
  currency: string
  category: Category
  subcategory: string
  categorySplits?: CategorySplit[]
  lineItems: LineItem[]
  status: 'verified' | 'pending' | 'needs_attention' | 'rejected'
  confidence: number
  aiReasoning: AIReasoning
  fileUrl: string
  hotel: Hotel
  createdAt: Date
  updatedAt: Date
  verifiedBy?: User
  verifiedAt?: Date
}
\`\`\`

#### Category Split Model
\`\`\`typescript
{
  category: string
  subcategory: string
  percentage: number
  amount: number
}
\`\`\`

#### AI Reasoning Model
\`\`\`typescript
{
  overallConfidence: number
  fieldConfidences: {
    supplier: number
    amount: number
    date: number
    category: number
  }
  classificationReasoning: string
  alternativeCategories: {
    category: string
    confidence: number
    reasoning: string
  }[]
  flags: string[]
  suggestedActions: string[]
}
\`\`\`

---

## User Workflows

### Workflow 1: New User Onboarding
1. User visits platform → Redirected to `/signup`
2. Fills out registration form
3. Submits → Account created
4. Redirected to `/onboarding`
5. Uploads first batch of invoices
6. Clicks "Continue to Dashboard"
7. Lands on `/dashboard` with processed invoices

### Workflow 2: Daily Invoice Processing
1. User receives invoice via email
2. Forwards to platform email address OR uploads manually
3. AI processes invoice:
   - Extracts data
   - Classifies category
   - Calculates confidence
4. High confidence (>90%):
   - Auto-verified
   - Added to financial reports
   - User notified
5. Medium confidence (70-90%):
   - Added to review queue
   - User reviews and verifies
6. Low confidence (<70%):
   - Flagged for attention
   - User corrects and verifies

### Workflow 3: Monthly Financial Review
1. User navigates to `/finance/pl`
2. Selects month from date picker
3. Reviews P&L statement
4. Identifies variances (red/green indicators)
5. Drills down to invoice details
6. Makes corrections if needed
7. Exports report to Excel
8. Shares with management team

### Workflow 4: Budget Forecasting
1. User navigates to `/finance/forecast`
2. Selects forecast period (3, 6, or 12 months)
3. Reviews projected USALI table
4. Analyzes month-by-month variances vs budget
5. Identifies areas of concern (red cells)
6. Adjusts operational plans accordingly
7. Exports forecast for board presentation

### Workflow 5: Operational Cost Analysis
1. User navigates to `/operations`
2. Selects area (Labor, Utilities, or Procurement)
3. Reviews summary metrics
4. Analyzes trends and patterns
5. Identifies cost-saving opportunities
6. Drills down to specific invoices
7. Takes action (renegotiate contracts, adjust staffing, etc.)

---

## Reporting Capabilities

### Standard Reports

1. **Invoice Register**
   - All invoices for selected period
   - Filterable by status, category, supplier
   - Exportable to Excel/CSV

2. **Supplier Summary**
   - Total spend per supplier
   - Number of invoices
   - Average invoice amount
   - Payment terms analysis

3. **Category Summary**
   - Spend by USALI category
   - Budget vs actual
   - Trend analysis
   - Drill-down capability

4. **Aging Report**
   - Invoices by due date
   - Overdue analysis
   - Payment status tracking

5. **Variance Report**
   - Budget vs actual by category
   - Favorable/unfavorable variances
   - Explanation of major variances

6. **Forecast Accuracy Report**
   - Compares forecasts to actuals
   - Identifies prediction errors
   - Improves future forecasting

### Custom Reports

- **Report Builder**:
  - Select data fields
  - Apply filters
  - Choose grouping
  - Set date ranges
  - Save templates
  - Schedule delivery

---

## Mobile Responsiveness

### Design Approach
- Mobile-first design
- Responsive breakpoints:
  - Mobile: < 640px
  - Tablet: 640px - 1024px
  - Desktop: > 1024px

### Mobile Features
- Collapsible sidebar (hamburger menu)
- Stacked card layouts
- Touch-friendly buttons (min 44px)
- Swipe gestures for navigation
- Optimized table views (horizontal scroll)
- Mobile-optimized forms
- Camera integration for invoice capture

---

## Integration Capabilities

### API Endpoints

#### Invoice Management
- `POST /api/invoices` - Upload invoice
- `GET /api/invoices` - List invoices
- `GET /api/invoices/:id` - Get invoice details
- `PUT /api/invoices/:id` - Update invoice
- `DELETE /api/invoices/:id` - Delete invoice
- `POST /api/invoices/:id/verify` - Verify invoice

#### Financial Data
- `GET /api/finance/pl` - Get P&L data
- `GET /api/finance/cashflow` - Get cashflow data
- `GET /api/finance/forecast` - Get forecast data

#### Operations Data
- `GET /api/operations/labor` - Get labor metrics
- `GET /api/operations/utilities` - Get utilities metrics
- `GET /api/operations/procurement` - Get procurement metrics

#### Settings
- `GET /api/settings/categories` - Get categories
- `POST /api/settings/categories` - Create category
- `PUT /api/settings/categories/:id` - Update category

### Webhook Support
- Invoice processed
- Invoice verified
- Budget threshold exceeded
- Duplicate detected
- Review required

---

## Support & Help

### In-App Help
- Contextual tooltips
- Help icons with explanations
- USALI reference modal
- Video tutorials (planned)
- FAQ section (planned)

### Documentation
- User guide (this document)
- API documentation
- Integration guides
- Best practices

### Support Channels
- Email support
- In-app chat (planned)
- Knowledge base (planned)
- Community forum (planned)

---

## Roadmap & Future Features

### Planned Features
1. **Advanced Analytics**
   - Predictive analytics
   - Anomaly detection
   - Benchmarking against industry
   - Custom dashboards

2. **Enhanced AI**
   - Multi-language support
   - Voice input
   - Smart suggestions
   - Automated reconciliation

3. **Collaboration**
   - Comments on invoices
   - Approval workflows
   - Task assignments
   - Team notifications

4. **Mobile App**
   - Native iOS app
   - Native Android app
   - Offline mode
   - Push notifications

5. **Advanced Integrations**
   - Bank feed integration
   - Credit card reconciliation
   - Payroll integration
   - Tax filing integration

---

## Glossary

**USALI**: Uniform System of Accounts for the Lodging Industry - standardized accounting framework for hotels

**GOPPAR**: Gross Operating Profit Per Available Room - key hotel profitability metric

**ADR**: Average Daily Rate - average revenue per occupied room

**RevPAR**: Revenue Per Available Room - total room revenue divided by available rooms

**GOP**: Gross Operating Profit - revenue minus departmental and undistributed expenses

**OCR**: Optical Character Recognition - technology to extract text from images

**PMS**: Property Management System - hotel operations software

**RMS**: Revenue Management System - pricing and forecasting software

**FTE**: Full-Time Equivalent - measure of staffing levels

**Cost Center**: Department or area where costs are tracked

**Variance**: Difference between actual and budgeted amounts

---

## Version History

**Version 1.0** (Current)
- Initial platform launch
- Core invoice processing
- USALI-compliant financial reporting
- 3/6/12-month forecasting
- Operations analytics (Labor, Utilities, Procurement)
- Multi-hotel support
- User management
- Basic integrations

---

## Contact & Support

For questions, support, or feature requests, please contact:
- Email: support@profix.com
- Website: www.profix.com
- Documentation: docs.profix.com

---

*This documentation covers all features and functionality of the Profix Hotel Invoice Intelligence Platform as of the current version. For the most up-to-date information, please refer to the online documentation.*
