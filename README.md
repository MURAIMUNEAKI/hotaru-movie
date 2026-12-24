**[ほたる動画メーカーの使い方](https://hotaru-movie.netlify.app/)**

# ほたる動画メーカー

「ほたる動画をつくって」で、顔入りの縦型ショート動画とサムネイルを作ります。声は **A（HTS Voice Mei・標準）**。冒頭の **0.2秒（30fpsで6フレーム）** はサムネイルを表示し、本編の映像と音声、字幕が同時に始まります。

## 音声に合わせて口を動かす

通常の動画生成でリップシンクが自動的に働きます。追加の指定は不要です。初回セットアップ後は標準音声のMeiでローカル生成でき、Google Cloudの契約やAPIキーは不要です。台本で指定した録音にも同じ処理を行います。

- 音の強さと周波数の分布から口の開きと横幅を推定し、前後の変化を滑らかにして毎秒30コマで描画します。無音時は口を閉じます。
- 同梱の5ポーズごとに口の位置を調整しています。画像や描画サイズを変える場合は `lipsync.cjs` の座標も調整してください。口の形は近似で、個々の音素と完全に一致する保証はありません。
- `lipsync.py` は音声合成環境のNumPyを使います。手動コピーで更新する場合は `movie.cjs`、`hotaru.py`、`lipsync.py`、`lipsync.cjs` を一緒に更新してください。独自に変更したスキルは事前にバックアップし、差分を確認してください。
- 公開時には合成音声と口元の加工を明示し、本人の実際の発言と誤認されないようにしてください。

## 初回だけコピーして依頼

コマンド実行とインターネット接続が可能な Claude Code、Codex、Gemini CLI で使います。

```text
https://github.com/MURAIMUNEAKI/hotaru-movie を開き、README.md の手順で、今使っている環境に「hotaru-movie」スキルを取り込んで。必要なソフトも準備し、ほたる動画をつくって。
```

次回からは資料や記事のURLを添えて「ほたる動画をつくって」と頼みます。自動選択されなければ「hotaru-movie スキルで」と指定してください。

## AIへの導入手順

1. 作業用の新しいフォルダに git clone https://github.com/MURAIMUNEAKI/hotaru-movie.git で取得。Git がないときは [ZIP](https://github.com/MURAIMUNEAKI/hotaru-movie/archive/refs/heads/main.zip) を展開。既存の作業は上書きしない。
2. Python 3.11 または 3.12 と venv、pip を確認し、足りなければ利用環境で許可された方法で取得する。必要に応じて python を python3 や py -3.12 に読み替える。
3. 展開したフォルダで利用中の環境に合うコマンドを一つ実行する。

| 利用環境 | 初回のコマンド | 登録先 |
|---|---|---|
| Claude Code | `python hotaru.py --install claude` | ~/.claude/skills/hotaru-movie |
| Codex | `python hotaru.py --install codex` | ~/.agents/skills/hotaru-movie |
| Gemini CLI | `python hotaru.py --install gemini` | ~/.agents/skills/hotaru-movie |
| 同じPCで上記すべて | `python hotaru.py --install all` | 上記2か所 |

4. 登録先の [SKILL.md](SKILL.md) を読み、登録先で `python hotaru.py demo.json out` を実行して動作を確認。現セッションで認識されない場合は、新しいセッションで利用する。更新は新しい配布版で同じ導入コマンドを実行する。以前 git clone で登録した場合はローカル変更を確認し、クリーンな同一配布元ならそのフォルダで git pull --ff-only の後に python hotaru.py --setup を実行する。

## ChatGPT・Gemini のブラウザ版

URLを貼るだけで永続登録されるわけではありません。ChatGPTで「スキル」のアップロードが使える場合は、上のZIPを展開し、フォルダ名を hotaru-movie にして再圧縮し、スキルの追加からアップロードしてください。登録と動画の実行は別です。実行には外部パッケージ取得、Python、Node.js、ファイル操作が可能な環境が必要です。実行できない場合は ChatGPT で台本を作り、Codex などの対応環境に渡してください。Gemini は Gemini CLI での利用を想定しています。

## 字幕を変えずに読み方を直す

「給料日の方」を「きゅうりょうびのかた」と読んで、字幕はそのままで動画を作り直して、とAIに頼めます。使い方サイトの「読み方」欄にも、1行に1組ずつ入力できます。

台本を直接編集するときは、次のように最上位に `readings` を追加します。指定した語句は合成音声だけに反映されます。同じ場所に複数の指定が一致したときは長い語句を優先します。録音ファイルを指定した場面の音声は変更しません。

```json
{
  "tag": "給与明細をチェック",
  "title": ["社会保険料を", "下げる改革"],
  "readings": {"給料日の方": "きゅうりょうびのかた", "31議席": "サンジュウイチ議席"},
  "scenes": [[3, "給与明細", "今日は給料日の方も多いかと思います。"]]
}
```

## 動画の作り方

- 直接使う場合は展開先で `python hotaru.py demo.json out`。標準のセットアップも自動で行います。準備だけなら `python hotaru.py --setup`、静止画だけなら `python hotaru.py demo.json out --cover`。
- 初回はネット接続と書き込み権限が必要です。Node.js 20以上と npm がなければ仮想環境に導入。音声合成、Canvas、FFmpeg、Remotion、日本語フォントを確認し、不足分を取得します。標準の描画は Canvas と FFmpeg を使い、Remotion 本体は拡張用に用意します。Remotion Studio・Chromium は標準出力には使いません。
- [台本例](demo.json) の各場面は「ポーズ番号、見出し、読み上げ文」の順。録音を使う場合は末尾に音声ファイルのパスを追加します。
- 透過WebPは pose1.json〜pose5.json に各2枚、計10枚を格納。口元の追加パーツは movie.cjs に内蔵。指さし、考える、案内、会釈、ガッツポーズの順です。胸に手を当てた場面では、声に合わせて口を動かしてから一度だけ会釈します。

| ファイル | 内容 |
|---|---|
| short.mp4 | 1080×1920、30fps、音声・字幕付き |
| thumbnail.png | 顔入りの縦型サムネイル |
| captions.srt | 字幕 |
| credits.txt | 標準音声の表記。公開時は説明欄に添えてください |

標準音声は HTS Voice Mei / MMDAgent Project Team, Nagoya Institute of Technology（[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）です。本人の音声を複製する機能はありません。本人の実際の発言と誤認されないよう、公開前に原稿や素材の権利を確認してください。
