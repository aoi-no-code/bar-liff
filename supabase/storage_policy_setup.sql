-- Supabase Storageのポリシー設定
-- このSQLをSupabaseダッシュボードのSQL Editorで実行してください

-- 既存のポリシーを削除（エラーを無視）
DROP POLICY IF EXISTS "Public Access for layouts" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can list layouts" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload layouts" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update layouts" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete layouts" ON storage.objects;
DROP POLICY IF EXISTS "Public Access" ON storage.objects;

-- 1. 全員が画像を閲覧・一覧取得可能（public）
CREATE POLICY "Public Access for layouts"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'layouts');

-- 2. 認証ユーザーが画像を閲覧・一覧取得可能
CREATE POLICY "Authenticated users can list layouts"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'layouts' 
    AND auth.role() = 'authenticated'
  );

-- 3. 認証ユーザーが画像をアップロード可能
CREATE POLICY "Authenticated users can upload layouts"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'layouts' 
    AND auth.role() = 'authenticated'
  );

-- 4. 認証ユーザーが画像を更新可能
CREATE POLICY "Authenticated users can update layouts"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'layouts' 
    AND auth.role() = 'authenticated'
  )
  WITH CHECK (
    bucket_id = 'layouts' 
    AND auth.role() = 'authenticated'
  );

-- 5. 認証ユーザーが画像を削除可能
CREATE POLICY "Authenticated users can delete layouts"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'layouts' 
    AND auth.role() = 'authenticated'
  );
