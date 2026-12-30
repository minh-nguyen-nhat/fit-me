// Fit Me — Lightweight Zero-Dependency i18n Module (Auto / English / Tiếng Việt)
// Default mode is "auto" (follows device/browser language: vi* -> "vi", otherwise "en").

(function (root) {
  let currentMode = "auto"; // "auto" | "en" | "vi"

  function detectDeviceLang() {
    try {
      const langs =
        (typeof navigator !== "undefined" &&
          (Array.isArray(navigator.languages) && navigator.languages.length
            ? navigator.languages
            : navigator.language
              ? [navigator.language]
              : [])) ||
        [];
      const first = String(langs[0] || "en").toLowerCase();
      return first.startsWith("vi") ? "vi" : "en";
    } catch {
      return "en";
    }
  }

  function resolveLang(mode = currentMode) {
    if (mode === "vi" || mode === "en") return mode;
    return detectDeviceLang();
  }

  function setMode(mode) {
    currentMode = mode === "vi" || mode === "en" ? mode : "auto";
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.lang = resolveLang(currentMode);
    }
    return currentMode;
  }

  function getMode() {
    return currentMode;
  }

  function getLang() {
    return resolveLang(currentMode);
  }

  function isVi() {
    return getLang() === "vi";
  }

  function pick(enVal, viVal) {
    return isVi() ? viVal : enVal;
  }

  const DICT = {
    en: {
      // Bottom Nav & Headers
      "nav.plan": "Plan",
      "nav.training": "Training",
      "nav.exercises": "Exercises",
      "nav.nutrition": "Body",
      "nav.report": "Report",
      "sub.plan": "Plan & Weekly Schedule",
      "sub.training": "Training Sessions",
      "sub.exercises": "Gym & Calisthenics Exercises",
      "sub.nutrition": "Body, InBody & Meals",
      "sub.report": "Progress & Analytics",
      "sub.history": "Workout History",

      // Settings Modal
      "settings.title": "Settings & Backup",
      "settings.language": "Language",
      "settings.languageDesc": "Auto follows your device language ({lang})",
      "settings.langAuto": "Auto",
      "settings.langEn": "English",
      "settings.langVi": "Tiếng Việt",
      "settings.unit": "Weight Unit",
      "settings.unitDesc": "Display weights in kilograms or pounds",
      "settings.appearance": "Appearance",
      "settings.appearanceDesc": "Auto: Light 06:00–18:00 • Dark 18:00–06:00",
      "settings.auto": "Auto",
      "settings.light": "Light",
      "settings.dark": "Dark",
      "settings.sound": "Timer Chimes",
      "settings.soundDesc": "Subtle sound when timers finish",
      "settings.on": "On",
      "settings.off": "Off",
      "settings.export": "Export Backup (JSON)",
      "settings.exportDesc": "Save plans, custom exercises & logs",
      "settings.exportBtn": "Export",
      "settings.import": "Import Backup (JSON)",
      "settings.importDesc": "Restore a previously exported file",
      "settings.importBtn": "Import",
      "settings.reset": "Reset All Data",
      "settings.resetDesc": "Clear history, logs, and custom items",
      "settings.resetBtn": "Reset",

      // Home Widget
      "home.nutTitle": "Nutrition Today",
      "home.nutOpen": "Open →",
      "home.nutAlerts": "{count} InBody alert(s) active in Schedule",
      "home.nutCal": "Cal",

      // Nutrition Sub-nav & Dates
      "nut.tabToday": "Today",
      "nut.tabGoal": "Goals",
      "nut.tabInBody": "InBody",
      "nut.today": "Today ({d})",
      "nut.yesterday": "Yesterday ({d})",
      "nut.tomorrow": "Tomorrow ({d})",
      "nut.kcalLeft": "kcal left",
      "nut.kcalOver": "kcal over",
      "nut.quickScan": "Scan InBody",
      "nut.targetBase": "Base target ({goal})",
      "nut.ecoHeader": "CARBON FOOTPRINT & ECO-SCORE",
      "nut.ecoEquiv": "≈ motorbike {km} km",
      "nut.ecoLegend": "Green < 3.0 kg • Yellow 3.0–5.5 kg • Red > 5.5 kg CO₂e/day",
      "nut.mealLogTitle": "Meal Log",
      "nut.aiQuickLogBtn": "✨ AI Quick-Log",
      "nut.aiQuickLogTitle": "AI Meal Quick-Log",
      "nut.aiQuickLogSub": "Describe a Vietnamese dish (e.g. \"1 tô phở bò tái nạm\") or snap a food photo.",
      "nut.aiQuickLogPlaceholder": "e.g. 1 dĩa cơm tấm sườn trứng ốp la...",
      "nut.aiQuickLogPhoto": "Add food photo (optional)",
      "nut.aiQuickLogAnalyze": "Estimate Macros",
      "nut.aiQuickLogAnalyzing": "Estimating...",
      "nut.aiQuickLogAdd": "Add to {slot}",
      "nut.aiQuickLogSaveFood": "Also save to My Foods for offline reuse",
      "nut.aiQuickLogAdded": "Added {name} ({kcal} kcal) to {slot}",
      "ib.coachBtn": "✨ AI Coach",
      "ib.coachRunning": "Analyzing...",
      "ib.coachTitle": "AI Workout Plan Coach",
      "ib.coachSub": "Personalized picks matched to your real Fit Me library & sessions",
      "ib.viewHistory": "View full InBody history →",
      "ib.sheetTitle": "InBody Tips & Adjustments",
      "ib.tapToGuide": "Tap an exercise to view form guide or add to a session",
      "ib.addToSession": "+ Add to session",
      "ib.pickSession": "Choose session to add",
      "ib.addedToSession": "Added {name} to {session}",
      "nut.mealLogSub": "Tap a meal to search Vietnamese dishes, copy yesterday, or use AI Quick-Log",
      "nut.newCustomFood": "+ Custom Food",
      "nut.copyYesterday": "↺ Yesterday",
      "nut.addFood": "+ Add",
      "nut.noItems": "No items logged yet",
      "nut.swapChip": "Swap to <strong>{w}g {name}</strong> ({p}g P) • Save <strong>{saved} kg CO₂e</strong>",
      "nut.swapModalChip": "Swap to <strong>{w}g {name}</strong> ({p}g P, {co2} kg) • Save <strong>{saved} kg CO₂e</strong>",
      "nut.swapModalTitle": "🌱 Smart Swap — Same protein, lower emissions:",
      "nut.searchPlaceholder": "Search foods (e.g. chicken, beef, lentils, potato...)",
      "nut.allCats": "All",
      "nut.noFoodsFound": "No matching foods found.",
      "nut.pickFoodHint": "Select a food above to enter weight (g)",
      "nut.weightLabel": "Weight (g):",
      "nut.addToSlot": "Add to {slot}",
      "nut.customBadge": "Custom",
      "nut.customFoodTitle": "Create Custom Food",
      "nut.foodName": "Food Name",
      "nut.foodNamePh": "e.g. Low-fat Chicken Pho",
      "nut.foodCat": "Category",
      "nut.per100g": "Values per 100g:",
      "nut.saveFood": "Save Food",
      "nut.toastEnterFood": "Enter food name",
      "nut.toastAdded": "Added {w}g {name}",
      "nut.toastCopied": "Copied {count} item(s) from yesterday",
      "nut.toastSwapped": "Swapped to {w}g {name} (saved {saved} kg CO₂e)",
      "nut.toastSavedFood": "Saved \"{name}\"",
      "nut.toastSavedTarget": "Saved target: {kcal} kcal",

      // Nutrition Setup
      "setup.title": "Body Metrics",
      "setup.subInbody": "Prioritizing BMR from InBody ({bmr} kcal)",
      "setup.subInbodyDate": "Using InBody BMR ({bmr} kcal • {date})",
      "setup.syncInbodyBtn": "↻ Sync InBody",
      "setup.syncInbodyOutdated": "Profile differs from your latest InBody ({date})",
      "setup.syncInbodyDone": "Synced {w} kg, {pbf}% fat & BMR from InBody ({date})",
      "setup.subAuto": "Auto-fills when you scan an InBody sheet",
      "setup.weight": "Weight (kg)",
      "setup.height": "Height (cm)",
      "setup.age": "Age",
      "setup.gender": "Gender",
      "setup.male": "Male",
      "setup.female": "Female",
      "setup.pbf": "Body Fat % (PBF, optional)",
      "setup.activity": "Activity Level",
      "setup.reduceRest": "Reduce <strong>-100 kcal</strong> from Carbs on Rest Days",
      "setup.goalTitle": "Choose Your Goal",
      "setup.goalSub": "Automatically sets your daily Calories, Protein, Carbs & Fat",
      "setup.inbodySuggested": "InBody pick",
      "setup.previewTitle": "Projected Daily Target",
      "setup.targetLabel": "Target",
      "setup.ecoGreen": "CO₂e Green",
      "setup.saveBtn": "Save & Apply Target",
      "setup.methodInbody": "InBody Sheet",
      "setup.methodKatch": "Katch-McArdle (PBF)",
      "setup.methodMifflin": "Mifflin-St Jeor",

      // InBody Progress & Alerts
      "ib.title": "InBody Scan",
      "ib.sub": "Track body composition & get personalized training tips",
      "ib.scanNew": "📸 Scan New",
      "ib.score": "InBody Score",
      "ib.weight": "Weight",
      "ib.smm": "Muscle",
      "ib.pbf": "Body Fat %",
      "ib.trendTitle": "Progress Trend",
      "ib.needTwoScans": "Need at least 2 InBody scans to render a trend chart.",
      "ib.segTitle": "Segmental Lean Analysis ({date})",
      "ib.viewDrive": "View photo ↗",
      "ib.arms": "Left / Right Arm",
      "ib.legs": "Left / Right Leg",
      "ib.trunk": "Trunk Lean",
      "ib.trunkFat": "Trunk Fat / Visceral",
      "ib.emptyTitle": "No InBody data yet",
      "ib.emptyDesc": "Upload a photo of your InBody sheet or try a sample scan to see personalized insights.",
      "ib.loadDemo": "Try Sample Scan",
      "ib.alertsTitle": "Alerts & Exercise Recommendations",
      "ib.alertsSub": "Reminder banners appear automatically at the top of Live Workouts",
      "ib.noAlerts": "No muscle imbalance or fat alerts yet. Scan a new InBody sheet to analyze.",
      "ib.applied": "✓ Shown",
      "ib.apply": "Show in Workout",
      "ib.suggestedEx": "Suggested exercises:",
      "ib.rule": "Rule:",
      "ib.toastApplied": "Showing this reminder inside matching workouts",
      "ib.toastHidden": "Hidden reminder from workout sessions",

      // InBody Scan & Review Modals
      "ib.scanModalTitle": "Scan InBody Sheet",
      "ib.step1": "Choose or take a photo of your sheet",
      "ib.dropHint": "Tap to choose an InBody photo",
      "ib.dropSub": "Supports JPG and PNG images",
      "ib.choosePhoto": "Choose Photo",
      "ib.takePhoto": "Take Photo",
      "ib.photoReady": "Photo ready to scan",
      "ib.preparing": "Preparing photo...",
      "ib.keyMissingHint": "Automatic scanning is not enabled on this build yet. Try the sample scan or open Advanced options below.",
      "ib.saveDrive": "Back up photo to my Google Drive",
      "ib.analyzeBtn": "✨ Scan Photo",
      "ib.analyzing": "Reading your sheet...",
      "ib.demoLink": "Or try a sample InBody scan",
      "ib.advancedTitle": "Advanced options",
      "ib.customKeyLabel": "Optional personal AI key",
      "ib.customKeyHint": "Stored only on this device.",
      "ib.apiPh": "Paste your key",
      "ib.jsonSectionTitle": "Import from text (JSON)",
      "ib.jsonIntro": "If you already extracted your sheet elsewhere, paste the JSON result below.",
      "ib.copyPrompt": "Copy scan prompt",
      "ib.copiedPrompt": "Copied prompt to clipboard!",
      "ib.parseBtn": "Review imported data",
      "ib.toastDriveSaved": "Photo backed up to Google Drive",
      "ib.toastDriveSkipped": "Skipped Drive backup",
      "ib.toastScanError": "Could not scan photo",
      "ib.reviewTitle": "Review InBody Metrics",
      "ib.reviewHint": "Red-bordered fields could not be read clearly. Please check before tapping <strong>Save & Apply</strong>.",
      "ib.scanDate": "Scan Date",
      "ib.bfm": "Body Fat Mass (kg)",
      "ib.bmr": "BMR (kcal)",
      "ib.vf": "Visceral Fat (Lv)",
      "ib.wcSection": "Weight Control",
      "ib.wcTarget": "Target",
      "ib.wcFat": "Fat Control",
      "ib.wcMus": "Muscle Control",
      "ib.slSection": "Segmental Lean (kg)",
      "ib.sfSection": "Segmental Fat (kg)",
      "ib.leftArm": "Left Arm",
      "ib.rightArm": "Right Arm",
      "ib.trunkLbl": "Trunk",
      "ib.leftLeg": "Left Leg",
      "ib.rightLeg": "Right Leg",
      "ib.manualPh": "Enter manually",
      "ib.saveApply": "✓ Save & Apply to Fit Me",
      "ib.toastSaved": "Saved InBody • Pick: {goal} ({kcal} kcal) • {count} alert(s)",
    },

    vi: {
      // Bottom Nav & Headers
      "nav.plan": "Kế hoạch",
      "nav.training": "Buổi tập",
      "nav.exercises": "Bài tập",
      "nav.nutrition": "Cơ thể",
      "nav.report": "Báo cáo",
      "sub.plan": "Kế hoạch & Lịch tuần",
      "sub.training": "Buổi tập & Mẫu tập",
      "sub.exercises": "Thư viện bài tập Gym & Calisthenics",
      "sub.nutrition": "Cơ thể, InBody & Ăn uống",
      "sub.report": "Tiến độ & Phân tích",
      "sub.history": "Lịch sử tập luyện",

      // Settings Modal
      "settings.title": "Cài đặt & Sao lưu",
      "settings.language": "Ngôn ngữ",
      "settings.languageDesc": "Tự động theo ngôn ngữ máy ({lang})",
      "settings.langAuto": "Theo máy",
      "settings.langEn": "English",
      "settings.langVi": "Tiếng Việt",
      "settings.unit": "Đơn vị cân nặng",
      "settings.unitDesc": "Hiển thị cân nặng theo kg hoặc lb",
      "settings.appearance": "Giao diện",
      "settings.appearanceDesc": "Tự động: Sáng 06:00–18:00 • Tối 18:00–06:00",
      "settings.auto": "Tự động",
      "settings.light": "Sáng",
      "settings.dark": "Tối",
      "settings.sound": "Âm báo hẹn giờ",
      "settings.soundDesc": "Phát chuông nhẹ khi hết giờ nghỉ",
      "settings.on": "Bật",
      "settings.off": "Tắt",
      "settings.export": "Xuất sao lưu (JSON)",
      "settings.exportDesc": "Lưu kế hoạch, bài tập tự tạo & lịch sử",
      "settings.exportBtn": "Xuất file",
      "settings.import": "Nhập sao lưu (JSON)",
      "settings.importDesc": "Khôi phục từ file đã xuất trước đó",
      "settings.importBtn": "Nhập file",
      "settings.reset": "Đặt lại dữ liệu",
      "settings.resetDesc": "Xóa toàn bộ lịch sử, log & mục tự tạo",
      "settings.resetBtn": "Đặt lại",

      // Home Widget
      "home.nutTitle": "Dinh dưỡng hôm nay",
      "home.nutOpen": "Mở →",
      "home.nutAlerts": "{count} lưu ý InBody đang áp dụng vào Lịch tập",
      "home.nutCal": "Calo",

      // Nutrition Sub-nav & Dates
      "nut.tabToday": "Hôm nay",
      "nut.tabGoal": "Mục tiêu",
      "nut.tabInBody": "InBody",
      "nut.today": "Hôm nay ({d})",
      "nut.yesterday": "Hôm qua ({d})",
      "nut.tomorrow": "Ngày mai ({d})",
      "nut.kcalLeft": "kcal còn lại",
      "nut.kcalOver": "vượt kcal",
      "nut.quickScan": "Quét InBody",
      "nut.targetBase": "Target cơ bản ({goal})",
      "nut.ecoHeader": "CARBON FOOTPRINT & ECO-SCORE",
      "nut.ecoEquiv": "≈ lái xe máy {km} km",
      "nut.ecoLegend": "Xanh < 3.0 kg • Vàng 3.0–5.5 kg • Đỏ > 5.5 kg CO₂e/ngày",
      "nut.mealLogTitle": "Nhật ký bữa ăn",
      "nut.aiQuickLogBtn": "✨ Nhập nhanh AI",
      "nut.aiQuickLogTitle": "Nhập món ăn bằng AI",
      "nut.aiQuickLogSub": "Gõ tên món Việt (VD: \"1 tô phở bò tái nạm\") hoặc chụp ảnh mâm cơm.",
      "nut.aiQuickLogPlaceholder": "VD: 1 dĩa cơm tấm sườn trứng ốp la...",
      "nut.aiQuickLogPhoto": "Chụp/chọn ảnh món ăn (tuỳ chọn)",
      "nut.aiQuickLogAnalyze": "Ước tính Macro",
      "nut.aiQuickLogAnalyzing": "Đang ước tính...",
      "nut.aiQuickLogAdd": "Thêm vào {slot}",
      "nut.aiQuickLogSaveFood": "Lưu vào Món của tôi để dùng lại offline",
      "nut.aiQuickLogAdded": "Đã thêm {name} ({kcal} kcal) vào {slot}",
      "ib.coachBtn": "✨ AI Coach",
      "ib.coachRunning": "Đang phân tích...",
      "ib.coachTitle": "AI Coach gợi ý theo chỉ số thực",
      "ib.coachSub": "Chọn đúng bài có sẵn trong thư viện & lịch tập của bạn",
      "ib.viewHistory": "Xem lịch sử InBody đầy đủ →",
      "ib.sheetTitle": "Lưu ý & Gợi ý từ InBody",
      "ib.tapToGuide": "Chạm vào bài tập để xem hướng dẫn hoặc thêm vào buổi tập",
      "ib.addToSession": "+ Thêm vào buổi tập",
      "ib.pickSession": "Chọn buổi tập muốn thêm",
      "ib.addedToSession": "Đã thêm {name} vào {session}",
      "nut.mealLogSub": "Chạm để tìm món Việt, sao chép hôm qua hoặc dùng Nhập nhanh AI",
      "nut.newCustomFood": "+ Món tự tạo",
      "nut.copyYesterday": "↺ Hôm qua",
      "nut.addFood": "+ Thêm",
      "nut.noItems": "Chưa có món ăn nào",
      "nut.swapChip": "Đổi sang <strong>{w}g {name}</strong> ({p}g P) • Tiết kiệm <strong>{saved} kg CO₂e</strong>",
      "nut.swapModalChip": "Đổi sang <strong>{w}g {name}</strong> ({p}g P, {co2} kg) • Tiết kiệm <strong>{saved} kg CO₂e</strong>",
      "nut.swapModalTitle": "🌱 Smart Swap — Giữ nguyên Protein, giảm phát thải:",
      "nut.searchPlaceholder": "Tìm món (VD: thit bo, uc ga, dau lang, khoai lang...)",
      "nut.allCats": "Tất cả",
      "nut.noFoodsFound": "Không tìm thấy món phù hợp.",
      "nut.pickFoodHint": "Chọn 1 món ở trên để nhập khối lượng (g)",
      "nut.weightLabel": "Khối lượng (g):",
      "nut.addToSlot": "Thêm vào {slot}",
      "nut.customBadge": "Tự tạo",
      "nut.customFoodTitle": "Thêm thực phẩm tự tạo",
      "nut.foodName": "Tên món ăn",
      "nut.foodNamePh": "VD: Phở gà ít béo",
      "nut.foodCat": "Nhóm thực phẩm",
      "nut.per100g": "Giá trị trên 100g:",
      "nut.saveFood": "Lưu thực phẩm",
      "nut.toastEnterFood": "Nhập tên món ăn",
      "nut.toastAdded": "Đã thêm {w}g {name}",
      "nut.toastCopied": "Đã chép {count} món từ hôm qua",
      "nut.toastSwapped": "Đã đổi sang {w}g {name} (tiết kiệm {saved} kg CO₂e)",
      "nut.toastSavedFood": "Đã lưu \"{name}\"",
      "nut.toastSavedTarget": "Đã lưu mục tiêu: {kcal} kcal",

      // Nutrition Setup
      "setup.title": "Thông số cơ thể",
      "setup.subInbody": "Đang ưu tiên BMR từ InBody ({bmr} kcal)",
      "setup.subInbodyDate": "Đang dùng BMR từ InBody ({bmr} kcal • {date})",
      "setup.syncInbodyBtn": "↻ Đồng bộ InBody",
      "setup.syncInbodyOutdated": "Thông số đang khác phiếu InBody gần nhất ({date})",
      "setup.syncInbodyDone": "Đã đồng bộ {w} kg, {pbf}% mỡ & BMR từ InBody ({date})",
      "setup.subAuto": "Tự động điền khi bạn quét phiếu InBody",
      "setup.weight": "Cân nặng (kg)",
      "setup.height": "Chiều cao (cm)",
      "setup.age": "Tuổi",
      "setup.gender": "Giới tính",
      "setup.male": "Nam",
      "setup.female": "Nữ",
      "setup.pbf": "% Mỡ (PBF, tuỳ chọn)",
      "setup.activity": "Cường độ vận động",
      "setup.reduceRest": "Ngày nghỉ (Rest Day) tự giảm <strong>-100 kcal</strong> từ Carbs",
      "setup.goalTitle": "Chọn mục tiêu (Goal Matrix)",
      "setup.goalSub": "Tự động phân bổ Calo, Protein, Carbs & Fat theo chuẩn thể hình",
      "setup.inbodySuggested": "InBody gợi ý",
      "setup.previewTitle": "Dự tính Target hằng ngày",
      "setup.targetLabel": "Mục tiêu",
      "setup.ecoGreen": "CO₂e Xanh",
      "setup.saveBtn": "Lưu & Áp dụng Target",
      "setup.methodInbody": "Phiếu InBody",
      "setup.methodKatch": "Katch-McArdle (PBF)",
      "setup.methodMifflin": "Mifflin-St Jeor",

      // InBody Progress & Alerts
      "ib.title": "Quét InBody",
      "ib.sub": "Theo dõi chỉ số cơ thể & nhận gợi ý tập luyện phù hợp",
      "ib.scanNew": "📸 Quét phiếu mới",
      "ib.score": "Điểm InBody",
      "ib.weight": "Cân nặng",
      "ib.smm": "Cơ bắp",
      "ib.pbf": "% Mỡ",
      "ib.trendTitle": "Xu hướng tiến độ",
      "ib.needTwoScans": "Cần ít nhất 2 lần đo InBody để vẽ biểu đồ xu hướng.",
      "ib.segTitle": "Phân tích cơ theo vùng ({date})",
      "ib.viewDrive": "Xem ảnh ↗",
      "ib.arms": "Tay trái / phải",
      "ib.legs": "Chân trái / phải",
      "ib.trunk": "Cơ thân",
      "ib.trunkFat": "Mỡ thân / Nội tạng",
      "ib.emptyTitle": "Chưa có dữ liệu InBody",
      "ib.emptyDesc": "Tải ảnh phiếu InBody hoặc thử dữ liệu mẫu để xem gợi ý tập luyện.",
      "ib.loadDemo": "Dùng phiếu mẫu",
      "ib.alertsTitle": "Cảnh báo & Gợi ý bài tập",
      "ib.alertsSub": "Banner nhắc nhở sẽ hiển thị trực tiếp đầu màn hình Live Workout",
      "ib.noAlerts": "Chưa có cảnh báo lệch cơ / mỡ nào. Quét phiếu InBody mới để phân tích.",
      "ib.applied": "✓ Đang hiện",
      "ib.apply": "Hiện trong buổi tập",
      "ib.suggestedEx": "Bài tập gợi ý:",
      "ib.rule": "Quy tắc:",
      "ib.toastApplied": "Đang hiện nhắc nhở này trong buổi tập tương ứng",
      "ib.toastHidden": "Đã ẩn nhắc nhở khỏi buổi tập",

      // InBody Scan & Review Modals
      "ib.scanModalTitle": "Quét phiếu InBody",
      "ib.step1": "Chọn hoặc chụp ảnh phiếu InBody",
      "ib.dropHint": "Chạm để chọn ảnh phiếu InBody",
      "ib.dropSub": "Hỗ trợ ảnh JPG và PNG",
      "ib.choosePhoto": "Chọn từ thư viện",
      "ib.takePhoto": "Chụp ảnh",
      "ib.photoReady": "Ảnh đã sẵn sàng để quét",
      "ib.preparing": "Đang chuẩn bị ảnh...",
      "ib.keyMissingHint": "Tính năng quét tự động chưa được bật sẵn trên bản chạy này. Bạn có thể dùng phiếu mẫu hoặc mở Tùy chọn nâng cao bên dưới.",
      "ib.saveDrive": "Sao lưu ảnh gốc lên Google Drive",
      "ib.analyzeBtn": "✨ Quét phiếu InBody",
      "ib.analyzing": "Đang đọc chỉ số...",
      "ib.demoLink": "Hoặc dùng phiếu mẫu để xem thử",
      "ib.advancedTitle": "Tùy chọn nâng cao",
      "ib.customKeyLabel": "Khóa AI cá nhân (tùy chọn)",
      "ib.customKeyHint": "Chỉ lưu trên thiết bị này.",
      "ib.apiPh": "Dán khóa của bạn",
      "ib.jsonSectionTitle": "Nhập từ văn bản (JSON)",
      "ib.jsonIntro": "Nếu bạn đã trích xuất chỉ số từ nơi khác, hãy dán nội dung JSON vào bên dưới.",
      "ib.copyPrompt": "Copy hướng dẫn quét",
      "ib.copiedPrompt": "Đã copy vào clipboard!",
      "ib.parseBtn": "Kiểm tra dữ liệu đã nhập",
      "ib.toastDriveSaved": "Đã sao lưu ảnh lên Google Drive",
      "ib.toastDriveSkipped": "Đã bỏ qua sao lưu Google Drive",
      "ib.toastScanError": "Không thể quét ảnh này",
      "ib.reviewTitle": "Xác nhận số liệu InBody",
      "ib.reviewHint": "Các ô viền đỏ chưa đọc rõ. Vui lòng kiểm tra trước khi bấm <strong>Lưu & Áp dụng</strong>.",
      "ib.scanDate": "Ngày đo",
      "ib.bfm": "Khối lượng mỡ (kg)",
      "ib.bmr": "BMR (kcal)",
      "ib.vf": "Mỡ nội tạng (Lv)",
      "ib.wcSection": "Kiểm soát cân nặng (Weight Control)",
      "ib.wcTarget": "Mục tiêu",
      "ib.wcFat": "Giảm mỡ",
      "ib.wcMus": "Tăng cơ",
      "ib.slSection": "Cơ theo vùng (Segmental Lean kg)",
      "ib.sfSection": "Mỡ theo vùng (Segmental Fat kg)",
      "ib.leftArm": "Tay trái",
      "ib.rightArm": "Tay phải",
      "ib.trunkLbl": "Thân",
      "ib.leftLeg": "Chân trái",
      "ib.rightLeg": "Chân phải",
      "ib.manualPh": "Nhập tay",
      "ib.saveApply": "✓ Lưu & Áp dụng vào Fit Me",
      "ib.toastSaved": "Đã lưu InBody • Gợi ý: {goal} ({kcal} kcal) • {count} lưu ý",
    },
  };

  function t(key, vars) {
    const lang = getLang();
    let str = (DICT[lang] && DICT[lang][key]) || DICT.en[key] || key;
    if (vars && typeof vars === "object") {
      Object.keys(vars).forEach((k) => {
        str = str.replace(new RegExp(`\\{${k}\\}`, "g"), String(vars[k]));
      });
    }
    return str;
  }

  // =========================================================================
  // FULL-APP VIETNAMESE TRANSLATION LAYER (Exact UI Map + Dynamic Patterns)
  // Applied safely only when resolved language is "vi".
  // =========================================================================
  const VI_EXACT = {
    // Header, Sync, Install PWA
    "Google Cloud Sync": "Đồng bộ Google Cloud",
    "Sign in with Google": "Đăng nhập bằng Google",
    "Sign in with Google to auto-sync workouts, plans, custom exercises & weight logs across your devices.":
      "Đăng nhập Google để tự động đồng bộ lịch tập, kế hoạch, bài tập tự tạo & cân nặng giữa các thiết bị.",
    "Sign Out": "Đăng xuất",
    "↑ Push Now": "↑ Đẩy lên Cloud",
    "↓ Pull Cloud": "↓ Tải từ Cloud",
    "Synced": "Đã đồng bộ",
    "Syncing…": "Đang đồng bộ…",
    "Connecting…": "Đang kết nối…",
    "Offline": "Ngoại tuyến",
    "Error": "Lỗi",
    "Local only": "Chỉ lưu máy",
    "Not synced yet": "Chưa đồng bộ",
    "Install Fit Me on Mobile": "Cài Fit Me lên điện thoại",
    "Add to your home screen for offline workouts & saved history.":
      "Thêm vào màn hình chính để tập offline & lưu lịch sử.",
    "iPhone Safari: tap Share → Add to Home Screen. Android Chrome: menu → Install App.":
      "iPhone Safari: nhấn Chia sẻ → Thêm vào MH chính. Android Chrome: menu → Cài đặt ứng dụng.",
    "Install": "Cài đặt",
    "PWA Ready": "Sẵn sàng PWA",
    "Cloud Sync": "Đồng bộ Cloud",
    "Toggle theme": "Đổi giao diện",
    "Settings": "Cài đặt",
    "Resume →": "Tiếp tục →",
    "Active Workout": "Buổi tập đang chạy",

    // Days of Week
    "Sunday": "Chủ nhật",
    "Monday": "Thứ Hai",
    "Tuesday": "Thứ Ba",
    "Wednesday": "Thứ Tư",
    "Thursday": "Thứ Năm",
    "Friday": "Thứ Sáu",
    "Saturday": "Thứ Bảy",
    "Sun": "CN",
    "Mon": "T2",
    "Tue": "T3",
    "Wed": "T4",
    "Thu": "T5",
    "Fri": "T6",
    "Sat": "T7",
    "Today": "Hôm nay",

    // Plan View
    "Rest & Recovery": "Nghỉ ngơi & Phục hồi",
    "Rest / Active recovery day": "Ngày nghỉ / Phục hồi nhẹ",
    "Recharge today or jump into any training session.": "Nghỉ ngơi hồi phục hoặc chọn một buổi tập bất kỳ.",
    "Start Now": "Bắt đầu ngay",
    "Train Again": "Tập lại",
    "Pick Session": "Chọn buổi tập",
    "Start": "Bắt đầu",
    "Again": "Tập lại",
    "✓ Finished": "✓ Hoàn thành",
    "This Week": "Tuần này",
    "Week Time": "Thời gian tuần",
    "Total Logged": "Tổng buổi tập",
    "Training Plans": "Kế hoạch tập luyện",
    "Switch, create, or organize your schedule": "Chuyển đổi, tạo mới hoặc sắp xếp lịch tập",
    "+ New Plan": "+ Kế hoạch mới",
    "Edit": "Sửa",
    "Delete": "Xóa",
    "Weekly Schedule": "Lịch tập tuần",
    "Next →": "Tiếp →",
    "Tap \"+ Add\" on any day to assign a training session": "Nhấn \"+ Thêm\" ở bất kỳ ngày nào để gắn buổi tập",
    "+ Add": "+ Thêm",
    "Plan Name": "Tên kế hoạch",
    "Goal / Notes": "Mục tiêu / Ghi chú",
    "Save Changes": "Lưu thay đổi",
    "Delete Plan?": "Xóa kế hoạch?",
    "Cancel": "Hủy",

    // Training View & Session Builder
    "Training Sessions": "Các buổi tập",
    "+ Custom Session": "+ Buổi tự tạo",
    "+ Create Custom Session": "+ Tạo buổi tự tạo",
    "+ Create New Custom Session": "+ Tạo buổi tập tự tạo mới",
    "⊞ Templates": "⊞ Mẫu buổi tập",
    "◎ Level Guide": "◎ Tư vấn cấp độ",
    "Session Templates": "Mẫu buổi tập mặc định",
    "Recreate any deleted default session or add a fresh copy generated for the selected difficulty.":
      "Khôi phục buổi mặc định đã xóa hoặc thêm bản sao mới theo độ khó bạn chọn.",
    "Suggest Workout Difficulty": "Gợi ý độ khó tập luyện",
    "Recommended Mode": "Chế độ khuyến nghị",
    "Apply to Default Sessions": "Áp dụng cho buổi mặc định",
    "Deadlift Max / Working Weight (kg)": "Mức tạ Deadlift (kg)",
    "Max Push-Ups (reps)": "Số lần chống đẩy tối đa (reps)",
    "Max Pull-Ups (reps)": "Số lần kéo xà tối đa (reps)",
    "Default": "Mặc định",
    "Custom": "Tự tạo",
    "Favorites": "Yêu thích",
    "★ Favorites": "★ Yêu thích",
    "↻ Regenerate": "↻ Tạo lại bài",
    "All custom sessions are pinned in ★ Favorites above.": "Tất cả buổi tự tạo đã được ghim ở mục ★ Yêu thích phía trên.",
    "All default sessions are pinned in ★ Favorites above.": "Tất cả buổi mặc định đã được ghim ở mục ★ Yêu thích phía trên.",
    "No exercises yet. Tap Edit to add exercises.": "Chưa có bài tập. Nhấn Sửa để thêm bài.",
    "No exercises added yet.": "Chưa thêm bài tập nào.",
    "Add exercises to the session first.": "Hãy thêm bài tập vào buổi tập trước.",
    "Session": "Buổi tập",
    "Exercises": "Bài tập",
    "Mobility": "Khởi động & Giãn cơ",
    "Easy": "Dễ",
    "Medium": "Vừa",
    "Hard": "Khó",
    "Update Session Targets?": "Cập nhật mục tiêu buổi tập?",
    "Keep Old": "Giữ cũ",
    "Apply All Sets": "Áp dụng tất cả set",
    "New": "Mới",
    "Old": "Cũ",
    "Duplicate": "Nhân bản",
    "Swap": "Đổi",
    "Replace": "Thay thế",
    "GET READY": "CHUẨN BỊ",
    "Get into position": "Vào tư thế chuẩn bị",
    "Get ready — timer starts automatically": "Sẵn sàng — giờ sẽ tự chạy",
    "Hands-free • Alarm & vibrate when done": "Rảnh tay • Chuông & rung khi hết giờ",
    "Setup:": "Chuẩn bị:",
    "Tap for full guide (?)": "Chạm xem hướng dẫn đầy đủ (?)",
    "Start Now →": "Bắt đầu ngay →",
    "↺ Restart": "↺ Chạy lại",
    "⏸ Pause": "⏸ Tạm dừng",
    "▶ Resume": "▶ Tiếp tục",
    "Done ✓": "Xong ✓",
    "✎ Note": "✎ Ghi chú",
    "Prep:": "Chuẩn bị:",
    "Replace Exercise": "Thay thế bài tập",
    "Remove": "Xóa",
    "Close": "Đóng",
    "Done": "Xong",
    "Done All": "Xong hết",
    "Skip": "Bỏ qua",
    "Undo": "Hoàn tác",
    "Clear": "Xóa",
    "Reset Default": "Đặt lại mặc định",
    "Reset filters": "Xóa bộ lọc",
    "Save": "Lưu",
    "Add": "Thêm",
    "Added": "Đã thêm",
    "Available": "Sẵn có",
    "Apply": "Áp dụng",
    "Got It": "Đã hiểu",

    // Exercises Library
    "All": "Tất cả",
    "All Equipment": "Mọi thiết bị",
    "All Focus Areas": "Mọi nhóm cơ",
    "All Other Exercises": "Các bài tập khác",
    "Gym": "Gym",
    "Calisthenics": "Calisthenics",
    "Cardio": "Cardio",
    "Warm-Up": "Khởi động",
    "Stretch": "Giãn cơ",
    "Focus Match": "Khớp nhóm cơ",
    "★ Recommended": "★ Đề xuất",
    "Tap multiple": "Chọn nhiều",
    "Browse Exercises": "Duyệt bài tập",
    "+ Add Custom Exercise": "+ Thêm bài tự tạo",
    "Exercise Name *": "Tên bài tập *",
    "Body Part / Focus Area *": "Nhóm cơ chính *",
    "Equipment *": "Thiết bị *",
    "Count By *": "Tính theo *",
    "Category": "Phân loại",
    "Reps": "Lần (Reps)",
    "Timer": "Thời gian",
    "Time": "Thời gian",
    "Preparation": "Chuẩn bị",
    "Preparation (optional)": "Chuẩn bị (tùy chọn)",
    "Execution": "Thực hiện",
    "Key Tips": "Lưu ý quan trọng",
    "Notes / Key Tips (optional)": "Ghi chú / Mẹo kỹ thuật (tùy chọn)",
    "Secondary muscles:": "Cơ phụ:",
    "✎ Personal Notes (auto-saved)": "✎ Ghi chú cá nhân (tự lưu)",
    "Quick-Log a Set": "Ghi nhanh 1 set",
    "Quick Log": "Ghi nhanh",
    "+ Log Now": "+ Ghi ngay",
    "Log": "Ghi",
    "Guide": "Hướng dẫn",
    "Records": "Kỷ lục",
    "No exercises match your filters.": "Không có bài tập khớp bộ lọc.",
    "No matching exercises found.": "Không tìm thấy bài tập phù hợp.",
    "No matching exercises.": "Không tìm thấy bài tập.",
    "No matching drills found.": "Không tìm thấy bài bổ trợ phù hợp.",
    "No matching exercises. Try clearing search or filters.": "Không có kết quả. Hãy thử xóa tìm kiếm hoặc bộ lọc.",
    "No matching exercises. Try switching focus area or equipment to All.": "Không có kết quả. Hãy thử chuyển bộ lọc về Tất cả.",
    "No exact focus matches yet. Switch to All or Smart.": "Chưa có bài khớp tuyệt đối. Chuyển sang Tất cả hoặc Đề xuất.",

    // Report & Analytics
    "Overview": "Tổng quan",
    "History": "Lịch sử",
    "Workout History": "Lịch sử tập luyện",
    "Lifetime training summary": "Thống kê tập luyện tích lũy",
    "Workouts": "Buổi tập",
    "Volume": "Khối lượng",
    "avg workouts/wk": "buổi / tuần TB",
    "total trained": "tổng thời gian",
    "cardio logged": "cardio đã tập",
    "Est. Distance": "Quãng đường ước tính",
    "Avg Pace": "Pace TB",
    "Training Frequency": "Tần suất tập luyện",
    "Muscle heatmap built from your workout history": "Bản đồ nhiệt nhóm cơ từ lịch sử tập",
    "Tap any muscle region on the map to inspect details": "Chạm vào vùng cơ trên hình để xem chi tiết",
    "Ready to Train:": "Sẵn sàng tập:",
    "Preview Demo Data": "Xem dữ liệu mẫu",
    "Clear Demo Data": "Xóa dữ liệu mẫu",
    "Clear Demo": "Xóa mẫu",
    "Demo": "Mẫu",
    "Week": "Tuần",
    "Month": "Tháng",
    "Year": "Năm",
    "Total": "Tất cả",
    "From": "Từ ngày",
    "To": "Đến ngày",
    "Logged Sessions": "Số buổi đã ghi",
    "Times / Week": "Số lần / tuần",
    "Weekly Average (min)": "TB tuần (phút)",
    "Today (min)": "Hôm nay (phút)",
    "Best session volume:": "Khối lượng buổi cao nhất:",
    "Weight Log": "Nhật ký cân nặng",
    "Track body weight progress over time": "Theo dõi xu hướng cân nặng theo thời gian",
    "Current Weight": "Cân nặng hiện tại",
    "Change from Start": "Thay đổi so với ban đầu",
    "Log at least 2 weight entries to see your trend line.": "Ghi ít nhất 2 lần cân nặng để vẽ biểu đồ xu hướng.",
    "No weight logs yet. Add your first weigh-in above.": "Chưa có dữ liệu cân nặng. Hãy thêm lần cân đầu tiên.",
    "No history yet for this period": "Chưa có lịch sử tập trong giai đoạn này",
    "No completed set breakdown saved.": "Không có chi tiết set được lưu.",
    "Complete a workout (or tap \"Preview Demo Data\" above) to light up your body map!":
      "Hoàn thành một buổi tập (hoặc nhấn \"Xem dữ liệu mẫu\") để hiển thị bản đồ cơ!",
    "Delete Log": "Xóa bản ghi",
    "View Report": "Xem báo cáo",
    "Total planned:": "Tổng dự kiến:",

    // Live Workout Runner, Supersets, Timers & Calculators
    "Pre-Workout Warm-Up": "Khởi động trước buổi tập",
    "Post-Workout Stretching": "Giãn cơ sau buổi tập",
    "WARM-UP": "KHỞI ĐỘNG",
    "COOL-DOWN & STRETCH": "GIÃN CƠ & HỒI PHỤC",
    "Rest between ex:": "Nghỉ giữa bài:",
    "Rest between drills": "Nghỉ giữa động tác",
    "⋮⋮ Reorder": "⋮⋮ Sắp xếp",
    "✓ Done": "✓ Xong",
    "Superset": "Superset",
    "Create Superset": "Tạo Superset",
    "Existing Supersets": "Các Superset hiện có",
    "Select 2 or more exercises from this session to perform back-to-back as a superset.":
      "Chọn từ 2 bài trở lên để tập nối tiếp nhau dạng superset.",
    "Sync Sets": "Đồng bộ Set",
    "Ungroup": "Tách nhóm",
    "+ Exercise": "+ Bài tập",
    "+ Add Exercise": "+ Thêm bài tập",
    "Add Exercise to Workout": "Thêm bài vào buổi tập",
    "+ Add Set": "+ Thêm Set",
    "− Remove Set": "− Bớt Set",
    "Start Workout": "Bắt đầu tập",
    "Finish": "Hoàn thành",
    "Cancel Workout": "Hủy buổi tập",
    "Workout Complete!": "Hoàn thành buổi tập!",
    "Set": "Set",
    "Sets": "Set",
    "Prev": "Trước",
    "KPH": "KPH",
    "INCL %": "DỐC %",
    "Incline (%)": "Độ dốc (%)",
    "Speed (kph)": "Tốc độ (kph)",
    "Pace (min/km)": "Pace (phút/km)",
    "Speed ⇄ Pace": "Tốc độ ⇄ Pace",
    "Pace ≈": "Pace ≈",
    "Duration": "Thời lượng",
    "Run / Walk Time": "Thời gian chạy / đi bộ",
    "Rest": "Nghỉ",
    "Rest (s)": "Nghỉ (giây)",
    "Work (s)": "Tập (giây)",
    "Rounds": "Vòng",
    "⏱ Interval": "⏱ Interval",
    "Hands-Free Interval": "Interval rảnh tay",
    "▶ Start": "▶ Bắt đầu",
    "▶ Start Hands-Free": "▶ Bắt đầu rảnh tay",
    "Final interval — finish strong!": "Hiệp cuối — cố lên nào!",
    "Skip Rest →": "Bỏ qua nghỉ →",
    "Up Next": "Tiếp theo",
    "Next:": "Tiếp:",
    "Tap set #:": "Chạm số set:",
    "W Warm-up": "W Khởi động",
    "D Drop": "D Drop set",
    "F Failure": "F Tới ngưỡng",
    "Tap header to collapse": "Chạm tiêu đề để thu gọn",
    "Presets:": "Mẫu nhanh:",
    "Quick:": "Nhanh:",
    "Plates per side (kg)": "Tạ mỗi bên (kg)",
    "Clear plates": "Xóa tạ",
    "Kettlebell Selector": "Chọn tạ ấm (Kettlebell)",
    "1 Kettlebell": "1 quả",
    "2 Kettlebells": "2 quả",
    "Per Bell": "Mỗi quả",
    "Outdoor": "Ngoài trời",
    "speed × time": "tốc độ × thời gian",
    "weight × reps": "tạ × lần",
    "Fill from S1": "Lấy theo S1",
    "← Prev": "← Trước",
    "✕ Exit": "✕ Thoát",
    "completed": "đã xong",
    "exercises": "bài tập",
    "Showing": "Đang hiển thị",
    "of": "/",

    // Focus Areas & Equipment
    "Chest": "Ngực",
    "Back": "Lưng",
    "Shoulders": "Vai",
    "Biceps": "Tay trước",
    "Triceps": "Tay sau",
    "Forearms": "Cẳng tay",
    "Core": "Bụng / Core",
    "Quads": "Đùi trước",
    "Hamstrings": "Đùi sau",
    "Glutes": "Mông",
    "Calves": "Bắp chân",
    "Full Body": "Toàn thân",
    "Upper Body": "Thân trên",
    "Lower Body": "Thân dưới",
    "Bodyweight": "Cân nặng cơ thể",
    "Barbell": "Thanh đòn",
    "Dumbbell": "Tạ đơn",
    "Cable": "Cáp",
    "Machine": "Máy tập",
    "Kettlebell": "Tạ ấm",
    "Pull-up Bar": "Xà đơn",
    "Rings": "Vòng treo",
    "Resistance Band": "Dây kháng lực",
    "Bench": "Ghế tập",
    "Smith Machine": "Máy Smith",
    "Other": "Khác",

    // Common Placeholders
    "1. START": "1. BẮT ĐẦU",
    "2. PEAK": "2. ĐỈNH",
    "Guide & Tips": "Hướng dẫn & Mẹo",
    "Replace drill": "Thay thế động tác",
    "WARM-UP GUIDE": "HƯỚNG DẪN KHỞI ĐỘNG",
    "STRETCHING GUIDE": "HƯỚNG DẪN GIÃN CƠ",
    "Count by Reps": "Tính theo Lần (Reps)",
    "Count by Timer": "Tính theo Thời gian",
    "Beginner": "Cơ bản",
    "Intermediate": "Trung bình",
    "Advanced": "Nâng cao",
    "Best Hold": "Giữ tốt nhất",
    "Best Weight": "Tạ cao nhất",
    "Best Reps": "Reps cao nhất",
    "Search exercises...": "Tìm bài tập...",
    "Weight (kg)": "Cân nặng (kg)",
    "Weight (lb)": "Cân nặng (lb)",
    "Filters": "Bộ lọc",
    "Any type": "Mọi loại",
    "Untrained": "Chưa tập",
    "Peak": "Cao nhất",
    "Set": "Set",
    "Goal:": "Mục tiêu:",
    "Add to favorites": "Thêm vào yêu thích",
    "Remove from favorites": "Bỏ yêu thích",
    "Add custom exercise": "Thêm bài tự tạo",
    "Rest between exercises": "Nghỉ giữa bài",
    "Active workout session": "Buổi tập đang diễn ra",
    "Choose Easy / Medium / Hard & regenerate balanced workouts":
      "Chọn Dễ / Vừa / Khó & tạo lại bài tập cân đối",
    "Build workouts tailored to your goals & equipment":
      "Tạo buổi tập phù hợp mục tiêu & thiết bị của bạn",
    "Sun → Sat (starting with Sunday through Monday & Saturday)":
      "CN → T7 (từ Chủ nhật đến Thứ Bảy)",
    "Search exercise, muscle, cardio...": "Tìm bài tập, nhóm cơ, cardio...",
    "Search name, muscle, cardio, treadmill...": "Tìm tên bài, nhóm cơ, chạy bộ...",
    "Filter by session or exercise name...": "Lọc theo tên buổi tập hoặc bài tập...",
    "Form cues, tempo, reminders...": "Lưu ý kỹ thuật, nhịp độ...",
    "How to set up your stance and grip": "Cách đặt tư thế chân và tay cầm",
    "Optional note...": "Ghi chú tùy chọn...",
    "Or custom drill name...": "Hoặc tên bài tự nhập...",
    "Seat height, grip cue, pain-free angle, tempo...": "Độ cao ghế, cách cầm, góc an toàn, nhịp...",
    "Session name (e.g., Push Day A)": "Tên buổi tập (VD: Ngày Đẩy A)",
    "e.g., 20": "VD: 20",
    "e.g., 6": "VD: 6",
    "e.g., 80 (leave blank if calisthenics only)": "VD: 80 (bỏ trống nếu chỉ calisthenics)",
    "e.g., Push / Pull / Legs or Calisthenics Mastery": "VD: Push / Pull / Legs",
    "e.g., Train 4 days a week for strength & lean muscle": "VD: Tập 4 buổi/tuần tăng sức mạnh",
    "e.g., Weighted Ring Dip": "VD: Ring Dip đeo tạ",
    "Seconds": "Giây",
  };

  const VI_PATTERNS = [
    [/^(\d+) Sessions Today$/, "$1 buổi tập hôm nay"],
    [/^(\d+)w streak$/, "$1 tuần liên tiếp"],
    [/^(\d+) exercises • ~(\d+) min planned today$/, "$1 bài tập • ~$2 phút hôm nay"],
    [/^(\d+) exercises • ~(\d+) min$/, "$1 bài tập • ~$2 phút"],
    [/^(\d+) ex • ~(\d+) min$/, "$1 bài • ~$2 phút"],
    [/^Done today — nice work! (\d+) exercises completed\.$/, "Hoàn thành hôm nay — tuyệt vời! Đã xong $1 bài tập."],
    [/^Rest between exercises: (.+)$/, "Nghỉ giữa bài: $1"],
    [/^Transition rest: (.+)$/, "Nghỉ chuyển bài: $1"],
    [/^Rest after round: (.+)$/, "Nghỉ sau vòng: $1"],
    [/^Rest: (.+)$/, "Nghỉ: $1"],
    [/^Last synced: (.+)$/, "Đồng bộ gần nhất: $1"],
    [/^Synced as (.+)$/, "Đã đồng bộ: $1"],
    [/^Remove from (.+)$/, "Xóa khỏi $1"],
    [/^WARM-UP \((\d+)\/(\d+)\)$/, "KHỞI ĐỘNG ($1/$2)"],
    [/^COOL-DOWN & STRETCH \((\d+)\/(\d+)\)$/, "GIÃN CƠ & HỒI PHỤC ($1/$2)"],
    [/^(\d+)\/(\d+) sets$/, "$1/$2 set"],
    [/^✓ (\d+)\/(\d+) sets$/, "✓ $1/$2 set"],
    [/^(\d+)\/(\d+) sets • (.+)$/, (_, a, b, eq) => `${a}/${b} set • ${VI_EXACT[eq.trim()] || eq.trim()}`],
    [/^✓ (\d+)\/(\d+) sets • (.+)$/, (_, a, b, eq) => `✓ ${a}/${b} set • ${VI_EXACT[eq.trim()] || eq.trim()}`],
    [/^Default Sessions \((\d+)\)$/, "Buổi tập mặc định ($1)"],
    [/^Custom Sessions \((\d+)\)$/, "Buổi tập tự tạo ($1)"],
    [/^History \((\d+)\)$/, "Lịch sử ($1)"],
    [/^\+ (\d+) more exercises?$/, "+ $1 bài tập khác"],
    [/^No custom sessions yet\. Combine any of the (\d+) exercises into your own routine\.$/, "Chưa có buổi tự tạo. Kết hợp bất kỳ trong $1 bài tập để tạo lịch riêng."],
    [/^Load More \((\d+) remaining\)$/, "Tải thêm (còn $1 bài)"],
    [/^Focus: (.+)$/, (_, v) => `Nhóm cơ: ${v.replace(/▾/g, "").trim()}${v.includes("▾") ? " ▾" : ""}`],
    [/^Equip: (.+)$/, (_, v) => `Thiết bị: ${v.replace(/▾/g, "").trim()}${v.includes("▾") ? " ▾" : ""}`],
    [/^(\d+) min total$/, "Tổng $1 phút"],
    [/^(\d+) min$/, "$1 phút"],
    [/^Goal: Set$/, "Mục tiêu: Đặt"],
    [/^Goal: (.+)$/, "Mục tiêu: $1"],
    [/^Language: (.+)$/, "Ngôn ngữ: $1"],
    [/^(.+) hold \/ flow$/, "$1 giữ / thực hiện"],
    [/^Records \((\d+)\)$/, "Kỷ lục ($1)"],
    [/^SET (\d+)\/(\d+) • HOLD \/ GO$/, "SET $1/$2 • GIỮ / TẬP"],
    [/^Set (\d+)\/(\d+)$/, "Set $1/$2"],
    [/^Drill (\d+)\/(\d+)$/, "Động tác $1/$2"],
    [/^(.+) left$/, "còn $1"],
    [/^of (.+)$/, "/ $1"],
    [/^Next: try (.+)$/, "Gợi ý tiếp: $1"],
    [/^Prev: (.+)$/, "Lần trước: $1"],
    [/^([A-Za-z]+) • Active Plan$/, (_, d) => `${VI_EXACT[d] || d} • Kế hoạch hiện tại`],
    [/^Showing (\d+) of (\d+) exercises$/, "Đang hiển thị $1 / $2 bài tập"],
    [/^Covers (.+)$/, (_, a) => `Bổ sung ${VI_EXACT[a] || a}`],
    [/^More (.+)$/, (_, a) => `Thêm ${VI_EXACT[a] || a}`],
    [/^Synergy$/, "Cơ phối hợp"],
    [/^Core finisher$/, "Kết bài Core"],
    [/^Rest day$/, "Ngày nghỉ"],
    [/^Rest Day$/, "Ngày nghỉ"],
    [/^Delete Plan\?$/, "Xóa kế hoạch?"],
    [/^Discard Workout\?$/, "Hủy buổi tập?"],
    [/^Reset All Data\?$/, "Đặt lại toàn bộ dữ liệu?"],
    [/^Your sets from this active session will not be saved\.$/, "Các set của buổi tập hiện tại sẽ không được lưu."],
    [/^This clears all workout history, weight logs, custom exercises, and plans back to defaults\. Cannot be undone\.$/, "Thao tác này xóa toàn bộ lịch sử, cân nặng, bài tự tạo và kế hoạch về mặc định. Không thể hoàn tác."],
    [/^Discard$/, "Hủy bỏ"],
    [/^Keep Going$/, "Tập tiếp"],
    [/^Reset Everything$/, "Đặt lại tất cả"],
  ];

  function translateText(raw) {
    if (!raw) return raw;
    const lead = raw.match(/^\s*/)[0];
    const trail = raw.match(/\s*$/)[0];
    const core = raw.trim();
    if (!core || core.length < 2) return raw;
    if (VI_EXACT[core]) return `${lead}${VI_EXACT[core]}${trail}`;
    // Translate comma-separated muscle lists like "Triceps, Shoulders"
    if (core.includes(",")) {
      const parts = core.split(",").map((p) => p.trim());
      if (parts.length >= 2 && parts.length <= 5 && parts.every((p) => VI_EXACT[p])) {
        return `${lead}${parts.map((p) => VI_EXACT[p]).join(", ")}${trail}`;
      }
    }
    const guides = root.FIT_GUIDES_VI;
    if (guides) {
      if (guides[core]) return `${lead}${guides[core]}${trail}`;
      // Handle exercise preparation sentences ending with " (Equipment • Category)."
      const tagMatch = core.match(/^([\s\S]+?)\s*\(([^()]+)\)\.\s*$/);
      if (tagMatch) {
        const body = tagMatch[1].trim();
        const tag = tagMatch[2].trim();
        if (guides[body]) {
          const viTag = tag
            .split("•")
            .map((part) => {
              const p = part.trim();
              return VI_EXACT[p] || p;
            })
            .join(" • ");
          return `${lead}${guides[body]} (${viTag}).${trail}`;
        }
      }
    }
    for (let i = 0; i < VI_PATTERNS.length; i++) {
      const [re, rep] = VI_PATTERNS[i];
      if (re.test(core)) {
        return `${lead}${core.replace(re, rep)}${trail}`;
      }
    }
    return raw;
  }

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "INPUT"]);

  function applyDom(rootEl) {
    if (!isVi() || !rootEl || typeof document === "undefined") return;
    if (rootEl.nodeType !== 1 && rootEl.nodeType !== 9) return;

    // 1. Translate text nodes safely
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => {
        const p = node.parentElement;
        if (!p || SKIP_TAGS.has(p.tagName)) return NodeFilter.FILTER_REJECT;
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node;
    while ((node = walker.nextNode())) {
      const next = translateText(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
    }

    // 2. Translate safe attributes (placeholder, title, aria-label)
    const attrs = ["placeholder", "title", "aria-label"];
    const els = rootEl.querySelectorAll ? rootEl.querySelectorAll("[placeholder],[title],[aria-label]") : [];
    els.forEach((el) => {
      attrs.forEach((attr) => {
        const val = el.getAttribute(attr);
        if (!val) return;
        const next = translateText(val);
        if (next !== val) el.setAttribute(attr, next);
      });
    });
  }

  root.FitI18n = {
    detectDeviceLang,
    resolveLang,
    getMode,
    setMode,
    getLang,
    isVi,
    pick,
    t,
    translateText,
    applyDom,
    DICT,
    VI_EXACT,
  };
})(typeof window !== "undefined" ? window : globalThis);
