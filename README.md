# Clawd Games

Clawdと遊ぶブラウザゲーム。Bun・TypeScript・HTML/CSSで構成した静的サイト。

## 起動

[Bun](https://bun.sh/)をインストールして実行する。

```sh
bun install
bun run dev
```

http://localhost:3000/ で開く。

## 構成

- `src/`：トップページ・素材・ゲーム・共通実装
- `src/games/<id>/`：各ゲームのHTML・操作／描画・モデル・専用スタイル
- `scripts/`：ビルドと生成コマンド。共通処理は`lib/`
- `tests/`：対象別のテスト。ブラウザシナリオは`browser/`、実行補助は`helpers/`
- `dist/`：ビルド結果。Git管理しない

## 検証

ブラウザテスト・素材生成にはPlaywright管理のChromiumが必要。初回とPlaywright更新時に実行する：

```sh
bunx --no-install playwright install chromium
```

```sh
bun test
bun check
bun lint --max-warnings=0
bun fmt --check
```

`bun test`は開発サーバーとリポジトリ配下の公開パスの両方でブラウザシナリオを実行する。
公開パス側は、輪郭とカバーを既存出力なしから生成した素材でビルドする。
全段階のプレイと収まりはデスクトップ・縦画面・横画面の5サイズで検証し、タッチ操作は別に実行する。
ローカルの整形には`bun fmt`を使う。

## 生成

```sh
bun run generate:site
bun run generate:cover
bun run generate:find-silhouettes
bun run generate:stack-outlines
```

ページ・素材の定義を変更したら、対応する生成結果も更新する。
ビルドはソースHTMLを書き換えず、公開用のページ情報を反映する。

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
失敗時の記録はActionsの`test-failures`から取得できる。
ブラウザ・素材レイアウトの検証はPlaywright Testで実行し、失敗のレポートを残す。
ブラウザの失敗には画面・トレースも残す。
ローカルのレポートは`test-results/<development|built|artwork>/report/index.html`。
`bunx --bun --no-install playwright show-report test-results/development/report`で開く。
保存先の変更には`ARTIFACT_DIR`を使う。Actionsではコミット・実行ID・再実行番号も記録する。
