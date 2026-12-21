# 使用說明手冊

- `pfreading-manual.pdf`：PDF 說明手冊（A4，21 頁）
- `blogger.html`：Google Blogger 文章內容（行內樣式，貼到 Blogger 的「HTML 檢視」）。圖片指向 `https://pfreading.fun2young.com/docs/manual/img/`，合併到 main 並部署後才看得到。
- `img/`：截圖
- `build-manual.py`：由同一份內容產生 `manual.html` 與 `blogger.html`

重新產生：

```sh
python3 docs/manual/build-manual.py
node docs/manual/print-pdf.cjs "$PWD/docs/manual/manual.html" docs/manual/pfreading-manual.pdf   # 需 playwright
```
