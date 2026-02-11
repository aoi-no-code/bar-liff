-- seat_statusテーブルへのINSERTポリシーを追加
-- 認証ユーザーがseat_statusを挿入可能にする

-- 既存のポリシーを削除（エラーを無視）
DROP POLICY IF EXISTS "Authenticated users can insert seat status" ON seat_status;

-- seat_status: 認証ユーザーが挿入可能
CREATE POLICY "Authenticated users can insert seat status"
  ON seat_status FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');
