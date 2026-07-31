# 路順 AI · 桌面應用程式

輸入多個地址後，在地圖上標註地點，並自動排出比較順暢的開車路線。

支援 **Electron 桌面應用** 與網頁版。

## 功能

- 一次貼上多個地址（每行一個）
- 地圖標註起點 / 途經點 / 終點
- 以 OSRM Trip 優化停靠順序（道路距離）
- 可固定第一個地址為起點、可選擇回到起點
- Agent 對話式說明建議順序與預估距離／時間
- 桌面版：本機選單、匯出路線檔、自動保存地址設定

## 網頁開發

```bash
npm install
npm run dev
```

## 桌面應用程式

### 開發模式（熱重載）

```bash
npm install
npm run electron:dev
```

### 打包安裝檔

```bash
# 依目前系統打包（Linux → AppImage / deb）
npm run electron:build

# 只產生未打包的執行目錄（較快，方便測試）
npm run electron:build:dir
```

產出檔案在 `release/`：

| 平台 | 產物 |
|------|------|
| Linux | `.AppImage`、`.deb` |
| macOS | `.dmg` |
| Windows | NSIS 安裝程式 |

## 使用方式

1. 開啟應用程式
2. 左側貼上地址（每行一個）
3. 按「規劃最順路線」
4. 可用選單「檔案 → 匯出路線…」或工具列按鈕匯出

## 技術

- React + Vite
- Electron（桌面殼層）
- Leaflet / React-Leaflet（地圖）
- Photon（地址定位）
- OSRM（道路路線與順序優化）

地圖與路線服務使用公開 API，請適度使用、避免高頻率大量請求。
