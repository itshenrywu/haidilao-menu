# haidilao-menu

比對海底撈台灣各門市有賣哪些菜。資料來自[官方預點餐網站](https://hdlpreorder.superhi-tech.com/pre-order-h5/#/home/hant)。

```bash
npm install
npm run dev      # 開發
npm run crawl    # 重新抓菜單，寫入 public/data/menu.json
npm run build    # 輸出到 dist/
```

價格與規格預設隱藏：點表格裡的打勾可以看那家店的價格，要整張表都顯示就在「設定」裡打開。

「分享」會把目前的門市、價格設定和收藏放進網址的 `#` 後面，不經過伺服器。別人（或自己的另一台裝置）打開連結就會套用；如果那邊已經有設定，會先問過才取代。

任何一家門市抓失敗時，`npm run crawl` 會整個中止，保留原本的 `menu.json`。

## 部署

網站在 <https://haidilao-menu.henrywu.tw/>。推上 `main` 或每天早上 6 點（台北時間），GitHub Actions 會重新抓菜單、build，再部署到 `gh-pages`。抓失敗時不會部署，網站維持上一次的版本。

線上的菜單是部署時現抓的，不會寫回 repo，所以 repo 裡的 `menu.json` 只供本機開發用。
