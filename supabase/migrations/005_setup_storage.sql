-- Supabase Storageの設定
-- layoutsバケットを作成（既に存在する場合はスキップ）

-- Storageバケットの作成はSupabaseダッシュボードから行う必要があります
-- または、Supabase CLIを使用する場合:
-- supabase storage create layouts --public

-- Storageポリシーの設定
-- 全員が画像を閲覧可能（public）
CREATE POLICY "Public Access"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'layouts');

-- 認証ユーザーが画像をアップロード可能
CREATE POLICY "Authenticated users can upload layouts"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'layouts' 
    AND auth.role() = 'authenticated'
  );

-- 認証ユーザーが画像を更新可能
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

-- 認証ユーザーが画像を削除可能
CREATE POLICY "Authenticated users can delete layouts"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'layouts' 
    AND auth.role() = 'authenticated'
  );
