CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 140),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (length(trim(full_name)) BETWEEN 2 AND 120),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'staff')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id)
);
CREATE INDEX users_organization_idx ON users(organization_id);
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 160),
  phone TEXT, email TEXT, address TEXT, notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id)
);
CREATE INDEX customers_org_name_idx ON customers(organization_id, lower(name));
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL,
  invoice_number TEXT NOT NULL,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL CHECK (due_date >= issue_date),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'void')),
  total_amount BIGINT NOT NULL CHECK (total_amount > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, invoice_number),
  CONSTRAINT invoices_customer_same_org_fk FOREIGN KEY (organization_id, customer_id)
    REFERENCES customers(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX invoices_org_due_idx ON invoices(organization_id, due_date) WHERE status = 'issued';
CREATE INDEX invoices_org_customer_idx ON invoices(organization_id, customer_id);
CREATE TABLE invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL, invoice_id UUID NOT NULL,
  description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 240),
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit_price BIGINT NOT NULL CHECK (unit_price >= 0),
  line_total BIGINT NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT invoice_items_invoice_same_org_fk FOREIGN KEY (organization_id, invoice_id)
    REFERENCES invoices(organization_id, id) ON DELETE CASCADE
);
CREATE INDEX invoice_items_invoice_idx ON invoice_items(organization_id, invoice_id);
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL, invoice_id UUID NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  method TEXT NOT NULL DEFAULT 'cash' CHECK (method IN ('cash', 'bank_transfer', 'qr_payment', 'other')),
  reference TEXT, notes TEXT, created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payments_invoice_same_org_fk FOREIGN KEY (organization_id, invoice_id)
    REFERENCES invoices(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT payments_creator_same_org_fk FOREIGN KEY (organization_id, created_by)
    REFERENCES users(organization_id, id) ON DELETE SET NULL (created_by)
);
CREATE INDEX payments_invoice_idx ON payments(organization_id, invoice_id, payment_date);
CREATE TABLE collection_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL, invoice_id UUID NOT NULL,
  note TEXT NOT NULL CHECK (length(trim(note)) BETWEEN 2 AND 1200),
  outcome TEXT CHECK (outcome IN ('no_answer', 'promised_to_pay', 'paid_part', 'disputed', 'other')),
  next_follow_up_date DATE, created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT collection_notes_invoice_same_org_fk FOREIGN KEY (organization_id, invoice_id)
    REFERENCES invoices(organization_id, id) ON DELETE CASCADE,
  CONSTRAINT collection_notes_creator_same_org_fk FOREIGN KEY (organization_id, created_by)
    REFERENCES users(organization_id, id) ON DELETE SET NULL (created_by)
);
CREATE INDEX collection_notes_follow_up_idx ON collection_notes(organization_id, next_follow_up_date);
