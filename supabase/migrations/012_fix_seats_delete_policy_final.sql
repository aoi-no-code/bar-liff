-- seatsテーブルのUPDATEポリシーを最終修正
-- is_activeをfalseに設定できるようにする（削除操作）

-- 既存のポリシーを削除
DROP POLICY IF EXISTS "Authenticated users can update seats" ON seats;

-- seats: 認証ユーザーが更新可能
-- USING句: 認証ユーザーであれば、どの座席でも更新可能
--          （storesのis_activeチェックは行わない。削除時も更新可能にするため）
-- WITH CHECK句: 更新後の行も認証ユーザーであれば許可（is_activeがfalseでも可）
CREATE POLICY "Authenticated users can update seats"
  ON seats FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
