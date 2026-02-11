-- 座席追加の例
-- 店舗のslugを指定して座席を追加する

-- 例: 新しい店舗「G-Daradise」に座席を追加する場合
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
    -- 座席データ: (code, name, capacity, position_x, position_y, width, height)
    ('T1', 'テーブル1', 4, 100, 100, 80, 80),
    ('T2', 'テーブル2', 4, 200, 100, 80, 80),
    ('T3', 'テーブル3', 6, 300, 100, 100, 80),
    ('C1', 'カウンター1', 2, 50, 200, 60, 60),
    ('C2', 'カウンター2', 2, 120, 200, 60, 60)
    -- 必要に応じて追加
) AS seat_data(code, name, capacity, position_x, position_y, width, height)
WHERE s.slug = 'G-Daradise'  -- 店舗のslugを変更
ON CONFLICT (store_id, code) DO NOTHING;

-- 座席の座標を更新する例
-- UPDATE seats
-- SET position_x = 150, position_y = 120
-- WHERE store_id = (SELECT id FROM stores WHERE slug = 'G-Daradise')
-- AND code = 'T1';

-- 座席を無効化する例
-- UPDATE seats
-- SET is_active = false
-- WHERE store_id = (SELECT id FROM stores WHERE slug = 'G-Daradise')
-- AND code = 'T1';
