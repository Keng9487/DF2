import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const SUPABASE_URL = "https://yasnbvmngdxkukuxvafc.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlhc25idm1uZ2R4a3VrdXh2YWZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY4Mjc0MzUsImV4cCI6MjEwMjQwMzQzNX0.ht7XqIdRczGIdVE-oljEplFLEOHyxb7zZSI_pnDDP4w";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 多語系字典（包含繁中、簡中與動態城鎮名稱對照）
const translations = {
  'zh-TW': {
    pageTitle: "多區域地圖記錄系統",
    navBrand: "🗺️ 遊戲任務與高樓系統",
    navIndex: "主頁與地圖",
    navBuilding: "高樓資訊頁",
    mainHeading: "遊戲世界區域記錄系統",
    loading: "載入中...",
    coord: "座標",
    noData: "此座標無符合條件的建築資料",
    dbNotFound: "資料庫尚無資料",
    notesLabel: "Notes (筆記):",
    notesPlaceholder: "輸入備註（Shift + Enter 依游標字元距離換行，離開自動儲存）...",
    saving: "儲存中...",
    saveSuccess: "已儲存 ✓",
    saveFail: "儲存失敗 ✕",
    readFail: "讀取失敗",
    towns: {
      "灰木鎮": "灰木鎮",
      "丹茨維爾鎮": "丹茨維爾鎮",
      "南摩赫斯特": "南摩赫斯特",
      "勒威伯里": "勒威伯里",
      "阿奇布魯克": "阿奇布魯克",
      "狼堡": "狼堡"
    },
    "Industrial": "工業建築",
    "Apartment": "公寓",
    "Hospital": "醫院",
    "Police": "警察局",
    "Office": "辦公樓",
    "Hotel": "旅館"
  },
  'zh-CN': {
    pageTitle: "多区域地图记录系统",
    navBrand: "🗺️ 游戏任务与高楼系统",
    navIndex: "主页与地图",
    navBuilding: "高楼信息页",
    mainHeading: "游戏世界区域记录系统",
    loading: "加载中...",
    coord: "坐标",
    noData: "此坐标无符合条件的建筑资料",
    dbNotFound: "数据库尚无资料",
    notesLabel: "Notes (笔记):",
    notesPlaceholder: "输入备注（Shift + Enter 依光标字符距离换行，离开自动保存）...",
    saving: "保存中...",
    saveSuccess: "已保存 ✓",
    saveFail: "保存失败 ✕",
    readFail: "读取失败",
    towns: {
      "灰木鎮": "灰木镇",
      "丹茨維爾鎮": "顿茨维尔镇",
      "南摩赫斯特": "南莫尔赫斯特",
      "勒威伯里": "勒維尔伯里",
      "阿奇布魯克": "阿奇布鲁克",
      "狼堡": "狼堡"
    },
    "Industrial": "工业建筑",
    "Apartment": "公寓",
    "Hospital": "医院",
    "Police": "警察局",
    "Office": "办公楼",
    "Hotel": "旅馆"
  }
};

// 全域語言切換函式
window.switchLanguage = function(lang) {
  localStorage.setItem('selectedLang', lang);
  document.documentElement.setAttribute('lang', lang);

  // 更新靜態文字
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[lang] && translations[lang][key]) {
      el.textContent = translations[lang][key];
    }
  });

  // 重新渲染動態選單與城鎮名稱
  initAllMenus();
};

const allowedBuildingTypes = ["Industrial", "Apartment", "Hospital", "Police", "Office", "Hotel"];

const menuConfigs = [
  { name: "灰木鎮", startRow: 24, endRow: 24, startCol: 4, endCol: 6 },
  { name: "丹茨維爾鎮", startRow: 24, endRow: 24, startCol: 7, endCol: 12 },
  { name: "南摩赫斯特", startRow: 24, endRow: 24, startCol: 13, endCol: 15 },
  { name: "勒威伯里", startRow: 25, endRow: 27, startCol: 4, endCol: 6 },
  { name: "阿奇布魯克", startRow: 25, endRow: 27, startCol: 7, endCol: 12 },
  { name: "狼堡", startRow: 25, endRow: 27, startCol: 13, endCol: 15 }
];

const measureCanvas = document.createElement('canvas');
const measureCtx = measureCanvas.getContext('2d');

function getTextPixelWidth(text, textarea) {
  const style = window.getComputedStyle(textarea);
  measureCtx.font = style.font || `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return measureCtx.measureText(text).width;
}

function buildAlignedSpaces(targetWidth, textarea) {
  const spaceWidth = getTextPixelWidth(' ', textarea);
  if (!spaceWidth || spaceWidth <= 0) return '';

  // 四捨五入取得最接近上一行游標位置的半形空白數量
  const spaceCount = Math.max(0, Math.round(targetWidth / spaceWidth));
  return ' '.repeat(spaceCount);
}

// 特殊按鍵換行：繼承目前游標所在行「從行首到游標位置」的視覺字元距離
function attachCursorOffsetNewline(textarea) {
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const value = textarea.value;

      // 找出游標所在行起點，並取得「行首到游標位置」的字串
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const textBeforeCursorInLine = value.slice(lineStart, start);

      // 量測上一行該段文字的實際寬度，並換算成對應的空白距離
      const targetWidth = getTextPixelWidth(textBeforeCursorInLine, textarea);
      const padding = buildAlignedSpaces(targetWidth, textarea);
      const insertText = '\n' + padding;

      textarea.value = value.slice(0, start) + insertText + value.slice(end);

      // 將游標移到新行空白之後
      const nextCursorPos = start + insertText.length;
      textarea.selectionStart = textarea.selectionEnd = nextCursorPos;

      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}

async function initAllMenus() {
  const currentLang = localStorage.getItem('selectedLang') || 'zh-TW';
  const t = translations[currentLang] || translations['zh-TW'];

  const root = document.getElementById("menus-root");
  root.innerHTML = "";

  for (const config of menuConfigs) {
    const menuKey = config.name.toLowerCase().replace(/[^a-z0-9]/g, "_");
    const displayName = t.towns[config.name] || config.name;

    const mainAccordion = document.createElement("div");
    mainAccordion.className = "main-accordion";

    const mainHeader = document.createElement("div");
    mainHeader.className = "main-header";
    mainHeader.innerHTML = `
      <span>🏰 ${displayName} (${config.startRow}_${config.startCol} ~ ${config.endRow}_${config.endCol})</span>
      <span class="icon">＋</span>
    `;

    const mainContent = document.createElement("div");
    mainContent.className = "main-content";
    mainContent.innerHTML = `<div class="loading-text">${t.loading}</div>`;

    mainAccordion.appendChild(mainHeader);
    mainAccordion.appendChild(mainContent);
    root.appendChild(mainAccordion);

    mainHeader.addEventListener("click", () => {
      const isActive = mainAccordion.classList.contains("active");
      mainAccordion.classList.toggle("active");
      mainHeader.querySelector(".icon").textContent = isActive ? "＋" : "－";
    });

    loadMenuCoordinates(config, menuKey, mainContent, t);
  }
}

async function loadMenuCoordinates(config, menuKey, contentContainer, t) {
  contentContainer.innerHTML = "";

  // 1. 取得當前語系
  const currentLang = localStorage.getItem('selectedLang') || 'zh-TW';

  // 2. 根據不同語系動態決定 Supabase 資料表名稱
  let mapTableName = "地圖";       // 繁體中文預設
  let notesTableName = "建築備註"; // 繁體中文備註表

  if (currentLang === 'zh-CN') {
    mapTableName = "地图";       // 簡體中文地圖表名稱
    notesTableName = "建築備註"; // 簡體中文備註表名稱
  }

  for (let row = config.startRow; row <= config.endRow; row++) {
    for (let col = config.startCol; col <= config.endCol; col++) {
      const zoneId = `${row}_${col}`;

      const zoneSection = document.createElement("div");
      zoneSection.className = "zone-section";

      const zoneTitle = document.createElement("div");
      zoneTitle.className = "zone-title";
      zoneTitle.textContent = `${t.coord}：${zoneId}`;
      zoneSection.appendChild(zoneTitle);

      try {
        const { data: mapData, error: mapError } = await supabase
          .from(mapTableName)
          .select("建築")
          .eq("座標", zoneId)
          .maybeSingle();

        if (mapError) throw mapError;

        if (mapData && mapData.建築) {
          const rawBuildings = mapData.建築;
          let parsedBuildings = [];

          if (Array.isArray(rawBuildings)) {
            parsedBuildings = rawBuildings.map(b => {
              if (typeof b === 'string') {
                const match = b.match(/^(.*?)\s*\(([^)]+)\)$/);
                if (match) return { name: match[1].trim(), type: match[2].trim() };
              }
              return null;
            }).filter(Boolean);
          }

          const filteredBuildings = parsedBuildings.filter(b => allowedBuildingTypes.includes(b.type));

          if (filteredBuildings.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.style.cssText = "color: #6b7280; font-size: 13px; padding: 4px 0;";
            emptyMsg.textContent = t.noData;
            zoneSection.appendChild(emptyMsg);
          } else {
            for (const building of filteredBuildings) {
              const buildingName = building.name;
              const buildingType = building.type;

              // 建築類型翻譯
              const localizedBuildingType = t[buildingType] || buildingType;
              const noteDocId = `${menuKey}_${zoneId}_${buildingName.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_')}`;

              const buildingCard = document.createElement("div");
              buildingCard.className = "building-card";
              buildingCard.innerHTML = `
                <div class="building-header">
                  <span class="building-title">🏢 ${buildingName}</span>
                  <span class="building-type-badge">${localizedBuildingType}</span>
                </div>
                <div class="notes-group">
                  <label>${t.notesLabel}</label>
                  <textarea class="notes-input" placeholder="${t.notesPlaceholder}"></textarea>
                  <div class="save-status"></div>
                </div>
              `;

              const textarea = buildingCard.querySelector(".notes-input");
              const statusDiv = buildingCard.querySelector(".save-status");

              // 綁定特殊按鍵換行繼承游標字元距離
              attachCursorOffsetNewline(textarea);

              // 讀取筆記
              const { data: noteData } = await supabase
                .from(notesTableName)
                .select("備註")
                .eq("ID", noteDocId)
                .maybeSingle();

              if (noteData) textarea.value = noteData.備註 || "";

              // 儲存筆記
              textarea.addEventListener("blur", async () => {
                statusDiv.textContent = t.saving;
                const { error } = await supabase.from(notesTableName).upsert({
                  ID: noteDocId,
                  菜單: menuKey,
                  座標: zoneId,
                  建築: buildingName,
                  類型: buildingType,
                  備註: textarea.value,
                  上傳時間: new Date().toISOString()
                });

                if (error) {
                  console.error("儲存失敗:", error);
                  statusDiv.textContent = t.saveFail;
                } else {
                  statusDiv.textContent = t.saveSuccess;
                  setTimeout(() => { statusDiv.textContent = ""; }, 2000);
                }
              });

              zoneSection.appendChild(buildingCard);
            }
          }
        } else {
          const notFoundMsg = document.createElement("div");
          notFoundMsg.style.cssText = "color: #6b7280; font-size: 13px; padding: 4px 0;";
          notFoundMsg.textContent = `${t.dbNotFound} ${zoneId}`;
          zoneSection.appendChild(notFoundMsg);
        }
      } catch (err) {
        console.error(`讀取座標 ${zoneId} 失敗:`, err);
        const errMsg = document.createElement("div");
        errMsg.style.cssText = "color: #ef4444; font-size: 13px; padding: 4px 0;";
        errMsg.textContent = t.readFail;
        zoneSection.appendChild(errMsg);
      }

      contentContainer.appendChild(zoneSection);
    }
  }
}

// 頁面初次載入時初始化對應語系
window.addEventListener('DOMContentLoaded', () => {
  const savedLang = localStorage.getItem('selectedLang') || 'zh-TW';
  const selectEl = document.getElementById('langSelect');
  if (selectEl) selectEl.value = savedLang;
  switchLanguage(savedLang);
});