"""產生「手相面相查詢」使用說明手冊：PDF 用的 manual.html 與 Google Blogger 用的 blogger.html。

用法：python3 docs/manual/build-manual.py
PDF：以 Chromium 列印 manual.html（見 README 或 print-pdf.cjs）。
"""
from pathlib import Path

HERE = Path(__file__).parent
SITE = "https://pfreading.fun2young.com"
IMG_BASE_BLOG = f"{SITE}/docs/manual/img/"

# 每節：(id, 標題, [區塊...])；區塊為 ("p", html) / ("ul", [項目]) / ("ol", [項目]) / ("img", 檔名, 圖說) / ("tip", html) / ("table", [[...]])
LEGENDS = {
 "01-home.jpg": [
  "功能切換列：首頁、新手模式、進階圖鑑，隨時可切換",
  "「開始看手面相 →」：進入新手六步驟流程",
  "「進入進階圖鑑 →」：直接進入完整圖鑑",
  "隱私提醒：照片與選項只在本機運算與記憶"
 ],
 "02-scope.jpg": [
  "步驟列：目前所在步驟以金色標示，走過的步驟可點回",
  "只看手相",
  "只看面相",
  "兩個都看（推薦）：手面交叉印證",
  "前往下一步：選主題"
 ],
 "03-topics.jpg": [
  "10 大主題按鈕，金色為已選取，可複選",
  "「全選 10 主題」／「只留預設 4 項」切換",
  "前往下一步：選模式"
 ],
 "04-mode.jpg": [
  "⚡ 快速看：只問關鍵題，並顯示題數",
  "🔍 完整看：涵蓋所有相關部位，並顯示題數",
  "前往下一步：取得資料"
 ],
 "05-photo.jpg": [
  "📷 開啟相機拍照",
  "📁 上傳照片（從相簿或電腦選取）",
  "📐 自動量測：本機 AI 量測比例特徵",
  "量測結果：顯示已自動量測的項目數",
  "開始問答：題數已扣掉自動量測的項目"
 ],
 "06-q1.jpg": [
  "題目名稱與觀察說明",
  "觀察位置提示，與右上角定位小圖對應",
  "真人對照圖與編號說明",
  "答案按鈕：點選最接近自己的特徵",
  "看不出來可先跳過，之後再補答",
  "前往下一題"
 ],
 "07-q5.jpg": [
  "作答進度列：「只補未答」與「直接看報告 →」",
  "A／B 真人對照照片（左 A、右 B）",
  "左右兩張照片的差異說明"
 ],
 "10-report-top.jpg": [
  "「本次聚焦」分頁：只看這次選的主題",
  "「🌐 通盤總覽」分頁：整合全部紀錄看 10 大主題",
  "修改回答：回到問答頁",
  "清空紀錄重測",
  "擴充按鈕：加看主題、升級完整版、加測手相或面相",
  "主題燈號總覽",
  "✨ 白話總結"
 ],
 "11-topic-card.jpg": [
  "主題燈號與標籤（如「有亮點・需微調」）",
  "主題摘要：這個主題的白話結論",
  "依據：部位與你選擇的特徵",
  "該條依據的燈號",
  "「為什麼？」：跳到圖鑑查看原始對照與解讀",
  "✨ 小建議：可以馬上做的生活建議"
 ],
 "14-why-atlas.jpg": [
  "「← 返回新手報告」：看完圖鑑後一鍵回到報告"
 ],
 "12-skipped.jpg": [
  "補答按鈕：點一下直接跳回該題"
 ],
 "13-report-all.jpg": [
  "「🌐 通盤總覽」分頁",
  "10 大主題燈號總覽"
 ],
 "09-home-resume.jpg": [
  "本機觀察紀錄提示（顯示已填手相、面相項目數）",
  "🌐 查看通盤報告",
  "繼續上次進度",
  "清空紀錄"
 ],
 "15-atlas-palm.jpg": [
  "手相／面相切換",
  "清除選擇：清掉圖鑑中的所有勾選",
  "右手／左手切換",
  "底圖切換：男手、女手、線條示意",
  "上傳照片對照（照片不會上傳）",
  "圖上部位標籤：點一下跳到該部位",
  "部位清單：依手型、指型、三大線、輔助線、掌丘分組"
 ],
 "16-atlas-detail.jpg": [
  "觀察位置小圖：金色標出要看的地方",
  "參考對照：真人 A／B 範例照片與說明",
  "放大檢視：全螢幕看對照圖",
  "特徵選項：點選觀察到的特徵",
  "解讀：選取後立即顯示白話解讀與性質"
 ],
 "18-lightbox.jpg": [
  "關閉（也可按 Esc）"
 ],
 "17-atlas-results.jpg": [
  "依部位逐條解讀",
  "依主題彙整（性格、事業、財運、感情婚姻、健康體力、家庭人際）"
 ],
 "19-atlas-face-align.jpg": [
  "✨ 自動對齊：AI 自動把照片貼合圖鑑",
  "✋ 拖曳移動照片",
  "⇋ 左右翻轉",
  "↺ 重設位置",
  "微調滑桿：左右、上下、縮放、旋轉、梯形",
  "✨ 本機自動量測"
 ],
 "20-measure.jpg": [
  "量測照片：標出髮際、眉、鼻、下巴等三停分界線",
  "量測數值與系統建議選項",
  "髮際線微調滑桿",
  "一鍵套用建議勾選"
 ]
}

SECTIONS = [
    ("intro", "一、這是什麼工具？", [
        ("p", "「手相面相查詢」是一個免安裝的繁體中文網頁工具。你只要對照圖鑑，勾選自己觀察到的掌紋與臉部特徵，就能看到整理自《神相全編》《麻衣相法》《柳莊相法》等傳統相書的白話解讀。"),
        ("ul", [
            "<b>手相</b>：27 個部位、112 種特徵（五行手型、指型、三大線、輔助線、掌丘）。",
            "<b>面相</b>：25 個部位、120 種特徵（三停、五官、十二宮、痣相）。",
            "<b>兩種用法</b>：跟著步驟走的「看手面相（新手）」，以及可自由探索的「進階學習（圖鑑）」。",
            "<b>完全本機運算</b>：照片、勾選與量測都只在你的瀏覽器裡處理，不會上傳到任何伺服器。",
        ]),
        ("p", f"開啟網址：<a href=\"{SITE}\">{SITE.replace('https://', '')}</a>。電腦、手機、平板的 Chrome 或 Safari 都能使用；拍照與自動量測需要在 HTTPS 網址下開啟（上面的正式網址即可）。"),
    ]),
    ("home", "二、首頁：選擇開始方式", [
        ("img", "01-home.jpg", "首頁有兩個入口：左邊是新手流程，右邊是進階圖鑑。"),
        ("ul", [
            "<b>👀 看手面相（新手）</b>：挑選想了解的主題，跟著圖卡一步步比對，30 秒到 2 分鐘就能拿到白話總結與建議。第一次使用建議從這裡開始。",
            "<b>📚 進階學習（圖鑑）</b>：完整的手相 27 部位與面相 25 部位互動圖鑑，適合想逐條對照古籍、自由探索的人。",
            "畫面上方的「🏠 首頁／👀 看手面相（新手）／📚 進階學習（圖鑑）」三個按鈕可以隨時切換。",
        ]),
    ]),
    ("novice", "三、新手模式：六個步驟拿到報告", [
        ("p", "點「開始看手面相 →」後，畫面上方會出現 ①～⑥ 的步驟列。已經走過的步驟可以直接點回去修改。"),
        ("h3", "步驟 ① 選範圍"),
        ("img", "02-scope.jpg", "選擇只看手相、只看面相，或兩個都看（推薦）。"),
        ("p", "兩個都看時，手相與面相會交叉印證，報告比較立體完整。"),
        ("h3", "步驟 ② 選主題"),
        ("img", "03-topics.jpg", "10 大生活主題可自由複選，預設勾選個性、感情婚姻、事業、財運。"),
        ("p", "主題包括：個性、感情婚姻、事業、財運、健康、人際貴人、子女、家庭六親、學業才華、晚運。右上角「全選 10 主題」可一次全選。建議第一次挑 1～4 個最在意的主題就好。"),
        ("h3", "步驟 ③ 選模式"),
        ("img", "04-mode.jpg", "快速看只問關鍵題，完整看涵蓋全部相關部位。"),
        ("ul", [
            "<b>⚡ 快速看（推薦新手）</b>：每個主題只問最關鍵的 3～5 個特徵。",
            "<b>🔍 完整看</b>：涵蓋選定主題的全部相關部位（含細紋與痣相）。",
            "卡片上會即時顯示目前設定共有幾題。之後在報告頁也能「升級完整版」只補新題。",
        ]),
        ("h3", "步驟 ④ 取得資料（可選拍照）"),
        ("img", "05-photo.jpg", "上傳或拍下手掌與正臉照片後按「📐 自動量測」，系統會先填好比例類題目。"),
        ("ul", [
            "<b>📷 開啟相機拍照</b>：手相預設後鏡頭、面相預設前鏡頭，畫面上有對齊輔助框；拍完立即關閉鏡頭。",
            "<b>📁 上傳照片</b>：從手機相簿或電腦選一張照片。",
            "<b>📐 自動量測</b>：用本機 AI 模型量測三停比例、印堂、田宅、口角、掌指比例、食指與無名指等項目。完成後會顯示「✅ 已自動量測 N 項特徵」，這些題目在問答時會自動帶入並跳過，右下角題數也會跟著減少。",
            "不想拍照也沒關係，可以直接按「開始問答」，全部用看圖對照的方式作答。",
        ]),
        ("tip", "拍照小技巧：手掌攤平、掌心朝上、五指微張、整隻手入鏡；臉部正面、不歪頭、光線均勻、瀏海不要遮住額頭。"),
        ("h3", "步驟 ⑤ 觀察問答"),
        ("img", "06-q1.jpg", "每題都有真人對照圖與編號說明，點選最接近你的選項即可。"),
        ("ul", [
            "題目上方顯示「手相／面相・第幾題」、進度條，以及這題對應的主題。",
            "右上角的小圖會高亮這題要看的位置（例如「整體手掌與手指輪廓」）。",
            "單選題點了答案會自動跳下一題；複選題選好後按「選好了，下一題 ›」。",
            "看不出來就按「看不出來，先跳過 →」，該部位會標成「尚未判斷」，不計入評分，之後可以補答。",
        ]),
        ("img", "07-q5.jpg", "A／B 對照題：左右兩張真人照片比較，下方文字說明差別。"),
        ("p", "作答一部分後，題目上方會出現進度列：「只補未答」可以只顯示還沒回答的題目，「直接看報告 →」可以提早看結果。"),
        ("h3", "步驟 ⑥ 結果報告"),
        ("img", "10-report-top.jpg", "報告上方：主題燈號總覽與「✨ 白話總結」。"),
        ("p", "每個主題會用燈號表示整體傾向："),
        ("table", [["燈號", "意思"], ["🟢 有利", "這個主題的特徵整體偏向優勢，適合順勢發揮"], ["🔵 平穩", "節奏穩健，按部就班就能累積"], ["🟡 留意", "有需要調整的地方，報告會給實用小建議"], ["⚪ 尚未判斷", "相關部位都跳過了，還沒有資料"]]),
        ("p", "標示「（初步）」或「覆蓋 xx%（初步參考）」表示該主題回答的部位還不多，補答後結論會更完整；「有亮點・需微調」表示同時有優勢與提醒。"),
    ]),
    ("report", "四、看懂報告細節", [
        ("img", "11-topic-card.jpg", "主題卡：每一條都列出部位、你選的特徵、燈號與白話解讀。"),
        ("ul", [
            "每一條依據都寫明「手相／面相 · 部位：你選的特徵」，右側是該條的燈號。",
            "標有「📷 自動量測」的，是由照片自動量測帶入的結果。",
            "「✨ 小建議」提供可以馬上做的生活建議。",
            "按「為什麼？」會跳到進階圖鑑的同一個部位，看原始對照圖與古籍解讀；看完按右上角「← 返回新手報告」回來。",
        ]),
        ("img", "14-why-atlas.jpg", "從報告按「為什麼？」跳到圖鑑後，右上角會出現「← 返回新手報告」。"),
        ("h3", "補答跳過的題目"),
        ("img", "12-skipped.jpg", "報告最下方列出所有尚未判斷的部位，點一下就能回去補答。"),
        ("p", "點「補答：…」會直接跳回那一題；如果那題屬於完整版或其他主題，系統會自動擴大範圍幫你找到它。補答後報告即時更新。"),
        ("h3", "想看更多？擴充按鈕"),
        ("ul", [
            "<b>＋ 加看其他主題</b>：加選主題，已回答的題目都會保留，只問新的題。",
            "<b>🔍 升級完整版（只補新題）</b>：從快速看升級成完整看，同樣只補沒問過的題。",
            "<b>＋ 加測面相／加測手相（合併報告）</b>：只看了一種時，可以再加另一種，合併成一份報告。",
            "<b>修改回答</b>回到問答頁；<b>🗑 清空紀錄重測</b>清除全部作答重新開始。",
        ]),
        ("h3", "本次聚焦 vs. 通盤總覽"),
        ("img", "13-report-all.jpg", "切到「🌐 通盤總覽」可一次看全部 10 大主題。"),
        ("p", "報告最上方有兩個分頁：「本次聚焦」只看這次選的主題；「🌐 通盤總覽」會整合你在這台裝置上填過的所有手相與面相項目，一次列出 10 大主題的燈號。"),
    ]),
    ("memory", "五、自動記憶：下次打開接著看", [
        ("img", "09-home-resume.jpg", "回到首頁時，會顯示偵測到的本機紀錄。"),
        ("p", "你的作答會自動記在這個瀏覽器裡（不會上傳）。下次打開首頁會出現「💾 偵測到本機觀察紀錄」，可以："),
        ("ul", [
            "<b>🌐 查看通盤報告 →</b>：直接看整合報告。",
            "<b>繼續上次進度</b>：回到上次停下的步驟。",
            "<b>清空紀錄</b>：刪除這台裝置上的作答紀錄。",
        ]),
        ("tip", "照片不會被記住：照片只存在當次瀏覽的記憶體中，關閉頁面後就消失，下次需要時請重新上傳。換手機或換瀏覽器時，紀錄也不會跟著過去。"),
    ]),
    ("atlas", "六、進階學習（圖鑑）", [
        ("img", "15-atlas-palm.jpg", "圖鑑模式：左邊是可點選的手掌圖，右邊是部位清單。"),
        ("ul", [
            "上方切換<b>手相／面相</b>；「清除選擇」清掉圖鑑中的所有勾選。",
            "左側圖上點任一部位標籤，或在右側清單點部位名稱，就會跳到那個部位。已勾選的部位會顯示 ✓ 與數量。",
            "手相可切換<b>✋ 右手／🤚 左手</b>（慣用手看後天、非慣用手看先天），以及底圖「男手 38 歲／女手 33 歲／線條示意」。",
            "面相底圖可選「男相 38 歲／女相 33 歲／中年 48 歲／晚年 62 歲／線條示意」或「我的照片」。",
        ]),
        ("h3", "部位細節與解讀"),
        ("img", "16-atlas-detail.jpg", "每個部位都有觀察位置說明、真人 A／B 對照圖與選項，選好後立刻顯示解讀。"),
        ("ul", [
            "上方「📍 觀察位置」小圖標出要看的地方，並說明怎麼看。",
            "「參考對照」是真人範例照片，按「放大檢視」可全螢幕看細節（按 Esc 或「關閉」離開）。",
            "選擇特徵後，下方立即顯示古籍白話解讀與性質（例如「平常」）。",
            "最下方「‹ 上一個部位／下一個部位 ›」可以依序逐一看完。",
        ]),
        ("img", "18-lightbox.jpg", "放大檢視對照圖。"),
        ("h3", "解讀彙整"),
        ("img", "17-atlas-results.jpg", "頁面下方：「依部位逐條解讀」與「依主題彙整」。"),
        ("p", "圖鑑模式下勾選的所有特徵，會在頁面下方依部位逐條列出，也會依性格、事業、財運、感情婚姻、健康體力、家庭人際自動分類彙整。"),
    ]),
    ("photo", "七、用自己的照片對照與量測", [
        ("p", "在圖鑑模式按「📷 上傳…照片對照（不上傳）」或「🎥 開鏡頭拍攝」，底圖會換成你的照片，圖鑑的部位線條會疊在照片上。"),
        ("img", "19-atlas-face-align.jpg", "照片對齊工具：自動對齊、拖曳、翻轉與滑桿微調。"),
        ("ul", [
            "<b>✨ 自動對齊</b>：本機 AI 偵測臉部輪廓與五官（手相為掌根與指根），自動把照片旋轉、縮放、平移貼合圖鑑線條。",
            "<b>✋ 拖曳移動照片</b>：直接用手指或滑鼠拖曳照片。",
            "<b>⇋ 左右翻轉</b>、<b>↺ 重設位置</b>。",
            "滑桿可微調<b>左右、上下、縮放、旋轉</b>；<b>梯形</b>用來修正由下往上仰拍造成的變形（往右拉讓照片上方變寬，往左拉讓上方變窄）。",
        ]),
        ("h3", "✨ 本機自動量測"),
        ("img", "20-measure.jpg", "量測建議卡：列出量測數值與系統建議的選項。"),
        ("ul", [
            "面相會量測三停比例、命宮（印堂）寬度、田宅宮、口角朝向，並檢查是否歪頭或側臉。",
            "手相會量測掌指比例、食指與無名指長短，並提醒照片是左手或右手。",
            "三停比例可用照片下方的「髮際線微調」滑桿修正瀏海或額高造成的誤差。",
            "確認後按「一鍵套用建議勾選」，就會把建議填進圖鑑。",
            "量測門檻為依真人底圖實測的經驗值，僅供參考；氣色、紋理等仍需自己看照片判斷。",
        ]),
    ]),
    ("mobile", "八、在手機上使用", [
        ("img2", "21-mobile-home.jpg", "22-mobile-q.jpg", "手機版首頁與問答畫面，版面會自動縮排成單欄。"),
        ("ul", [
            "手機直接用瀏覽器開啟網址即可，不用安裝 App。",
            "想像 App 一樣使用：Safari 按「分享 → 加入主畫面」，Chrome 按「⋮ → 加到主畫面」。",
            "看手相時，手機後鏡頭拍手掌最清楚；看面相可用前鏡頭自拍。",
        ]),
    ]),
    ("faq", "九、常見問題", [
        ("qa", "照片會被上傳嗎？", "不會。所有照片、勾選與量測都在你的瀏覽器本機運算；AI 模型也是由本站自行提供，不會連到其他網站。"),
        ("qa", "按「開啟相機」沒有反應？", "請確認是用 https 網址開啟，並允許瀏覽器使用相機。也可以改用「上傳照片」。"),
        ("qa", "自動量測顯示「未偵測到臉部／手掌」？", "換一張正面、光線均勻、五官清楚的照片；手相請掌心朝上、五指併攏微張、整隻手入鏡。"),
        ("qa", "左手還是右手？", "本工具採現代通行的「非慣用手看先天、慣用手看後天」，並註明傳統的「男左女右」。圖鑑可隨時切換左右手對照。"),
        ("qa", "結果準嗎？", "內容整理自傳統相書，作為文化參考與自我觀察的話題。面貌與掌紋會隨年齡、作息與心境改變，請勿用來做重大決定。"),
        ("qa", "想重新開始？", "在報告頁按「🗑 清空紀錄重測」，或在首頁按「清空紀錄」。"),
    ]),
    ("disclaimer", "十、免責聲明", [
        ("p", "本工具內容整理自《神相全編》《麻衣相法》《柳莊相法》等傳統相書，僅供娛樂與文化參考，不構成醫療、心理、婚姻或投資建議。所有選擇只在本機瀏覽器運算，不會上傳任何資料。"),
    ]),
]


def render(img_base, blog=False):
    """img_base：圖片網址前綴。blog=True 時全部用行內樣式（Blogger 會濾掉 <style>）。"""
    S = {
        "h2": "font-size:1.5em;color:#7a4b12;border-bottom:2px solid #e8c48a;padding-bottom:6px;margin:1.8em 0 .7em;",
        "h3": "font-size:1.2em;color:#333;margin:1.4em 0 .5em;",
        "p": "line-height:1.85;margin:.6em 0;",
        "fig": "margin:1em 0 1.4em;text-align:center;",
        "img": "max-width:100%;height:auto;border:1px solid #ccc;border-radius:8px;",
        "cap": "font-size:.9em;color:#666;margin-top:.4em;",
        "tip": "background:#fff6e5;border-left:4px solid #e0a43a;padding:10px 14px;border-radius:6px;line-height:1.8;margin:1em 0;",
        "table": "border-collapse:collapse;margin:.8em 0;width:100%;",
        "td": "border:1px solid #ddd;padding:7px 10px;text-align:left;",
        "th": "border:1px solid #ddd;padding:7px 10px;background:#f6efe3;text-align:left;",
        "li": "line-height:1.8;margin:.25em 0;",
        "legend": "list-style:none;padding:10px 14px;margin:.6em 0 0;text-align:left;background:#f7f3ec;border-radius:8px;",
        "legli": "line-height:1.7;margin:.3em 0;font-size:.95em;",
        "num": "display:inline-block;width:22px;height:22px;line-height:22px;border-radius:50%;background:#ff3b30;color:#fff;text-align:center;font-weight:bold;font-size:13px;margin-right:8px;",
    }
    st = (lambda k: f' style="{S[k]}"') if blog else (lambda k: "")
    out = []
    fig_no = 0
    for sid, title, blocks in SECTIONS:
        out.append(f'<section id="{sid}"><h2{st("h2")}>{title}</h2>')
        for b in blocks:
            kind = b[0]
            if kind == "p":
                out.append(f"<p{st('p')}>{b[1]}</p>")
            elif kind == "h3":
                out.append(f"<h3{st('h3')}>{b[1]}</h3>")
            elif kind in ("ul", "ol"):
                out.append(f"<{kind}>" + "".join(f"<li{st('li')}>{x}</li>" for x in b[1]) + f"</{kind}>")
            elif kind == "img":
                fig_no += 1
                legend = LEGENDS.get(b[1], [])
                leg = ""
                if legend:
                    items = "".join(f'<li{st("legli")}><span{st("num")} class="num">{k}</span>{t}</li>' for k, t in enumerate(legend, 1))
                    leg = f'<ol class="legend"{st("legend")}>{items}</ol>'
                out.append(f'<figure{st("fig")}><img src="{img_base}{b[1]}" alt="圖 {fig_no}：{b[2]}"{st("img")} loading="lazy"><figcaption{st("cap")}><b>圖 {fig_no}</b>　{b[2]}</figcaption>{leg}</figure>')
            elif kind == "img2":
                fig_no += 1
                w = ' style="width:46%;max-width:46%;height:auto;border:1px solid #ccc;border-radius:8px;margin:0 1%;"' if blog else ' class="half"'
                out.append(f'<figure{st("fig")}><img src="{img_base}{b[1]}" alt="{b[3]}"{w} loading="lazy"><img src="{img_base}{b[2]}" alt="{b[3]}"{w} loading="lazy"><figcaption{st("cap")}><b>圖 {fig_no}</b>　{b[3]}</figcaption></figure>')
            elif kind == "tip":
                out.append(f'<div class="tip"{st("tip")}>💡 {b[1]}</div>')
            elif kind == "table":
                head, *rows = b[1]
                out.append(f"<table{st('table')}><tr>" + "".join(f"<th{st('th')}>{h}</th>" for h in head) + "</tr>" +
                           "".join("<tr>" + "".join(f"<td{st('td')}>{c}</td>" for c in r) + "</tr>" for r in rows) + "</table>")
            elif kind == "qa":
                out.append(f"<p{st('p')}><b>Q：{b[1]}</b><br>A：{b[2]}</p>")
        out.append("</section>")
    return "\n".join(out)


TOC = "".join(f'<li><a href="#{sid}">{title}</a></li>' for sid, title, _ in SECTIONS)

CSS = """
@page { size: A4; margin: 16mm 15mm 18mm; }
body { font-family: "Noto Sans CJK TC", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif; color: #222; font-size: 11pt; }
h1 { font-size: 26pt; margin: 0; color: #5a3608; }
h2 { font-size: 16pt; color: #7a4b12; border-bottom: 2px solid #e8c48a; padding-bottom: 4px; margin: 0 0 10px; break-after: avoid; }
section { break-before: page; }
h3 { font-size: 12.5pt; color: #333; margin: 16px 0 6px; break-after: avoid; }
p, li { line-height: 1.75; }
figure { margin: 10px 0 14px; text-align: center; }
figure img { break-after: avoid; }
figure img { max-width: 100%; max-height: 105mm; border: 1px solid #bbb; border-radius: 6px; }
figure img.half { width: 46%; max-height: 120mm; object-fit: contain; margin: 0 1%; }
figcaption { font-size: 10pt; color: #444; margin-top: 5px; }
figcaption b { color: #7a4b12; }
.legend { list-style: none; padding: 6px 12px; margin: 6px 0 0; text-align: left; background: #f7f3ec; border-radius: 6px; font-size: 10pt; }
.legend li { line-height: 1.55; margin: 3px 0; }
.legend .num { display: inline-block; width: 17px; height: 17px; line-height: 17px; border-radius: 50%; background: #ff3b30; color: #fff; text-align: center; font-weight: bold; font-size: 9pt; margin-right: 6px; }
.tip { background: #fff6e5; border-left: 4px solid #e0a43a; padding: 8px 12px; border-radius: 4px; break-inside: avoid; }
table { border-collapse: collapse; width: 100%; break-inside: avoid; }
td, th { border: 1px solid #ccc; padding: 5px 8px; text-align: left; }
th { background: #f6efe3; }
a { color: #8a5a1a; }
.cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; text-align: center; }
.cover .sub { font-size: 14pt; color: #555; margin: 12px 0 30px; }
.cover img { width: 70%; margin: 0 auto; border: 1px solid #bbb; border-radius: 8px; }
.cover .meta { margin-top: 26px; color: #777; font-size: 10.5pt; }
.toc { break-before: page; }
.toc ol { list-style: none; padding: 0; font-size: 13pt; }
.toc li { margin: 9px 0; border-bottom: 1px dotted #ccc; padding-bottom: 4px; }
.toc a { color: #333; text-decoration: none; }
"""


def main():
    manual = f"""<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><title>手相面相查詢 使用說明手冊</title><style>{CSS}</style></head><body>
<div class="cover"><div style="font-size:40pt">✋🙂</div><h1>手相面相查詢</h1><div class="sub">使用說明手冊</div>
<img src="img/01-home.jpg" alt="首頁"><div class="meta">{SITE.replace('https://', '')}<br>2026 年 12 月版 · 本機運算 · 照片不上傳</div></div>
<div class="toc"><h2>目錄</h2><ol>{TOC}</ol></div>
{render("img/")}
</body></html>"""
    (HERE / "manual.html").write_text(manual, encoding="utf-8")

    blog_intro = f"""<p style="line-height:1.85;">想知道自己的掌紋、五官在傳統相書裡怎麼說嗎？「<a href="{SITE}">手相面相查詢</a>」是一個免安裝、完全在瀏覽器本機運算的繁體中文工具，照片不會上傳。這篇用實際畫面一步步帶你從第一次打開，到看懂報告、使用進階圖鑑與照片量測。</p>
<p style="text-align:center;margin:1.2em 0;"><a href="{SITE}" style="display:inline-block;background:#e6c28a;color:#2a1a05;padding:10px 22px;border-radius:8px;text-decoration:none;font-weight:bold;">👉 立即開啟手相面相查詢</a></p>
<!--more-->
<div style="background:#f7f3ec;border-radius:8px;padding:12px 18px;margin:1em 0;"><b>本文目錄</b><ol style="line-height:1.9;margin:.4em 0;">{TOC}</ol></div>"""
    blog = blog_intro + "\n" + render(IMG_BASE_BLOG, blog=True) + f"""
<p style="text-align:center;margin:2em 0 1em;"><a href="{SITE}" style="display:inline-block;background:#e6c28a;color:#2a1a05;padding:10px 22px;border-radius:8px;text-decoration:none;font-weight:bold;">👉 開始看手面相</a></p>"""
    (HERE / "blogger.html").write_text(blog, encoding="utf-8")
    print("wrote manual.html, blogger.html")


if __name__ == "__main__":
    main()
