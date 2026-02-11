-- Storageのlist操作を許可するポリシーを修正
-- 既存のSELECTポリシーでlist操作も許可されるはずだが、明示的に設定

-- 既存のポリシーを削除して再作成（必要に応じて）
-- DROP POLICY IF EXISTS "Public Access" ON storage.objects;

-- 全員が画像を閲覧・一覧取得可能（public）
CREATE POLICY IF NOT EXISTS "Public Access for layouts"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'layouts');

-- 認証ユーザーが画像を閲覧・一覧取得可能
CREATE POLICY IF NOT EXISTS "Authenticated users can list layouts"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'layouts' 
    AND auth.role() = 'authenticated'
  );
