-- AIVaiter Hospitality Intelligence Platform — PostgreSQL 16 Schema
-- All monetary values are stored in integer fils (100 fils = 1 AED).

CREATE TABLE IF NOT EXISTS staff_users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('manager', 'host', 'kitchen', 'staff')),
  token_hash TEXT UNIQUE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dining_tables (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  zone TEXT NOT NULL CHECK (zone IN ('main_dining', 'terrace', 'private_lounge', 'window')),
  capacity INTEGER NOT NULL CHECK (capacity >= 1 AND capacity <= 16),
  min_party INTEGER NOT NULL DEFAULT 1 CHECK (min_party >= 1),
  combinable_group TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS reservations (
  id SERIAL PRIMARY KEY,
  reference TEXT UNIQUE NOT NULL,
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  guest_email TEXT,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  slot_iso TEXT NOT NULL,
  slot_start TIMESTAMPTZ NOT NULL,
  slot_end TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 90 CHECK (duration_minutes >= 30 AND duration_minutes <= 240),
  party_size INTEGER NOT NULL CHECK (party_size >= 1 AND party_size <= 24),
  table_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  table_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
  allocated_seats INTEGER NOT NULL DEFAULT 0,
  zone_preference TEXT,
  dietary_notes TEXT,
  special_request TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending_approval', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show')),
  idempotency_key TEXT UNIQUE,
  approval_id INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservations_slot_range ON reservations (slot_start, slot_end) WHERE status NOT IN ('cancelled', 'no_show', 'completed');
CREATE INDEX IF NOT EXISTS idx_reservations_date ON reservations (date, time);

CREATE TABLE IF NOT EXISTS menu_items (
  id SERIAL PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  description TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  price_fils INTEGER NOT NULL CHECK (price_fils > 0),
  is_veg BOOLEAN NOT NULL DEFAULT FALSE,
  is_halal_certified BOOLEAN NOT NULL DEFAULT TRUE,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  prep_time_minutes INTEGER NOT NULL DEFAULT 15 CHECK (prep_time_minutes >= 1),
  allergen_verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (allergen_verification_status IN ('verified', 'unverified', 'unknown')),
  allergens_present JSONB NOT NULL DEFAULT '[]'::jsonb,
  allergens_free_of JSONB NOT NULL DEFAULT '[]'::jsonb,
  allergen_verified_by TEXT,
  allergen_verified_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id SERIAL PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  stock_qty NUMERIC(12, 3) NOT NULL CHECK (stock_qty >= 0),
  reorder_level NUMERIC(12, 3) NOT NULL DEFAULT 5,
  unit_cost_fils INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost_fils >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recipe_ingredients (
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  inventory_item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  qty_per_serving NUMERIC(12, 3) NOT NULL CHECK (qty_per_serving > 0),
  PRIMARY KEY (menu_item_id, inventory_item_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  reference TEXT UNIQUE NOT NULL,
  table_code TEXT,
  reservation_ref TEXT,
  guest_name TEXT,
  subtotal_fils INTEGER NOT NULL CHECK (subtotal_fils >= 0),
  tax_fils INTEGER NOT NULL DEFAULT 0 CHECK (tax_fils >= 0),
  discount_fils INTEGER NOT NULL DEFAULT 0 CHECK (discount_fils >= 0),
  total_fils INTEGER NOT NULL CHECK (total_fils >= 0),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'accepted', 'preparing', 'ready', 'served', 'voided', 'cancelled')),
  idempotency_key TEXT UNIQUE,
  pos_sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (pos_sync_status IN ('pending', 'delivered', 'retrying', 'dead_letter')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1 AND quantity <= 50),
  unit_price_fils INTEGER NOT NULL CHECK (unit_price_fils > 0),
  line_total_fils INTEGER NOT NULL CHECK (line_total_fils > 0),
  dietary_note TEXT
);

CREATE TABLE IF NOT EXISTS order_status_history (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  actor_role TEXT NOT NULL DEFAULT 'system',
  actor_name TEXT NOT NULL DEFAULT 'system',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id SERIAL PRIMARY KEY,
  inventory_item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  delta_qty NUMERIC(12, 3) NOT NULL,
  reason TEXT NOT NULL,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS escalations (
  id SERIAL PRIMARY KEY,
  ticket_id TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL DEFAULT 'special_request' CHECK (category IN ('allergen_safety', 'large_party', 'complaint', 'special_request', 'other')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('high', 'normal')),
  booking_reference TEXT,
  order_reference TEXT,
  guest_name TEXT NOT NULL,
  contact TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  assigned_to TEXT,
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS manager_approvals (
  id SERIAL PRIMARY KEY,
  approval_code TEXT UNIQUE NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('large_party_override', 'high_value_discount', 'order_void', 'allergen_verification')),
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  requested_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  decided_by TEXT,
  decision_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS pos_outbox (
  id SERIAL PRIMARY KEY,
  event_id TEXT UNIQUE NOT NULL,
  event_type TEXT NOT NULL,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'retrying', 'dead_letter')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  last_error TEXT,
  next_retry_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS historical_shifts (
  id SERIAL PRIMARY KEY,
  shift_date DATE NOT NULL,
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  shift_name TEXT NOT NULL CHECK (shift_name IN ('lunch', 'dinner')),
  covers INTEGER NOT NULL CHECK (covers >= 0),
  orders_count INTEGER NOT NULL CHECK (orders_count >= 0),
  revenue_fils INTEGER NOT NULL CHECK (revenue_fils >= 0),
  top_category TEXT NOT NULL,
  is_synthetic BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (shift_date, shift_name)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  prev_hash TEXT NOT NULL,
  entry_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);
