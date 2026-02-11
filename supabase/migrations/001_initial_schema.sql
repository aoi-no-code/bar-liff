-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enum type for seat status
CREATE TYPE seat_status_type AS ENUM ('available', 'occupied', 'reserved', 'cleaning');

-- 1. stores table
CREATE TABLE stores (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. layouts table
CREATE TABLE layouts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('image', 'svg')),
  image_url TEXT,
  canvas_width INTEGER NOT NULL DEFAULT 1000,
  canvas_height INTEGER NOT NULL DEFAULT 600,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(store_id)
);

-- 3. seats table
CREATE TABLE seats (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  capacity INTEGER DEFAULT 4,
  position_x INTEGER NOT NULL,
  position_y INTEGER NOT NULL,
  width INTEGER DEFAULT 80,
  height INTEGER DEFAULT 80,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  is_active BOOLEAN DEFAULT true,
  UNIQUE(store_id, code)
);

-- 4. seat_status table (current status)
CREATE TABLE seat_status (
  seat_id UUID PRIMARY KEY REFERENCES seats(id) ON DELETE CASCADE,
  status seat_status_type NOT NULL DEFAULT 'available',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- 5. seat_status_logs table (history)
CREATE TABLE seat_status_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  seat_id UUID NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  before_status seat_status_type,
  after_status seat_status_type NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_seats_store_id ON seats(store_id);
CREATE INDEX idx_seat_status_seat_id ON seat_status(seat_id);
CREATE INDEX idx_seat_status_logs_store_id ON seat_status_logs(store_id);
CREATE INDEX idx_seat_status_logs_seat_id ON seat_status_logs(seat_id);
CREATE INDEX idx_seat_status_logs_changed_at ON seat_status_logs(changed_at DESC);

-- Function to automatically create seat_status when a seat is created
CREATE OR REPLACE FUNCTION create_seat_status()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO seat_status (seat_id, status)
  VALUES (NEW.id, 'available')
  ON CONFLICT (seat_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to create seat_status on seat creation
CREATE TRIGGER trigger_create_seat_status
AFTER INSERT ON seats
FOR EACH ROW
EXECUTE FUNCTION create_seat_status();

-- Function to log seat status changes
CREATE OR REPLACE FUNCTION log_seat_status_change()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO seat_status_logs (
    store_id,
    seat_id,
    before_status,
    after_status,
    changed_by,
    changed_at
  )
  VALUES (
    (SELECT store_id FROM seats WHERE id = NEW.seat_id),
    NEW.seat_id,
    OLD.status,
    NEW.status,
    NEW.updated_by,
    NOW()
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to log status changes
CREATE TRIGGER trigger_log_seat_status_change
AFTER UPDATE OF status ON seat_status
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION log_seat_status_change();

-- Enable Row Level Security
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE layouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE seats ENABLE ROW LEVEL SECURITY;
ALTER TABLE seat_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE seat_status_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for public read access (お客様向け閲覧)
-- stores: 全員が閲覧可能（is_active=trueのみ）
CREATE POLICY "Anyone can view active stores"
  ON stores FOR SELECT
  USING (is_active = true);

-- layouts: 全員が閲覧可能（storeがactiveの場合）
CREATE POLICY "Anyone can view layouts for active stores"
  ON layouts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM stores
      WHERE stores.id = layouts.store_id
      AND stores.is_active = true
    )
  );

-- seats: 全員が閲覧可能（storeがactiveかつseatがactiveの場合）
CREATE POLICY "Anyone can view active seats for active stores"
  ON seats FOR SELECT
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM stores
      WHERE stores.id = seats.store_id
      AND stores.is_active = true
    )
  );

-- seat_status: 全員が閲覧可能（seatがactiveの場合）
CREATE POLICY "Anyone can view seat status for active seats"
  ON seat_status FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM seats
      WHERE seats.id = seat_status.seat_id
      AND seats.is_active = true
      AND EXISTS (
        SELECT 1 FROM stores
        WHERE stores.id = seats.store_id
        AND stores.is_active = true
      )
    )
  );

-- seat_status_logs: 認証ユーザーのみ閲覧可能（スタッフ用）
CREATE POLICY "Authenticated users can view logs"
  ON seat_status_logs FOR SELECT
  USING (auth.role() = 'authenticated');

-- RLS Policies for staff updates (スタッフ更新)
-- まずはシンプルに「認証ユーザー全員が全店舗操作可能」として実装
-- 後で店舗権限テーブルを追加して制限可能

-- seat_status: 認証ユーザーが更新可能
CREATE POLICY "Authenticated users can update seat status"
  ON seat_status FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- seat_status: updated_byとupdated_atを自動更新する関数
CREATE OR REPLACE FUNCTION update_seat_status_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  NEW.updated_by = auth.uid();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_seat_status_timestamp
BEFORE UPDATE ON seat_status
FOR EACH ROW
EXECUTE FUNCTION update_seat_status_timestamp();

-- Realtime: seat_statusテーブルの変更を購読可能にする
ALTER PUBLICATION supabase_realtime ADD TABLE seat_status;
