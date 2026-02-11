-- 座席テーブル（seats）のRLSポリシー追加
-- 認証ユーザーが座席を追加・更新・削除できるようにする

-- seats: 認証ユーザーが挿入可能
-- INSERTポリシーではWITH CHECKのみ使用可能
CREATE POLICY "Authenticated users can insert seats"
  ON seats FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- seats: 認証ユーザーが更新可能
CREATE POLICY "Authenticated users can update seats"
  ON seats FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- seats: 認証ユーザーが削除可能（is_activeをfalseにする）
-- 実際のDELETEは行わず、is_activeをfalseにするUPDATEを使用
