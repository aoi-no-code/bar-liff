-- seatsテーブルのUPDATEポリシーを完全に修正
-- is_activeをfalseに設定できるようにする（削除操作）

-- すべての既存のUPDATEポリシーを削除（念のため）
DROP POLICY IF EXISTS "Authenticated users can update seats" ON seats;

-- seats: 認証ユーザーが更新可能
-- USING句: 認証ユーザーであれば、どの座席でも更新可能
-- WITH CHECK句: 更新後の行も認証ユーザーであれば許可（is_activeの値に関わらず）
-- 重要: is_activeをfalseに設定する削除操作も許可するため、WITH CHECKでis_activeの値をチェックしない
CREATE POLICY "Authenticated users can update seats"
  ON seats FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- ポリシーが正しく作成されたか確認するクエリ（コメントアウト）
-- SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
-- FROM pg_policies 
-- WHERE tablename = 'seats' AND policyname = 'Authenticated users can update seats';
