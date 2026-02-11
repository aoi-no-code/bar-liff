# Vercel × Git 連携手順

## 現在の状態
- ✅ Git 初期化済み（ブランチ: `main`）
- ✅ 最新の変更はコミット済み
- ❌ リモートリポジトリは未設定

## 手順

### 1. GitHub でリポジトリを作成（まだの場合）
1. [GitHub](https://github.com/new) で **New repository** をクリック
2. リポジトリ名（例: `bar-liff`）を入力
3. **Create repository** をクリック（README 等は追加しなくてOK）

### 2. リモートを追加してプッシュ
GitHub のリポジトリURL（例: `https://github.com/あなたのユーザー名/bar-liff.git`）を用意してから、以下を実行してください。

```bash
# リモートを追加（URL は実際のリポジトリURLに置き換え）
git remote add origin https://github.com/あなたのユーザー名/bar-liff.git

# プッシュ
git push -u origin main
```

SSH を使う場合:
```bash
git remote add origin git@github.com:あなたのユーザー名/bar-liff.git
git push -u origin main
```

### 3. Vercel で Git と接続
1. [Vercel Dashboard](https://vercel.com/dashboard) を開く
2. 作成したプロジェクトを選択
3. **Settings** → **Git** で **Connect Git Repository** をクリック
4. GitHub を選び、先ほどプッシュしたリポジトリ（例: `bar-liff`）を選択して接続

すでに「Import Git Repository」でプロジェクトを作成している場合は、上記の **2. プッシュ** まで完了すれば、Vercel が自動で検知してデプロイが走ります。

### 4. 環境変数（任意）
Supabase 等を使っている場合は、Vercel の **Settings** → **Environment Variables** で `.env.local` と同じ変数を登録してください。
