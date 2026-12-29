# Clawd Games

Clawdと遊ぶブラウザゲーム。Bun・TypeScript・HTML/CSSで構成した静的サイト。

## 起動

[Bun](https://bun.sh/)をインストールして実行する。

```sh
bun install
bun run dev
```

http://localhost:3000/ で開く。

## 検証

ブラウザテスト・素材生成にはPlaywright管理のChromiumが必要。初回とPlaywright更新時に実行する：

```sh
bunx --bun --no-install playwright install chromium
```

```sh
bun test
bunx --bun --no-install playwright test
bun check
bun lint --max-warnings=0
bun fmt --check
```

整形には`bun fmt`を使う。ブラウザテストのレポートは`test-results/`、Actionsでの失敗時の記録は`test-failures`アーティファクトから参照できる。

## 生成

```sh
bun run generate:site
bun run generate:cover
bun run generate:find-silhouettes
bun run generate:stack-outlines
```

ページ・素材の定義を変更したら、対応する生成結果も更新する。

## ビルド・公開

```sh
SITE_URL=https://your-domain.example bun run build
```

`dist/` が公開用の静的ファイル。実行時のサーバープログラムは不要。

`SITE_URL` には公開先のURLを指定する。GitHub Pagesのリポジトリ配下なら
`https://ユーザー名.github.io/リポジトリ名` のようにパスを含める。
canonical・共有用の絶対URL・サイトマップがビルド時に生成される。
ローカル用には `bun run build` だけでもビルドできる。

GitHub Pagesの公開元を **GitHub Actions** にすると、`main`へのpushで検証・ビルド・公開する。
`main`での手動実行も可能。PRでは検証・ビルドのみを実行する。
ワークフローはGitHubから公開URLを受け取るため、`SITE_URL`の個別設定は不要。

## 構成と変更箇所

- ゲームごとのルールは `src/games/<id>/model.ts` など、共通の開始・終了処理は `src/shared/cycle.ts` と `ui.ts` に置く。
- お引っ越しゲームは `main.ts` が進行とモデルの更新、`view.ts` がDOM描画と表示座標、`input.ts` がマウス・タッチ・キーボード入力を担当する。モデルとレイアウト計算はDOMに依存させない。
- ページのタイトル・説明・公開パスは `scripts/lib/pages.ts`、HTML生成は `render-page.ts`、公開URLの検証・ベースパスは `site.ts` にまとめる。開発用の生成と公開ビルドは同じレンダラーを使い、公開リンクとメタ情報はBunでバンドルする前に確定する。ビルド後にHTMLを再編集せず、サイトマップだけを別途書き出す。
- Playwrightの `tests/setup.ts` は壊した生成物を含む隔離プロジェクトを用意する。`scripts/prepare-test-build.ts` がその場所で素材の再生成・関連単体テスト・ソース保存・ビルドを順に実行し、`serve-test-build.ts` で配信する。リポジトリ本体のソースは書き換えない。
