-- seatsテーブルのUPDATEポリシーを修正
-- is_activeをfalseに設定できるようにする

-- 既存のポリシーを削除
DROP POLICY IF EXISTS "Authenticated users can update seats" ON seats;

-- seats: 認証ユーザーが更新可能（is_activeを含むすべてのフィールド）
-- WITH CHECKでは、認証ユーザーであればis_activeの値に関わらず更新を許可
CREATE POLICY "Authenticated users can update seats"
  ON seats FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
