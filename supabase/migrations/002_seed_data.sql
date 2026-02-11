-- Seed data: サンプル店舗とレイアウト、座席

-- 1. サンプル店舗を追加
INSERT INTO stores (slug, name, is_active) VALUES
  ('akabane', '赤羽店', true),
  ('shibuya', '渋谷店', true)
ON CONFLICT (slug) DO NOTHING;

-- 2. レイアウトを追加（仮画像URL - 実際の画像URLに置き換えてください）
INSERT INTO layouts (store_id, type, image_url, canvas_width, canvas_height)
SELECT 
  s.id,
  'image',
  'https://via.placeholder.com/1000x600/4A5568/FFFFFF?text=Store+Layout',
  1000,
  600
FROM stores s
WHERE s.slug = 'akabane'
ON CONFLICT (store_id) DO NOTHING;

INSERT INTO layouts (store_id, type, image_url, canvas_width, canvas_height)
SELECT 
  s.id,
  'image',
  'https://via.placeholder.com/1000x600/4A5568/FFFFFF?text=Store+Layout',
  1000,
  600
FROM stores s
WHERE s.slug = 'shibuya'
ON CONFLICT (store_id) DO NOTHING;

-- 3. 座席を追加（赤羽店）
INSERT INTO seats (store_id, code, name, capacity, position_x, position_y, width, height, is_active)
SELECT 
  s.id,
  seat_data.code,
  seat_data.name,
  seat_data.capacity,
  seat_data.position_x,
  seat_data.position_y,
  seat_data.width,
  seat_data.height,
  true
FROM stores s
CROSS JOIN (
  VALUES
    ('T1', 'テーブル1', 4, 150, 100, 80, 80),
    ('T2', 'テーブル2', 4, 250, 100, 80, 80),
    ('T3', 'テーブル3', 4, 350, 100, 80, 80),
    ('T4', 'テーブル4', 6, 150, 200, 100, 80),
    ('T5', 'テーブル5', 6, 270, 200, 100, 80),
    ('T6', 'テーブル6', 4, 400, 200, 80, 80),
    ('C1', 'カウンター1', 2, 50, 300, 60, 60),
    ('C2', 'カウンター2', 2, 120, 300, 60, 60),
    ('C3', 'カウンター3', 2, 190, 300, 60, 60),
    ('C4', 'カウンター4', 2, 260, 300, 60, 60),
    ('C5', 'カウンター5', 2, 330, 300, 60, 60),
    ('C6', 'カウンター6', 2, 400, 300, 60, 60),
    ('T7', 'テーブル7', 4, 150, 400, 80, 80),
    ('T8', 'テーブル8', 4, 250, 400, 80, 80),
    ('T9', 'テーブル9', 4, 350, 400, 80, 80)
) AS seat_data(code, name, capacity, position_x, position_y, width, height)
WHERE s.slug = 'akabane'
ON CONFLICT (store_id, code) DO NOTHING;

-- 4. 座席を追加（渋谷店）
INSERT INTO seats (store_id, code, name, capacity, position_x, position_y, width, height, is_active)
SELECT 
  s.id,
  seat_data.code,
  seat_data.name,
  seat_data.capacity,
  seat_data.position_x,
  seat_data.position_y,
  seat_data.width,
  seat_data.height,
  true
FROM stores s
CROSS JOIN (
  VALUES
    ('T1', 'テーブル1', 4, 200, 150, 80, 80),
    ('T2', 'テーブル2', 4, 300, 150, 80, 80),
    ('T3', 'テーブル3', 4, 400, 150, 80, 80),
    ('T4', 'テーブル4', 6, 200, 250, 100, 80),
    ('T5', 'テーブル5', 6, 320, 250, 100, 80),
    ('T6', 'テーブル6', 4, 450, 250, 80, 80),
    ('C1', 'カウンター1', 2, 100, 350, 60, 60),
    ('C2', 'カウンター2', 2, 170, 350, 60, 60),
    ('C3', 'カウンター3', 2, 240, 350, 60, 60),
    ('C4', 'カウンター4', 2, 310, 350, 60, 60),
    ('C5', 'カウンター5', 2, 380, 350, 60, 60),
    ('C6', 'カウンター6', 2, 450, 350, 60, 60)
) AS seat_data(code, name, capacity, position_x, position_y, width, height)
WHERE s.slug = 'shibuya'
ON CONFLICT (store_id, code) DO NOTHING;

-- 5. 一部の席を初期状態で「使用中」に設定（デモ用）
UPDATE seat_status
SET status = 'occupied'
WHERE seat_id IN (
  SELECT id FROM seats
  WHERE store_id IN (SELECT id FROM stores WHERE slug = 'akabane')
  AND code IN ('T1', 'T4', 'C2')
);

UPDATE seat_status
SET status = 'reserved'
WHERE seat_id IN (
  SELECT id FROM seats
  WHERE store_id IN (SELECT id FROM stores WHERE slug = 'akabane')
  AND code = 'T5'
);
