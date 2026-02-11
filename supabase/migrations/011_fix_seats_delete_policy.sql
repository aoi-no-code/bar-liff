-- seatsテーブルのUPDATEポリシーを修正
-- is_activeをfalseに設定できるようにする（削除操作）

-- 既存のポリシーを削除
DROP POLICY IF EXISTS "Authenticated users can update seats" ON seats;

-- seats: 認証ユーザーが更新可能
-- USING: 更新前の行が条件を満たすか（認証ユーザーであること）
-- WITH CHECK: 更新後の行が条件を満たすか
-- is_activeをfalseに設定する場合も許可する必要があるため、
-- WITH CHECKでは認証ユーザーであることのみをチェック
CREATE POLICY "Authenticated users can update seats"
  ON seats FOR UPDATE
  USING (
    auth.role() = 'authenticated'
    AND EXISTS (
      SELECT 1 FROM stores
      WHERE stores.id = seats.store_id
      AND stores.is_active = true
    )
  )
  WITH CHECK (auth.role() = 'authenticated');
