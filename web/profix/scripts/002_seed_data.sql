-- Insert sample users
INSERT INTO users (id, name, email, role) VALUES
  ('00000000-0000-0000-0000-000000000001', 'John Smith', 'john.smith@hotel.com', 'admin'),
  ('00000000-0000-0000-0000-000000000002', 'Sarah Johnson', 'sarah.johnson@hotel.com', 'reviewer'),
  ('00000000-0000-0000-0000-000000000003', 'Mike Chen', 'mike.chen@hotel.com', 'reviewer')
ON CONFLICT (email) DO NOTHING;

-- Insert sample settings
INSERT INTO settings (user_id, email_integration_settings, export_format_preference) VALUES
  ('00000000-0000-0000-0000-000000000001', '{"enabled": true, "monitored_emails": ["invoices@hotel.com"]}', 'csv')
ON CONFLICT (user_id) DO NOTHING;

-- Insert sample invoices
INSERT INTO invoices (
  id, supplier_name, invoice_date, total_amount, vat_amount, currency, 
  status, usali_category, classification_confidence, ai_reasoning_summary, uploaded_by
) VALUES
  (
    '10000000-0000-0000-0000-000000000001',
    'Fresh Foods Distributor',
    '2025-01-15',
    2450.00,
    245.00,
    'USD',
    'verified',
    'Food & Beverage - Kitchen Supplies',
    0.95,
    'High confidence classification based on supplier name "Fresh Foods" and line items including produce, meat, and dairy products. Typical food service supplier pattern.',
    '00000000-0000-0000-0000-000000000001'
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    'Clean Pro Services',
    '2025-01-18',
    850.00,
    85.00,
    'USD',
    'to_verify',
    'Rooms - Housekeeping Supplies',
    0.72,
    'Medium confidence. Supplier provides cleaning services but invoice lacks detailed line items. Could be housekeeping supplies or general maintenance. Manual review recommended.',
    '00000000-0000-0000-0000-000000000002'
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    'Linen Supply Co',
    '2025-01-20',
    3200.00,
    320.00,
    'USD',
    'verified',
    'Rooms - Linen & Terry',
    0.92,
    'High confidence based on supplier specialization and line items: bed sheets, towels, bathrobes. Standard linen service invoice pattern.',
    '00000000-0000-0000-0000-000000000001'
  );

-- Insert sample invoice files
INSERT INTO invoice_files (invoice_id, file_url, file_type, source, ocr_text) VALUES
  (
    '10000000-0000-0000-0000-000000000001',
    '/uploads/invoice-001.pdf',
    'pdf',
    'email',
    'INVOICE\nFresh Foods Distributor\nDate: 01/15/2025\nProduce: $800\nMeat & Poultry: $1200\nDairy Products: $450\nSubtotal: $2450\nVAT (10%): $245\nTotal: $2695'
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    '/uploads/invoice-002.pdf',
    'pdf',
    'manual_upload',
    'INVOICE\nClean Pro Services\nDate: 01/18/2025\nCleaning Services: $850\nVAT (10%): $85\nTotal: $935'
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    '/uploads/invoice-003.pdf',
    'pdf',
    'email',
    'INVOICE\nLinen Supply Co\nDate: 01/20/2025\nBed Sheets (Queen): $1200\nTowels (Bath): $800\nBathrobes: $1200\nSubtotal: $3200\nVAT (10%): $320\nTotal: $3520'
  );
