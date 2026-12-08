# PharmaCare React NC — صيدلية الشفاء v2.0

نظام إدارة صيدليات متكامل باللغة العربية (RTL) يعمل كتطبيق ويب أحادي الصفحة (SPA) مبني بـ **React 18** و**Vite 5** و**Tailwind CSS v3** (مجمّع محلياً وقت البناء)، مع دعم كامل لوضع العمل المتصل/المحلي (Offline-Ready) للأيقونات والصور.

An Arabic RTL Pharmacy Management ERP & Point-of-Sale (POS) web application built with **React 18.3**, **Vite 5.4**, and build-time **Tailwind CSS v3.4**, featuring a write-through `memoryCache` over `localStorage`, optional REST API mode (`VITE_USE_API`), and dual-mode Online/Offline local SVG icon fallback.

---

## المميزات الرئيسية | Key Features

- **لوحة التحكم التشغيلية (`Dashboard`):** مؤشرات ربحية ومبيعات حية حسب النطاق الزمني (`اليوم`، `آخر 7 أيام`، `آخر 30 يوم`، `الكل`)، هامش الربح الفعلي، مؤشر سلامة المخزون، الأصناف الأكثر مبيعاً، والتنبيهات العاجلة.
- **نقطة البيع والكاشير (`POS`):** مسح باركود بضغطة `Enter`، اختصار لوحة المفاتيح `F9` لإتمام البيع، احتساب دقيق لضريبة القيمة المضافة (`15/115`)، دفع نقدي/مدى/تأمين طبي (مع دعم تحمّل `0%–100%` وحساب تغطية شركة التأمين)، وطباعة إيصال حراري 80mm محمي ضد DOM XSS (`escapeHtml`).
- **إدارة المخزون والأدوية (`Inventory`):** إضافة/تعديل/حذف مع تحقق من القيم غير السالبة، تصفية حسب التصنيف والنواقص وقريبة الانتهاء (60 يوماً)، بحث فوري مبرَز، وترقيم صفحات (`Pagination`).
- **مركز المرتجعات والتسويات (`Returns`):** ربط اختياري بفواتير المبيعات (`sales_v1`)، تسوية تلقائية من رصيد الخزينة فقط (مع تتبّع الفروقات والعكس التلقائي عند تعديل أو حذف مرتجع مكتمل دون المساس بالمخزون).
- **دليل الموردين والحسابات والخزينة (`Suppliers` & `Accounts`):** مزامنة لحظية لأرصدة الموردين بعد سندات الصرف، منع السحب على المكشوف من الخزينة، متابعة مطالبات شركات التأمين، وسجل حركات خزينة مرقّم.
- **شؤون الموظفين (`Staff`) واختيار الصيدلي المناوب:** ربط الصيدلي النشط تلقائياً بالفواتير وسندات الصرف والمرتجعات.
- **التقارير التحليلية وتصدير CSV الآمن (`Reports`):** 3 تبويبات تحليلية + رسم بياني حي (`MiniChart`)، وتصدير CSV بترميز **UTF-8 BOM** متوافق مع Excel العربي ومحصّن ضد حقن الصيغ (`Formula Injection`).
- **إعدادات متقدمة وجاهزية إنتاجية:**
  - **Tailwind CSS v3 محلي 100%** (صفر اعتماد على Play CDN الخارجي).
  - **وضع داكن (Dark Mode)** عالي التباين.
  - **نظام مزدوج للأيقونات والصور (Online / Offline Fallback):** 74 أيقونة SVG محلية (`iconRegistry.js` محمّل كسولاً) + بديل تلقائي للصور المعطوبة.
  - **نسخ احتياطي واستعادة كاملة بصيغة `JSON`** من نافذة الإعدادات.
  - حاجز أخطاء إنتاجي (`ErrorBoundary`).

---

## التشغيل السريع | Quick Start

### المتطلبات | Prerequisites
- **Node.js** `v18+` (تم الاختبار على `v24.20.0`)

### التثبيت والتشغيل المحلي | Install & Run
```bash
cd react-suppliers
npm install
npm run dev
```
*(على Windows PowerShell إذا كانت سياسة التنفيذ تمنع `npm.ps1`، استخدم:)*
```bat
cmd.exe /c "cd react-suppliers && npm.cmd run dev"
```
ثم افتح التطبيق على: `http://localhost:5173/`

### الاختبارات وبناء الإنتاج | Tests & Production Build
```bash
cd react-suppliers
npm test         # تشغيل 16 مجموعة اختبار آلي (أداء، أمان، محاسبة، REST محاكى)
npm run build    # بناء نسخة الإنتاج في react-suppliers/dist/
npm run preview  # معاينة نسخة الإنتاج محلياً
```

---

## وضع الخادم الخلفي الاختياري | Optional REST API Mode

يعمل التطبيق افتراضياً على التخزين المحلي `localStorage` مع طبقة ذاكرة مخبأة (`memoryCache`). لتوصيله بخادم REST خارجي، أنشئ ملف `.env` داخل `react-suppliers/`:
```env
VITE_USE_API=true
VITE_API_BASE=https://your-api.example.com
```

---

## بنية المشروع | Repository Structure

```text
├── react-suppliers/           # التطبيق الإنتاجي الرئيسي (صيدلية الشفاء v2.0)
│   ├── src/                   # الكود المصدري (8 مسارات، api.js، أدوات CSV/XSS/Offline)
│   ├── verify_performance_and_api.mjs  # حزمة الاختبارات الآلية (16 اختباراً)
│   ├── tailwind.config.js     # إعداد Tailwind CSS v3 المحلي
│   └── vite.config.js         # إعداد Vite 5 وتقسيم الحزم
├── frontend/                  # قالب Vite/React-TS ابتدائي (محتفظ به كما هو)
├── PROJECT_CONTEXT.md         # التوثيق المعماري والتدقيقي الكامل للمشروع
└── how to run.txt             # أمر التشغيل السريع على Windows
```

---

## التوثيق التفصيلي | Documentation
راجع [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) للحصول على التوثيق المعماري الكامل ونتائج التدقيق والاختبارات.
