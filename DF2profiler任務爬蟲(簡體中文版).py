from datetime import datetime
from bs4 import BeautifulSoup
import requests
from supabase import Client, create_client

# ==================================================
# Supabase 初始化設定
# ==================================================
SUPABASE_URL = "https://yasnbvmngdxkukuxvafc.supabase.co"  # 你的 Supabase 專案網址
SUPABASE_KEY = (
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlhc25idm1uZ2R4a3VrdXh2YWZjIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NjgyNzQzNSwiZXhwIjoyMTAyNDAzNDM1fQ.J8_-wob0tQWyoaTMOV5pMtFDBVJC6SDXw_KT4YOcb1A"  # 建議使用 service_role key 以擁有完整讀寫權限
)
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
TABLE_NAME = "tasks"  # 對應 Supabase 中的資料表名稱

# ==================================================
# 1. 爬蟲與資料處理邏輯
# ==================================================
URL = "https://df2profiler.com/gamemap/?sirius"
res = requests.get(URL)
soup = BeautifulSoup(res.text, "html.parser")

# 不包含主線任務
quest = soup.find_all("span",{"data-forever":"0","data-daily":"0"})

# 替換字符
def clean_text(text, replacements):
  for old, new in replacements:
    text = text.replace(old, new)
  return text


# 辨識任務類型
def get_task_type(mission_text):
  task_mapping = {
      "Blood Sample x4": "血液样本*4",
      "Blood Sample x5": "血液样本*5",
      "Blood Sample x6": "血液样本*6",
      "Human Remains": "人类遗骸",
      "Escape Stalker": "追灵者",
      "Challenges": "完成紫区",
      "Loot Buildings": "搜索物资",
      "Complete Mission": "完成任务",
      "Clear Escape": "逃出",
      "Exterminate": "歼灭",
      "Creep": "击杀头目",
      "Mother": "击杀头目",
      "Choir": "击杀头目",
      "Tendril": "击杀头目",
      "Titan": "击杀头目",
      "Hysteric": "击杀头目",
      "Twin": "击杀头目",
      "Finger Head": "击杀头目",
      "Reaper": "击杀头目",
      "Kill Boss ": "击杀头目",
      "Locate / Contact Person": "寻找活人",
      "Credit Card": "寻找死人",
      "Name Tag": "寻找死人",
      "ID Card": "寻找死人",
      "Wallet": "寻找死人",
      "Necklace": "寻找物品",
      "Pendant": "寻找物品",
      "Formula Milk": "寻找物品",
      "Ring": "寻找物品",
      "Wedding Ring": "寻找物品",
      "Engagement Ring": "寻找物品",
      "Inhaler": "寻找物品",
      "Insulin": "寻找物品",
      "Allergy Tablets": "寻找物品",
      "Anti Depressants": "寻找物品",
      "Wrist Watch": "寻找物品",
      "Broach": "寻找物品",
      "Burns Kit": "给东西",
      "Bandages": "给东西",
      "Iodine Tablets": "给东西",
      "Painkillers": "给东西",
      "Antibiotic": "给东西",
      "Champagne": "给东西",
      "Foie Gras": "给东西",
      "Single Malt Scotch": "给东西",
      "White Truffles": "给东西",
      "Beluga Caviar": "给东西",
      "Vintage Wine": "给东西",
      "Water": "给东西",
      "Tires": "给东西",
      "Exhaust": "给东西",
      "Fuel Injector": "给东西",
      "Roof Box": "给东西",
      "Cylinder Heads": "给东西",
      "MAC-11": "给东西",
      "Lock-17": "给东西",
      "Enfield": "给东西",
      "M14": "给东西",
      "Beta C4": "给东西",
      "Mannberg 500": "给东西",
      "CZ-83": "给东西",
      "Greening GLR": "给东西",
      "Mannberg 590M": "给东西",
      "Redfield Sitori": "给东西",
      "Webster 1942": "给东西",
      ".32 ACP": "给东西",
      "20 G": "给东西",
      "12 G": "给东西",
      "10 G": "给东西",
      "5.56mm": "给东西",
      "7.62mm": "给东西",
      "9mm": "给东西",
      "8mm Rifle": "给东西",
      ".38 Special": "给东西",
      ".45 Kolt": "给东西",
      ".40 SW": "给东西",
      ".357 Magnum": "给东西",
  }
  for key in task_mapping:
    if key in mission_text:
      return task_mapping[key]
  return "Unknown Task"


results = []
replacements = [
    ('Greywood Star Hotel', '灰木明星酒店'),
    ('Haverbrook Memorial Hospital', '哈沃布鲁克纪念医院'),
    ('Dallbow Police Department', '达尔博警察局'),
    ('RavenwallHeights', '拉文沃高地'),
    ('AlbandalePark', '阿班达尔公园'),
    ('Overwood', '木上村'),
    ('Greywood', '灰木镇'),
    ('Lerwillbury', '勒维尔伯里'),
    ('Dallbow', '达尔博'),
    ('Coopertown', '库珀镇'),
    ('RichbowHunt', '利奇波狩猎区'),
    ('Duntsville', '顿茨维尔镇'),
    ('Archbrook', '阿奇布鲁克'),
    ('WestMoledale', '西摩尔戴尔'),
    ('Dawnhill', '黎明岭'),
    ('Haverbrook', '哈沃布鲁克'),
    ('SouthMoorhurst', '南莫尔赫斯特'),
    ('Wolfstable', '狼堡'),
    ("&#039;", "'")
]

for mission in quest:
  giver_city_elem = mission.find("strong")
  if giver_city_elem and giver_city_elem.find_next("span"):
    giver_city = clean_text(
        giver_city_elem.find_next("span").get("data-district", ""), replacements
    )
    giver_building = clean_text(
        giver_city_elem.find_next("span").get("data-building", ""), replacements
    )
    giver_x_value = int(giver_city_elem.find_next("span").get("data-xcoord",""))
    giver_y_value = int(giver_city_elem.find_next("span").get("data-ycoord",""))
  else:
    giver_city, giver_building,giver_x_value,giver_y_value = "", "","",""

  mission_city = mission.get("data-district")
  if mission_city is not None:
    mission_city = clean_text(mission_city, replacements)
  mission_building = mission.get("data-building")
  if mission_building is not None:
    mission_building = clean_text(mission_building, replacements)
  mission_x_value = mission.get("data-xcoord")
  if mission_x_value is not None:
    mission_x_value = int(mission.get("data-xcoord"))
  mission_y_value = mission.get("data-ycoord")
  if mission_y_value is not None:
    mission_y_value = int(mission.get("data-ycoord"))

  # 根據 quest 類型抓取不同建築及城市
  def get_parameters(task_type):
    parameter_mapping = {
        "血液样本*4": (mission_building, mission_city,mission_x_value,mission_y_value),
        "血液样本*5": (mission_building, mission_city,mission_x_value,mission_y_value),
        "血液样本*6": (mission_building, mission_city,mission_x_value,mission_y_value),
        "人类遗骸": (mission_building, mission_city,mission_x_value,mission_y_value),
        "寻找活人": (mission_building, mission_city,mission_x_value,mission_y_value),
        "寻找死人": (mission_building, mission_city,mission_x_value,mission_y_value),
        "寻找物品": (mission_building, mission_city,mission_x_value,mission_y_value),
        "歼灭": (mission_building, mission_city,mission_x_value,mission_y_value),
        "击杀头目": (giver_building, giver_city,giver_x_value,giver_y_value),
        "给东西": (giver_building, giver_city,giver_x_value,giver_y_value),
        "追灵者": (giver_building, giver_city,giver_x_value,giver_y_value),
        "完成紫区": (giver_building, giver_city,giver_x_value,giver_y_value),
        "搜索物资": (giver_building, giver_city,giver_x_value,giver_y_value),
        "完成任务": (giver_building, giver_city,giver_x_value,giver_y_value),
        "逃出": (giver_building, giver_city,giver_x_value,giver_y_value)
    }
    return parameter_mapping.get(task_type, (None, None,None,None))


  task_type = get_task_type(mission.text)
  building, city ,x_value,y_value= get_parameters(task_type)

  if building and city and building not in [
      "灰木明星酒店",
      "哈沃布鲁克纪念医院",
      "达尔博警察局",
      "里维拉的藏身处",
      "惊惧宅邸",
  ]:
    results.append({
        "建築": building,
        "城市": city,
        "任務類型": task_type,
        "X":x_value,
        "Y":y_value,
        "時間": datetime.now().isoformat(),
        "狀態":None
    })

print(f"爬蟲完成，共抓取到 {len(results)} 筆任務資料。")

# ==================================================
# 2. 清空 Supabase 表格中的舊資料
# ==================================================
print(f"正在清空 '{TABLE_NAME}' 表格中的舊資料...")

# 透過條件刪除整張表所有資料（利用不可能符合的篩選條件）
supabase.table(TABLE_NAME).delete().neq(
    "building", "___NON_EXISTENT___"
).execute()

print("舊資料清理完成！\n")

# ==================================================
# 3. 批次上傳新資料至 Supabase
# ==================================================
print(f"開始上傳新的 {len(results)} 筆爬蟲資料...")

batch_size = 500
total_inserted = 0

for i in range(0, len(results), batch_size):
  batch = results[i : i + batch_size]
  supabase.table(TABLE_NAME).insert(batch).execute()
  total_inserted += len(batch)
  print(f"已上傳 {total_inserted} / {len(results)} 筆資料...")

print(
    f"全部完成！成功清空舊資料，並上傳 {total_inserted} 筆新資料至 Supabase。"
)