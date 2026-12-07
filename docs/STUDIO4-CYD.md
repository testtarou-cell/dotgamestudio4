# Studio 4 — CYDで試す

Studio 4はStudio 3のマップ、データベース、会話・戦闘、UI、素材、ブラウザ試遊、JSON入出力を引き継ぎます。

## ブラウザの見本

「短編見本：月灯りの渡し守」→「テストプレイ」。矢印で移動、Zで会話・決定、Xで戻る、Enterでメニュー。舟守と話し、東の橋で水鏡の影と戦い、月の社に火を戻します。セーブ・再開は試遊メニューから行えます。表紙と敵の絵はオリジナルの生成素材で、マップと歩行コマもこの作品用です。

## ESP32-2432S028RのdotGPプレビュー

- 対象はESP32-WROOM-32系、320×240 ILI9341互換、XPT2046抵抗膜タッチ、FAT32 microSD。USBが右に来る横向き、LCD SPI 20 MHz。
- ESP-IDF 5.5.1では firmware/cyd へ移動し、idf.py set-target esp32、idf.py build の順に実行します。Windowsの別経路は同フォルダーで pio run -e cyd（Espressif 32 8.0.0）。実機書き込み前には既存の全フラッシュをバックアップします。ESP-IDFの場合は idf.py -p COM3 flash monitor（COM番号は実機に合わせます）。
- 編集画面の「ESP32実機用出力」で .dotgp を作り、SDの /games に1作品だけ置きます。起動時にSDを読み、その後LCDを初期化します。未校正時は画面に出る3点を押します。十字で移動、Aで無条件の出口、SELECTで再校正。USBの w/a/s/d・e・c と、t/fの表示切替も使えます。
- 240×160を320×240に配置し、変更のない行は再送しません。SD読み込み、歩行、初期人物、無条件の出口までのプレビューです。会話・戦闘・セーブを含む全編はブラウザで遊べます。dotGPプレビューの実機FPSは未計測です。

## 既存のSDメニューに入れる4本目

「CYD FIELD TEST をダウンロード」で取れる CYDTEST.RPG は、4本対応の既存SDメニュー向けのオリジナルデータです。SDの /cyd_snes/CYDTEST.RPG に置きます。dotGPプレビュー用ファームウェアとは別で、ブラウザの物語・会話・戦闘をそのまま再生する形式ではありません。

## 公開と検査

mainからCloudflare Workersの dotgamestudio4 へ自動ビルド。Workerのドライランは npx --yes wrangler@4.168.0 deploy --dry-run。ferryman-browser.mjs で、タイトル、移動、会話、セーブ再開、戦闘、エンディングを実操作で通します。市販ゲームのROMや抽出した素材は配布しません。
