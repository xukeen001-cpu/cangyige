---
name: "藏易閣｜水墨古卷"
description: "以明亮宣紙、淡墨山水與線裝命書呈現可信任的臺灣命理服務。"
colors:
  ink: "#2b342f"
  paper: "#f3ead6"
  paper-light: "#fbf5e7"
  scholar-green: "#304a3e"
  scholar-green-dark: "#22372f"
  cinnabar: "#9b5144"
  old-wood: "#5d493b"
  muted-text: "#716d61"
typography:
  display:
    fontFamily: "Noto Serif TC, serif"
    fontSize: "clamp(58px, 6.1vw, 88px)"
    fontWeight: 500
    lineHeight: 1.02
    letterSpacing: "-0.04em"
  body:
    fontFamily: "Noto Sans TC, Microsoft JhengHei, PingFang TC, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.95
rounded:
  seal: "2px"
  control: "2px"
  report: "12px"
spacing:
  xs: "8px"
  sm: "16px"
  md: "28px"
  lg: "56px"
  section: "104px"
components:
  button-primary:
    backgroundColor: "{colors.scholar-green}"
    textColor: "{colors.paper-light}"
    rounded: "{rounded.control}"
    padding: "13px 24px"
    height: "52px"
  button-primary-hover:
    backgroundColor: "{colors.scholar-green-dark}"
    textColor: "{colors.paper-light}"
    rounded: "{rounded.control}"
  input-manuscript:
    backgroundColor: "{colors.paper-light}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "49px"
---

# Design System: 藏易閣｜水墨古卷

## Overview

**Creative North Star: "文人案上的一冊命書"**

藏易閣首頁把網頁視為一冊在舊木案上展開的命書。使用者看見的不是科技儀表板，而是明亮、可閱讀、可保存的文化出版物；立體線裝書負責建立記憶，宣紙留白負責建立信任，朱砂只用來標出價格與關鍵節點。

整體保持安靜但不鬆散。主行動以墨綠呈現，表單像命籍，三段服務像展開的手卷。手機版改為嚴格單欄，仍保留書、卷軸與紙張的物質感。

**Key Characteristics:**

- 明亮宣紙基底與淡墨山水，不使用黑色全屏。
- 線裝書、舊木卷軸與朱砂印記形成可辨識的東方出版語言。
- NT$399 是首頁唯一的商業主焦點，免費排盤是清楚的次路徑。
- 控制項方正克制，避免玻璃擬態、發光、神像、龍紋與科技面板。

## Colors

色彩來自宣紙、墨、書齋木器與朱砂印泥，整頁維持同一個暖中性光線。

### Primary

- **書齋墨綠**：主要按鈕、選中狀態與細線，建立可靠而克制的行動層級。
- **深墨綠**：按鈕 hover 與需要更高對比的文字。

### Secondary

- **朱砂印泥**：價格、印章、章節字與少量重點。不可擴張成大面積背景。

### Neutral

- **陳年宣紙**：全頁基底與大面積留白。
- **命籍白紙**：表單與長卷的內容表面。
- **研墨黑**：主要標題與正文深色。
- **舊木褐**：卷軸端桿與實體物件陰影。
- **淡墨灰**：輔助文字與非主要說明。

**The Cinnabar Seal Rule.** 朱砂只標記價格、印章與少數章節節點；同一個視窗內不應同時出現多個大面積朱砂元素。

## Typography

**Display Font:** Noto Serif TC（serif fallback）  
**Body Font:** Noto Sans TC（Microsoft JhengHei、PingFang TC fallback）

**Character:** 標題採宋體結構呈現書卷感，正文採清楚的繁體中文黑體維持手機可讀性。兩者不以裝飾字形取代資訊層級。

### Hierarchy

- **Display**（500，clamp(58px, 6.1vw, 88px)，1.02）：首屏命書名稱，桌機最多兩行。
- **Headline**（500，clamp(36px, 4.6vw, 60px)，1.22-1.35）：免費排盤、三卷與結尾主張。
- **Title**（500，21-39px，1.3）：表單、章節與內容標題。
- **Body**（400，14-16px，1.8-1.95）：說明文字，正文控制在約 65-75 個拉丁字元的閱讀寬度內。
- **Label**（700-800，10-13px，0.12-0.16em）：價格說明、表單標籤與少量章節標記。

**The Two-Voice Rule.** 宋體只負責出版感與主要層級，操作與長文維持黑體；不可再加入第三種裝飾字體。

## Layout

桌機首屏採左右分割：左側是價值、價格與行動，右側以接近半屏的實體線裝書圖像建立記憶。免費排盤使用不對稱雙欄，左側解釋，右側命籍表單；三項服務共同放在一幅橫向長卷中。最大內容寬度約 1240px，主要段落以 56-112px 間距形成呼吸。

小於 900px 時首屏與免費排盤改為單欄；小於 680px 時所有表單欄位、CTA 與服務章節完整堆疊，左右留白 14-20px。手機不得產生橫向捲動，所有可見操作目標至少 44px。

## Elevation & Depth

深度主要由真實書本影像、紙張層次與木卷軸建立，不使用通用浮卡。表單命籍可使用帶方向的柔和陰影（0 20px 42px rgba(71, 57, 43, .12)）；CTA 只使用低對比下墜陰影，禁止零位移光暈。

**The Physical Depth Rule.** 只有紙張、書本、卷軸或操作狀態可以產生陰影；一般文字區塊保持平面。

## Shapes

首頁以接近直角的紙張與印章為主。商業 CTA 與表單控制項使用 2px 小圓角；既有報告內容可保留 12px 閱讀型圓角。膠囊只保留給開關與極小狀態，不得用於主要按鈕或大區塊。

## Components

### Buttons

- **Shape:** 近直角印刷框（2px）。
- **Primary:** 書齋墨綠底、命籍白字、雙線紙框，最小高度 52px。
- **Hover / Focus:** hover 改為深墨綠並上移 2px；focus 使用半透明朱砂 3px 外框；active 下沉 1px。
- **Text Link:** 透明底、墨綠文字與細底線，只用於次路徑。

### Cards / Containers

- **Corner Style:** 紙張與長卷近直角，不以卡片鋪滿頁面。
- **Background:** 命籍白紙或透明宣紙層。
- **Shadow Strategy:** 只給表單命籍與卷軸實體感。
- **Border:** 舊木色低對比 1px 邊線。

### Inputs / Fields

- **Style:** 透明白紙底、單一下底線、近直角。
- **Focus:** 底線轉為墨綠並加 2px 方向陰影，不使用發光。
- **Selected:** 性別選項採墨綠實底，未選擇維持紙色與細邊。

### Navigation

桌機導覽保持單行，品牌置左，免費排盤、399 命書、真人解盤與安裝置右。手機以品牌、NT$399 快捷入口及可用時的安裝按鈕組成 68px 內的頂列，不固定遮住內容。

### 命籍與長卷

出生表單上下以舊木橫桿收邊；三項服務共同置於一幅長卷，桌機水平分章、手機垂直分章。卷軸端桿是實體結構，不是一般卡片裝飾。

## Do's and Don'ts

### Do:

- **Do** 讓真實線裝命書圖像承擔首屏的主要視覺重量。
- **Do** 使用宣紙留白、細線與一個明確 CTA 建立層級。
- **Do** 在手機上維持單欄、44px 觸控目標與零橫向溢出。
- **Do** 用朱砂標出價格或印章，用墨綠表示可操作。

### Don't:

- **Don't** 使用黑色全屏、霓虹、外發光、玻璃擬態或科技儀表板。
- **Don't** 使用金色龍紋、神像、法陣、廉價古風花邊或誇張特效。
- **Don't** 把每一段內容都包成圓角卡片，或加入與書卷世界無關的紫藍漸層。
- **Don't** 更改八字演算法、規則庫、NT$399 價格、CTA 目的或既有路由來配合視覺。
