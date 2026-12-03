import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const SUPABASE_URL = "https://yasnbvmngdxkukuxvafc.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlhc25idm1uZ2R4a3VrdXh2YWZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY4Mjc0MzUsImV4cCI6MjEwMjQwMzQzNX0.ht7XqIdRczGIdVE-oljEplFLEOHyxb7zZSI_pnDDP4w";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 1. 取得當前語系（改用 let，切換語系時才能更新）
let currentLang = localStorage.getItem('selectedLang') || 'zh-TW';
let mapTableName = currentLang === 'zh-CN' ? "地图" : "地圖";
let notesTableName = "建築備註";

function updateTableNames(lang) {
  mapTableName = lang === 'zh-CN' ? "地图" : "地圖";
  notesTableName = "建築備註";
}

// 多語系字典（包含繁中、簡中與動態城鎮名稱對照）
const translations = {
  'zh-TW': {
    pageTitle: "多區域地圖記錄系統",
    navBrand: "🗺️ 遊戲高樓系統",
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
    navBrand: "🗺️ 游戏高楼系统",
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
  currentLang = lang;
  updateTableNames(lang);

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
  {
    name: "勒威伯里",
    startRow: 25,
    endRow: 27,
    startCol: 4,
    endCol: 6,
    raid: { "zh-TW": "科默父子公司", "zh-CN": "科默父子公司" } // 若簡中不同，直接改這裡
  },
  {
    name: "阿奇布魯克",
    startRow: 25,
    endRow: 27,
    startCol: 7,
    endCol: 12,
    raid: { "zh-TW": "妮絲宅邸", "zh-CN": "妮丝宅邸" }
  },
  {
    name: "狼堡",
    startRow: 25,
    endRow: 27,
    startCol: 13,
    endCol: 15,
    raid: { "zh-TW": "賽克羅姆實驗室", "zh-CN": "赛克罗姆实验室" }
  }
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
function attachTreeNoteEditor(textarea) {
  const indentUnit = '│  '; // 每一層縮排單位（含垂直引導線與空白）
  const indentBlank = '   '; // 沒有垂直線時的同寬空白（與 indentUnit 等寬）

  function parseLine(line) {
    // 匹配前導的 (│   或空白)、分支符號(├─ 或 └─)、以及剩餘文字
    const match = line.match(/^((?:│\s*|\s{3})*)(├─\s*|└─\s*)?(.*)$/);
    const rawPrefix = match[1] || '';
    const branch = match[2] ? match[2].trim() : '';
    const content = match[3] || '';

    // 依前導寬度換算層級（0 代表無縮排的標題/大門）
    const level = branch
      ? Math.max(1, Math.round(rawPrefix.length / 3) + 1)
      : Math.round(rawPrefix.length / 3);

    return { rawPrefix, branch, content, level };
  }

  function rebuildLines(lines) {
    // 先把每一行拆成 { level, hasBranch, content }
    const nodes = lines.map((line) => {
      if (!line.trim()) return { empty: true, raw: line };
      const p = parseLine(line);
      // 若原本有分支符號，level 至少為 1；若原本無分支且有縮排，視為子層純文字或大項
      const hasBranch = Boolean(p.branch);
      const effectiveLevel = hasBranch ? Math.max(1, p.level) : p.level;
      return {
        empty: false,
        hasBranch,
        level: effectiveLevel,
        content: p.content,
        raw: line
      };
    });

    return nodes.map((node, idx) => {
      if (node.empty) return node.raw;
      if (!node.hasBranch) {
        // 沒有分支符號的行（如 1F、2F、3樓、實木），保持原樣或純空白縮排
        return node.raw;
      }

      // 判斷目前這個分支節點，後面是否還有「同層級」的兄弟節點
      let hasNextSibling = false;
      for (let i = idx + 1; i < nodes.length; i++) {
        if (nodes[i].empty) continue;
        // 遇到層級更淺的行（例如回到樓層或上一層），代表這個層級區塊結束
        if (nodes[i].level < node.level) {
          break;
        }
        if (nodes[i].level === node.level && nodes[i].hasBranch) {
          hasNextSibling = true;
          break;
        }
      }

      const branchSymbol = hasNextSibling ? '├─ ' : '└─ ';

      // 組裝前導線：第 1 層分支沒有前導縮排；第 2 層以上需看上一層是否還有後續兄弟節點決定要不要畫 │
      let prefix = '';
      for (let l = 1; l < node.level; l++) {
        let parentHasMore = false;
        for (let j = idx + 1; j < nodes.length; j++) {
          if (nodes[j].empty) continue;
          if (nodes[j].level < l) break;
          if (nodes[j].level === l && nodes[j].hasBranch) {
            parentHasMore = true;
            break;
          }
        }
        prefix += parentHasMore ? indentUnit : indentBlank;
      }

      return `${prefix}${branchSymbol}${node.content}`;
    });
  }

  textarea.addEventListener('keydown', (e) => {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const value = textarea.value;
    const lines = value.split('\n');

    const currentLineIdx = value.slice(0, start).split('\n').length - 1;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const currentParsed = parseLine(lines[currentLineIdx]);

    if (e.key === 'Tab') {
      e.preventDefault();

      const currentLevel = currentParsed.branch
        ? Math.max(1, currentParsed.level)
        : currentParsed.level;

      if (!e.shiftKey) {
        // 往內縮一層並轉為分支節點
        const nextLevel = currentParsed.branch ? currentLevel + 1 : Math.max(1, currentLevel + 1);
        const pad = '   '.repeat(Math.max(0, nextLevel - 1));
        lines[currentLineIdx] = `${pad}└─ ${currentParsed.content}`;
      } else {
        // 往外退一層
        if (currentParsed.branch && currentLevel > 1) {
          const prevLevel = currentLevel - 1;
          const pad = '   '.repeat(Math.max(0, prevLevel - 1));
          lines[currentLineIdx] = `${pad}└─ ${currentParsed.content}`;
        } else if (currentParsed.branch && currentLevel === 1) {
          // 退到最外層時移除符號，變回一般行（例如 實木）
          lines[currentLineIdx] = currentParsed.content;
        }
      }

      const updatedLines = rebuildLines(lines);
      const newValue = updatedLines.join('\n');
      const diff = newValue.length - value.length;

      textarea.value = newValue;
      textarea.selectionStart = textarea.selectionEnd = Math.max(lineStart, start + diff);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();

      const beforeCursor = value.slice(0, start);
      const afterCursor = value.slice(end);
      const currentLevel = currentParsed.branch ? Math.max(1, currentParsed.level) : 0;
      const pad = currentLevel > 0 ? '   '.repeat(currentLevel - 1) : '';
      const nextPrefix = currentParsed.branch ? `${pad}└─ ` : '';

      const combinedLines = `${beforeCursor}\n${nextPrefix}${afterCursor}`.split('\n');
      const updatedLines = rebuildLines(combinedLines);
      const newValue = updatedLines.join('\n');

      textarea.value = newValue;
      const prevLen = updatedLines.slice(0, currentLineIdx + 1).join('\n').length + 1;
      textarea.selectionStart = textarea.selectionEnd = prevLen + nextPrefix.length;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}

async function initAllMenus() {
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

  if (config.raid) {
  const isObj = typeof config.raid === "object";
  const twName = isObj ? config.raid["zh-TW"] : config.raid;
  const displayRaidName = isObj
    ? (config.raid[currentLang] || config.raid["zh-TW"] || config.raid["zh-CN"])
    : config.raid;

  // 用固定的 twName 當作 ID 的一部分，切換繁簡中時備註不會分家
  const noteDocId = `${menuKey}_raid_${twName}`;

  const raidBox = document.createElement("div");
  raidBox.className = "zone-section";
  raidBox.innerHTML = `
    <div class="zone-title">⚔️ Raid Building</div>
    <div class="building-card">
      <div class="building-header">
        <span class="building-title">🏢 ${displayRaidName}</span>
        <span class="building-type-badge" style="background:#7c2d12;color:#fdba74;">Raid</span>
      </div>
      <div class="notes-group">
        <label>${t.notesLabel}</label>
        <textarea class="notes-input" placeholder="${t.notesPlaceholder}"></textarea>
        <div class="save-status"></div>
      </div>
    </div>
  `;

  const textarea = raidBox.querySelector(".notes-input");
  const statusDiv = raidBox.querySelector(".save-status");
  attachTreeNoteEditor(textarea);

  // 讀取筆記
  supabase.from(notesTableName).select("備註").eq("ID", noteDocId).maybeSingle()
    .then(({ data }) => { if (data) textarea.value = data.備註 || ""; });

  // 離開自動儲存
  textarea.addEventListener("blur", async () => {
    statusDiv.textContent = t.saving;
    const { error } = await supabase.from(notesTableName).upsert({
      ID: noteDocId,
      菜單: menuKey,
      座標: "RAID",
      建築: displayRaidName,
      類型: "Raid",
      備註: textarea.value,
      上傳時間: new Date().toISOString()
    });
    statusDiv.textContent = error ? t.saveFail : t.saveSuccess;
    if (!error) setTimeout(() => { statusDiv.textContent = ""; }, 2000);
  });

  contentContainer.appendChild(raidBox);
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
              attachTreeNoteEditor(textarea);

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