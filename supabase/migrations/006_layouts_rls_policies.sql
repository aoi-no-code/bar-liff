-- layoutsテーブルのRLSポリシー追加
-- 認証ユーザーがレイアウトを追加・更新できるようにする

-- layouts: 認証ユーザーが挿入可能
CREATE POLICY "Authenticated users can insert layouts"
  ON layouts FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- layouts: 認証ユーザーが更新可能
CREATE POLICY "Authenticated users can update layouts"
  ON layouts FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
