# Supabase Realtime有効化ガイド

## 概要

このプロジェクトでは、`seat_status`テーブルの変更をリアルタイムで購読するために、Supabase Realtimeを有効化する必要があります。

## 有効化方法

### 方法1: SQLマイグレーションで自動有効化（推奨）

`supabase/migrations/001_initial_schema.sql`の最後に以下のSQLが含まれています：

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE seat_status;
```

このマイグレーションを実行すると、自動的に`seat_status`テーブルがRealtimeに追加されます。

### 方法2: SupabaseダッシュボードUIから有効化

1. Supabaseダッシュボードにログイン
2. 左サイドバーから **Database** → **Tables** を選択
3. テーブル一覧から **`seat_status`** テーブルをクリック
4. 右側に表示される設定パネルで、**Realtime** セクションを探す
5. 「Enable Realtime」トグルスイッチを **ON** にする

### 方法3: SQL Editorで直接実行

1. Supabaseダッシュボード → **SQL Editor** を開く
2. 以下のSQLを実行：

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE seat_status;
```

## 確認方法

### SQLで確認

SQL Editorで以下を実行：

```sql
SELECT * FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime' 
AND tablename = 'seat_status';
```

結果が1行返ってくれば、Realtimeが有効化されています。

### ダッシュボードで確認

1. **Database** → **Tables** → `seat_status`テーブル
2. 右側の設定パネルで **Realtime** セクションを確認
3. 「Enable Realtime」がONになっていることを確認

## 注意事項

- **「Database → Replication」ページは、Realtimeを有効化する場所ではありません**
  - このページは、データベース全体を外部システムにレプリケートするための機能です
  - アプリケーション内でRealtimeを利用する場合は、各テーブルの設定で有効化します

- Realtimeが有効化されていない場合、アプリケーションで以下のエラーが発生する可能性があります：
  - `postgres_changes`イベントが受信されない
  - 席状態の変更がリアルタイムで反映されない

## トラブルシューティング

### Realtimeが動作しない場合

1. **テーブルがRealtimeに追加されているか確認**
   ```sql
   SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
   ```

2. **RLSポリシーを確認**
   - `seat_status`テーブルに適切なRLSポリシーが設定されているか確認
   - お客様向けページではSELECT権限が必要

3. **ブラウザのコンソールでエラーを確認**
   - 開発者ツール（F12）のコンソールタブでエラーメッセージを確認
   - WebSocket接続エラーが出ていないか確認

4. **Supabaseプロジェクトの設定を確認**
   - Project Settings → API → Realtimeが有効になっているか確認
