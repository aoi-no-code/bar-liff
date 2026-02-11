# LIFF「空席確認」システム

LINE公式アカウントのリッチメニューからLIFFを開き、店舗の座席レイアウト上で空席状況をリアルタイムに表示するシステムです。
スタッフが来店/退店のたびに席状態を更新できる管理ページも用意されています。
系列店（複数店舗）で共通利用できる汎用設計になっています。

## 技術スタック

- **フロントエンド**: Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **認証**: Supabase Auth（スタッフ用）
- **データベース**: Supabase Postgres
- **リアルタイム**: Supabase Realtime（席ステータス変更を購読して即時反映）
- **デプロイ**: Vercel想定
- **LIFF**: LINE Developers（LIFF URLをリッチメニューに設定）

## 機能

### お客様向け（LIFF）
- 店舗の座席レイアウトを表示
- 席の状態を色分けで表示（空き/使用中/予約/清掃中）
- リアルタイムで席状態の変更を反映
- モバイル対応

### スタッフ向け（管理画面）
- Supabase Authによるログイン（メール+パスワード or マジックリンク）
- 店舗選択（系列店対応）
- 座席レイアウト上で席をクリックして状態変更
- 座席一覧テーブルからも状態変更可能
- ワンタップで全席を「空き」に戻す機能
- 変更履歴の記録（DBに保存）

## セットアップ

### 0. Node.jsのバージョン要件

このプロジェクトは **Node.js 20.9.0以上** が必要です。

**nvmを使用している場合:**
```bash
# プロジェクトディレクトリで自動的に正しいバージョンを使用
nvm use

# または、LTSバージョンをインストールして使用
nvm install --lts
nvm use --lts
```

**nvmを使用していない場合:**
- [Node.js公式サイト](https://nodejs.org/)からNode.js 20以上をインストールしてください

### 1. リポジトリのクローンと依存関係のインストール

```bash
npm install
```

### 2. Supabaseプロジェクトの作成

1. [Supabase](https://supabase.com/)でアカウントを作成
2. 新しいプロジェクトを作成
3. プロジェクトのURLとAPIキーを取得

### 3. 環境変数の設定

`.env.local`ファイルを作成し、以下の環境変数を設定してください：

```bash
cp .env.example .env.local
```

`.env.local`を編集：

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# LIFF連携（LINEアプリから開く場合）
# LINE DevelopersでLIFFアプリ作成後に発行されるIDを設定
# NEXT_PUBLIC_LIFF_ID=your-liff-id-here
```

### 4. Supabaseデータベースのセットアップ

SupabaseダッシュボードのSQL Editorで、以下の順序でSQLを実行してください：

1. `supabase/migrations/001_initial_schema.sql` - テーブル、制約、RLS、ポリシーの作成
2. `supabase/migrations/002_seed_data.sql` - サンプルデータの投入

**重要**: Realtimeを有効にするため、以下のいずれかの方法で確認してください：

**方法1: SQLマイグレーションで自動有効化（推奨）**
- `001_initial_schema.sql`に既に含まれている `ALTER PUBLICATION supabase_realtime ADD TABLE seat_status;` により、マイグレーション実行時に自動的に有効化されます。

**方法2: ダッシュボードUIから確認・有効化**
1. Supabaseダッシュボード → **Database** → **Tables**
2. `seat_status`テーブルをクリック
3. 右側の設定パネルで **Realtime** セクションを確認
4. 「Enable Realtime」トグルがONになっていることを確認（OFFの場合はONにする）

**方法3: SQLで確認**
SQL Editorで以下を実行して、`seat_status`テーブルがRealtimeに含まれているか確認：
```sql
SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'seat_status';
```
結果が返ってくれば有効化されています。

### 5. Supabase Storageの設定（オプション）

レイアウト画像をSupabase Storageにアップロードする場合：

1. Storage → Create bucket → `layouts`という名前で作成
2. Public bucketとして設定
3. 画像をアップロードし、URLを`layouts`テーブルの`image_url`に設定

### 6. 開発サーバーの起動

```bash
npm run dev
```

ブラウザで [http://localhost:3000](http://localhost:3000) を開いて確認してください。

## 使用方法

### お客様向けページ

- トップページ: `http://localhost:3000/`
- 店舗ページ: `http://localhost:3000/stores/[slug]`
  - 例: `http://localhost:3000/stores/akabane`

### スタッフ管理画面

1. `/admin/login` にアクセス
2. メールアドレスとパスワードでログイン（またはマジックリンク）
3. 店舗を選択
4. 座席レイアウト上で席をクリックして状態を変更

## LIFF登録手順

### 1. LINE Developersアカウントの準備

1. [LINE Developers](https://developers.line.biz/)にログイン
2. プロバイダーを作成（まだの場合）
3. チャネル（Messaging API）を作成

### 2. LIFFアプリの作成

1. LINE Developers Console → 作成したチャネルを選択
2. 「LIFF」タブを開く
3. 「追加」ボタンをクリック
4. 以下の情報を入力：
   - **LIFFアプリ名**: 空席確認（任意）
   - **サイズ**: Full（推奨）または Tall
   - **エンドポイントURL**: `https://your-domain.com/stores/akabane`（本番環境のURL）
   - **スコープ**: プロフィール情報を取得する場合は`profile`、不要なら`openid`
   - **ボットリンク機能**: オフ（必要に応じて）

5. 「追加」をクリックしてLIFFアプリを作成
6. **LIFF ID**が発行されるので、`.env.local`に以下を追加：
   ```env
   NEXT_PUBLIC_LIFF_ID=発行されたLIFF-ID
   ```

### 3. リッチメニューの設定

1. LINE Developers Console → チャネル設定
2. 「Messaging API設定」タブ
3. 「リッチメニュー」セクションで「作成」をクリック
4. リッチメニューエディタで以下を設定：
   - タイトル: 「空き席を確認する」
   - アクション: 「URI」を選択
   - URI: `https://liff.line.me/[LIFF_ID]`（作成したLIFF IDを使用）
   - または、店舗選択ページを作成して、そこから各店舗に遷移する方法も可

5. リッチメニューをチャネルに設定

### 4. 本番環境での動作確認

1. Vercelなどにデプロイ
2. 環境変数を本番環境用に設定
3. LIFFのエンドポイントURLを本番環境のURLに更新
4. LINEアプリでリッチメニューからLIFFを開いて動作確認

## データモデル

### stores（店舗）
- `id`: UUID（主キー）
- `slug`: スラッグ（URL用、ユニーク）
- `name`: 店舗名
- `is_active`: 有効/無効フラグ

### layouts（レイアウト）
- `id`: UUID（主キー）
- `store_id`: 店舗ID（外部キー）
- `type`: レイアウトタイプ（'image' | 'svg'）
- `image_url`: 画像URL
- `canvas_width`: キャンバス幅
- `canvas_height`: キャンバス高さ

### seats（座席）
- `id`: UUID（主キー）
- `store_id`: 店舗ID（外部キー）
- `code`: 座席コード（例: "T1", "C3"）
- `name`: 座席名（例: "テーブル1"）
- `capacity`: 定員数
- `position_x`: X座標
- `position_y`: Y座標
- `width`: 幅
- `height`: 高さ
- `is_active`: 有効/無効フラグ

### seat_status（席状態）
- `seat_id`: 座席ID（主キー、外部キー）
- `status`: 状態（'available' | 'occupied' | 'reserved' | 'cleaning'）
- `updated_at`: 更新日時
- `updated_by`: 更新者（ユーザーID）

### seat_status_logs（変更履歴）
- `id`: UUID（主キー）
- `store_id`: 店舗ID
- `seat_id`: 座席ID
- `before_status`: 変更前の状態
- `after_status`: 変更後の状態
- `changed_by`: 変更者（ユーザーID）
- `changed_at`: 変更日時

## セキュリティ（RLS）

- **お客様向け閲覧**: `stores`, `layouts`, `seats`, `seat_status`は全員が閲覧可能（`is_active=true`のみ）
- **スタッフ更新**: 認証ユーザーのみ`seat_status`を更新可能
- 将来的に店舗ごとの権限管理を追加する場合は、`stores_members`テーブルを追加して制御

## デプロイ

### Vercelへのデプロイ

1. GitHubリポジトリにプッシュ
2. [Vercel](https://vercel.com/)にログイン
3. 「New Project」をクリック
4. GitHubリポジトリを選択
5. 環境変数を設定：
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL`（Vercelが自動設定する場合もある）
6. 「Deploy」をクリック

デプロイ後、LIFFのエンドポイントURLを本番環境のURLに更新してください。

## 今後の拡張案

- スタッフ用: 店舗ごとの権限管理
- 席詳細: 人数/メモ機能
- 来店グループ単位の管理
- 予約システムとの連携
- SVGレイアウトの直接編集機能
- 座席座標の管理画面での編集機能

## ライセンス

このプロジェクトはMITライセンスの下で公開されています。
