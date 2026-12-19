# ほたる動画 ｜ hotaru-movie

「ほたる動画をつくって」で、ほたるの顔が入ったショート動画とサムネイルをまとめて作れます。参考にした [解説動画の作成メーカー](https://digital-supporter.net/mirai-ai/movie-maker/) の手順を、縦型動画向けにまとめました。

## 初回にコピーする文

パソコンでファイル操作とコマンド実行ができる Codex または Claude Code に貼ってください。

```text
https://github.com/MURAIMUNEAKI/hotaru-movie を開き、README.md に沿って「hotaru-movie」スキルを取り込んで。動作確認で、ほたる動画をつくって。
```

## 2回目から

資料や記事のURLを添えて「ほたる動画をつくって」と頼みます。題材がないときは、同梱の作例を使います。

> このイベント案内で、ほたる動画をつくって。初めて参加する人向けに30秒で。

| ファイル | 内容 |
|---|---|
| short.mp4 | 縦1080×1920、30fps。冒頭1秒に表紙、日本語ナレーションと字幕付き |
| thumbnail.png | 指さしの笑顔と2行のタイトルを組み合わせた縦型サムネ |
| captions.srt | 場面ごとの字幕 |
| credits.txt | 標準音声のクレジット。公開時は説明欄に添えてください |

## AIによる導入手順

このリポジトリ全体が一つのスキルです。取り込みを依頼されたら、Codex では ~/.agents/skills/hotaru-movie、Claude Code では ~/.claude/skills/hotaru-movie に git clone https://github.com/MURAIMUNEAKI/hotaru-movie.git で取得してください。既存フォルダは上書きせず、同じ配布元で変更がなければ git pull --ff-only で更新します。[SKILL.md](SKILL.md) を読んで初期設定を進めてください。認識に再起動が必要な場合も、今の依頼分はファイルを直接読んで実行できます。

## 手動テスト

Node.js 20以上、Python 3.11または3.12、日本語フォントが必要です。仮想環境を有効にして以下を実行します。必要に応じて環境変数 PYTHON に Python のパスを、FFMPEG に FFmpeg のパスを指定できます。

```sh
npm ci
python -m pip install pyopenjtalk-plus==0.4.1.post11
node movie.cjs demo.json out
```

[台本例](demo.json) の各場面は「ポーズ番号、見出し、読み上げ文」の順です。末尾に録音ファイルのパスを追加するとその音声を使います。ポーズ1〜5は指さし、考える、案内、感謝、ガッツポーズ。pose1.json〜pose5.json に各2枚の透過WebPを格納しています。感謝の場面は終わりに一度会釈します。

- サムネのみは末尾に `--cover`、無音確認は `--silent`。
- 標準音声は初期設定後にローカルで生成します。任意で edge-tts をインストールして `--edge` を付けると、原稿を外部の音声合成サービスに送って読み上げます。
- 標準音声は HTS Voice Mei / MMDAgent Project Team, Nagoya Institute of Technology（[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）です。本人の声を複製する機能はありません。
- 生成した動画を本人の実際の発言と誤認させないようにし、公開に必要な権利を確認してください。
