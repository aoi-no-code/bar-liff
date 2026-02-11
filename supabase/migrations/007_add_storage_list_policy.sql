-- Storageのlist操作を許可するポリシーを追加
-- 認証ユーザーがフォルダ一覧を取得可能にする

-- 既存のポリシーを確認してから追加
-- 認証ユーザーがフォルダ一覧を取得可能
CREATE POLICY IF NOT EXISTS "Authenticated users can list layouts"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'layouts' 
    AND auth.role() = 'authenticated'
  );
