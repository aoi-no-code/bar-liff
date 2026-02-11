-- 認証ユーザーがすべての座席を閲覧できるSELECTポリシーを追加
-- これにより、is_activeをfalseに設定するUPDATE操作が正常に動作するようになる

-- 認証ユーザーは、is_activeの値に関わらず、すべての座席を閲覧可能
-- これにより、UPDATE操作でis_activeをfalseに設定した後も、行がSELECTポリシーを満たす
CREATE POLICY "Authenticated users can view all seats"
  ON seats FOR SELECT
  USING (auth.role() = 'authenticated');
