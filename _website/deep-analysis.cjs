"use strict";

const { PHASES, accountableOwner, capabilityAssessment } = require("../assets/v2/360/engine.js");

// A rule is attached to one question. Several rules may support one actionable issue.
const rules = {
    "STR-D01": ["governance", "اهداف کلان به اهداف قابل سنجش واحدها ترجمه نشده‌اند."],
    "LEA-D02": ["governance", "تصمیم‌های تفویض‌پذیر ممکن است به تأیید مدیر ارشد برگردند."],
    "STC-D01": ["governance", "مالک پاسخ‌گو برای فرایندهای عبوری از واحدها مشخص نیست."],
    "STC-D02": ["governance", "نقش مسئول و تأییدکننده در تحویل میان واحدها روشن نیست."],
    "FIN-D01": ["cost", "سودآوری در سطح محصول یا سفارش به‌طور منظم قابل مشاهده نیست."],
    "FIN-D03": ["cost", "تخصیص سربار ممکن است هزینه واقعی سفارش‌ها را پنهان کند."],
    "SAL-D01": ["delivery", "تاریخ وعده داده‌شده ممکن است با ظرفیت و موجودی سازگار نباشد."],
    "PRO-D01": ["delivery", "برآورد ظرفیت بدون زمان استاندارد عملیات قابل بازبینی نیست."],
    "PRO-D02": ["delivery", "اندازه‌گیری تحقق برنامه برای اصلاح برآورد موعد کافی نیست."],
    "PRO-D03": ["materials", "کنترل مصرف مواد برای کشف انحراف برنامه از اجرا کافی نیست."],
    "INV-D01": ["materials", "ردیابی حرکت اقلام در طول زنجیره محدود است."],
    "INV-D02": ["materials", "اقلام پرگردش ممکن است بدون کنترل دوره‌ای اختلاف باقی بمانند."],
    "PRC-D01": ["supply", "زمان واقعی تأمین اقلام کلیدی برای برنامه‌ریزی شناخته‌شده نیست."],
    "PRC-D02": ["supply", "تداوم تأمین اقلام کلیدی ممکن است به یک مسیر وابسته باشد."],
    "QUA-D01": ["quality", "پذیرش محصول ممکن است بین افراد یا شیفت‌ها متفاوت باشد."],
    "QUA-D03": ["quality", "مواد نامنطبق ممکن است پیش از کنترل وارد تولید شوند."],
    "CUS-D01": ["feedback", "پرونده خدمات پس از فروش ممکن است بدون مالک یا نتیجه بسته شود."],
    "CUS-D02": ["feedback", "بازخورد ثبت‌شده ممکن است به اقدام در تولید یا مهندسی تبدیل نشود."],
    "MNT-D01": ["continuity", "در دسترس نبودن قطعه یدکی می‌تواند زمان بازگشت تجهیز را طولانی کند."],
    "MNT-D02": ["continuity", "اولویت تجهیز برای نگهداری ممکن است بر اثر واقعی توقف استوار نباشد."],
    "RSK-D01": ["continuity", "بازیابی خدمت حیاتی ممکن است بدون طرح و تمرین باشد."],
    "RND-D01": ["engineering", "دانش ساخت ممکن است وابسته به افراد یا سندهای پراکنده باشد."],
    "RND-D02": ["engineering", "تغییر مهندسی ممکن است به استفاده از نسخه‌های ناسازگار منجر شود."],
    "BPM-D01": ["process", "بازبینی دوره‌ای فرایند و بستن اقدام اصلاحی به‌صورت منظم دیده نمی‌شود."],
    "BPM-D02": ["process", "زمان چرخه و نقاط انتظار ممکن است اندازه‌گیری نشوند."],
    "BPM-D03": ["process", "اجرای یکنواخت فرایند ممکن است به حافظه افراد وابسته باشد."],
    "ITS-D01": ["access", "بازیابی داده یا بررسی سطح دسترسی ممکن است آزمون نشده باشد."],
    "ITS-D02": ["access", "زیرساخت موجود ممکن است بار و دسترس‌پذیری موردنیاز را پوشش ندهد."],
    "DAT-D01": ["data", "تعریف شاخص‌ها ممکن است بین واحدها متفاوت باشد."],
    "DAT-D02": ["data", "چند منبع ناسازگار ممکن است برای گزارش یک داده استفاده شود."],
    "DAT-D03": ["data", "گزارش مدیریتی ممکن است قبل از تصمیم به‌روز نباشد."],
    "AIA-D01": ["ai", "حجم یا کیفیت نمونه داده برای آزمون کنترل‌شده AI تأیید نشده است."],
    "AIA-D03": ["ai", "حمایت مدیریت از استفاده کنترل‌شده AI باید بررسی شود."],
    "HRM-D02": ["skills", "آموزش ممکن است بر شکاف مهارت نقش‌های کلیدی متمرکز نباشد."],
    "CUL-D01": ["skills", "تحویل کار بین واحدها ممکن است فاقد سازوکار همکاری باشد."],
    "STR-D02": ["market", "مزیت رقابتی در فرضیات انتخاب مشتری و پیشنهاد ارزش روشن نشده است."],
    "STR-D03": ["planning", "واکنش سازمان به تغییر بازار، قیمت مواد یا مقررات از پیش بررسی نشده است."],
    "LEA-D01": ["governance", "پیگیری تصمیم جلسه بدون مسئول، موعد یا خروجی می‌تواند باز بماند."],
    "LEA-D03": ["data", "ردپای داده مورد استفاده در تصمیم‌های مدیریتی محدود است."],
    "STC-D03": ["skills", "در نبود افراد کلیدی، تحویل کار و جانشینی ممکن است مختل شود."],
    "CUL-D02": ["process", "پیشنهاد بهبود کارکنان ممکن است بدون بررسی و نتیجه رها شود."],
    "CUL-D03": ["skills", "اعتماد پایین می‌تواند تبادل بازخورد و تحویل کار را مختل کند."],
    "HRM-D01": ["skills", "شواهد ارزیابی عملکرد بر مبنای معیار روشن و دوره منظم محدود است."],
    "HRM-D03": ["skills", "ریسک خروج از نقش‌های کلیدی ممکن است بدون ثبت علت باقی بماند."],
    "FIN-D02": ["planning", "انحراف بودجه از عملکرد ممکن است بدون تفسیر و اقدام باقی بماند."],
    "SAL-D02": ["market", "خطای پیش‌بینی فروش ممکن است بدون مقایسه برنامه و فروش واقعی باقی بماند."],
    "SAL-D03": ["market", "مراحل ریزش مشتری بالقوه ممکن است بدون اندازه‌گیری بماند."],
    "MKT-D01": ["market", "دلیل برد یا باخت در برابر رقبا ممکن است در برنامه بازار وارد نشود."],
    "MKT-D02": ["market", "قیمت‌گذاری ممکن است بدون مقایسه هزینه، ارزش و قیمت بازار انجام شود."],
    "MKT-D03": ["market", "کانال‌های جذب ممکن است بدون برنامه، مسئول و سنجه مقایسه شوند."],
    "CUS-D03": ["market", "تمرکز فروش و وابستگی به مشتریان کلیدی ممکن است شناخته نشده باشد."],
    "QUA-D02": ["quality", "هزینه برگشتی و دوباره‌کاری برای تعیین نقطه کنترل اندازه‌گیری نمی‌شود."],
    "INV-D03": ["materials", "آدرس نامشخص انبار می‌تواند شمارش و برداشت کالا را دچار خطا کند."],
    "PRC-D03": ["supply", "قیمت‌های خرید ممکن است بدون سابقه قابل مقایسه باقی بمانند."],
    "MNT-D03": ["continuity", "مدت خرابی و بازیابی ممکن است پیوسته ثبت و تحلیل نشود."],
    "RND-D03": ["engineering", "ایده‌های تغییر محصول ممکن است بدون برنامه و نقطه تصمیم رها شوند."],
    "ITS-D03": ["access", "اختلال نرم‌افزار ممکن است فاقد پاسخ‌گو یا زمان پاسخ توافق‌شده باشد."],
    "AIA-D02": ["ai", "آمادگی کاربران برای آزمون کنترل‌شده و بازبینی انسانی روشن نیست."],
    "RSK-D02": ["exposure", "تعهدهای قرارداد و بیمه ممکن است دوره‌ای بازبینی نشوند."],
    "RSK-D03": ["exposure", "پایش مصرف و پسماند برای تعیین خط مبنا محدود است."],
    "PRO-DMX": ["delivery", "تخصیص ظرفیت سفارش‌های فوری و تولید برای انبار ممکن است بدون قاعده بازبینی شود."],
    "PRO-DOS": ["quality", "معیار پذیرش، موعد و دوباره‌کاری بچ پیمانکار ممکن است قابل ردیابی نباشد."],
    "INV-DDST": ["materials", "کسری، مرجوعی و تحویل ناموفق ممکن است در سطح مسیر و مشتری قابل ردیابی نباشد."],
};

const issues = {
    governance: ["پاسخ‌گویی و اختیار تصمیم", "مالک، اختیار و مسیر ارجاع کار تعریف نشده یا به تیم ابلاغ نشده است.", "تأخیر تصمیم و توقف تحویل بین نقش‌ها", "مسیر تأیید و مالک یک فرایند پرتکرار را ثبت کنید", "فرایند منتخب با مالک، حدود اختیار و مسیر ارجاع مصوب", "زمان چرخه تصمیم", "میانه فاصله زمانی ثبت تا تعیین تکلیف تصمیم", "مسئول عملیات", "quick", []],
    data: ["مرجع داده و تعاریف شاخص", "مالکیت داده و قاعده رفع مغایرت میان فایل‌ها روشن نیست.", "گزارش‌های متفاوت و بازکاری تطبیق", "یک مرجع داده پایه و قاعده رفع مغایرت تعیین کنید", "فهرست اقلام داده، مرجع مصوب و نمونه تطبیق", "نرخ مغایرت داده", "تعداد رکوردهای مغایر ÷ رکوردهای بررسی‌شده × ۱۰۰", "مالک داده", "structural", ["governance"]],
    process: ["تکرارپذیری فرایندهای اصلی", "روش اجرایی و ثبت استثناها به افراد وابسته است.", "دوباره‌کاری و نوسان زمان تحویل", "یک فرایند پرتکرار را از آغاز تا تحویل مستند و آزمایش کنید", "فرایند مصوب، نمونه ثبت چرخه و فهرست استثنا", "زمان چرخه فرایند", "میانه زمان سپری‌شده از آغاز تا تحویل", "مالک فرایند", "structural", ["governance"]],
    access: ["تاب‌آوری زیرساخت و دسترسی", "کنترل عملیاتی یا آزمون بازیابی در چرخه کاری جا نیفتاده است.", "توقف خدمت یا دسترسی نامتناسب", "وضعیت دسترسی و بازیابی یک خدمت حیاتی را آزمایش کنید", "صورت‌جلسه بازبینی دسترسی و نتیجه آزمون بازیابی", "نرخ موفقیت آزمون بازیابی", "آزمون‌های موفق ÷ آزمون‌های اجراشده × ۱۰۰", "مسئول فناوری", "quick", []],
    materials: ["قابلیت اتکا به موجودی و حرکت مواد", "ثبت ورود، خروج یا اصلاح شمارش در زمان وقوع کامل نیست.", "کمبود پیش‌بینی‌نشده، موجودی اضافی یا توقف کار", "شمارش نمونه اقلام پرتردد را با دفتر گردش تطبیق دهید", "فهرست اختلاف نمونه و کنترل اصلاحی مصوب", "نرخ دقت موجودی", "اقلام منطبق ÷ اقلام شمارش‌شده × ۱۰۰", "مسئول انبار", "quick", ["data"]],
    supply: ["قابلیت پیش‌بینی تأمین", "زمان تأمین از رسید واقعی استخراج نمی‌شود یا مسیر جایگزین روشن نیست.", "اختلال در برنامه به علت تأخیر تأمین", "زمان تأمین واقعی و گزینه جایگزین اقلام حیاتی را ثبت کنید", "فهرست اقلام حیاتی با زمان واقعی تأمین و گزینه جایگزین", "زمان واقعی تأمین", "میانه روزهای سفارش خرید تا دریافت", "مسئول تدارکات", "structural", ["materials"]],
    delivery: ["وعده تحویل و ظرفیت واقعی", "وعده فروش و برنامه ظرفیت از نمای مشترک استفاده نمی‌کنند.", "تأخیر تحویل و تغییر مکرر برنامه", "وعده تحویل را در یک خط یا جریان سفارش با ظرفیت واقعی پیوند دهید", "آزمون وعده تحویل برای یک جریان با مقایسه برنامه و اجرا", "درصد تحویل به‌موقع", "سفارش‌های تحویل‌شده تا موعد ÷ سفارش‌های تحویل‌شده × ۱۰۰", "مسئول برنامه‌ریزی", "structural", ["process", "materials", "supply"]],
    quality: ["پذیرش یکنواخت کیفیت", "معیار رد و قبول در نقطه بازرسی ثبت و به کار گرفته نمی‌شود.", "عبور عدم انطباق و دوباره‌کاری", "چک‌لیست پذیرش نمونه را برای یک نقطه کنترل آزمون کنید", "چک‌لیست نسخه‌دار و ثبت نمونه‌های رد و تأیید", "نرخ عدم انطباق", "نمونه‌های نامنطبق ÷ نمونه‌های بازرسی‌شده × ۱۰۰", "مسئول کیفیت", "quick", []],
    feedback: ["بستن چرخه بازخورد مشتری", "ثبت شکایت به مالک، نتیجه و بازخورد برای اقدام متصل نیست.", "تکرار شکایت و کاهش قابلیت پیگیری", "از ثبت شکایت تا بستن اقدام، یک مسیر پیگیری برقرار کنید", "پرونده‌های نمونه با مالک، اقدام و نتیجه قابل پیگیری", "نرخ بستن شکایت در موعد", "پرونده‌های بسته‌شده تا موعد ÷ پرونده‌های موعددار × ۱۰۰", "مسئول خدمات مشتری", "quick", ["quality"]],
    engineering: ["کنترل نسخه محصول و تغییرات", "نسخه معتبر نقشه یا BOM در محل اجرا به‌طور یکسان قابل تشخیص نیست.", "استفاده از نسخه قدیمی و دوباره‌کاری", "کنترل انتشار و دریافت تغییر مهندسی را در یک خانواده محصول آزمون کنید", "مرجع نسخه و ردپای دریافت تغییر برای نمونه سفارش‌ها", "درصد استفاده از نسخه معتبر", "موارد با نسخه جاری ÷ موارد نمونه‌برداری‌شده × ۱۰۰", "مسئول مهندسی", "structural", ["data", "process"]],
    cost: ["مشاهده بهای تمام‌شده سفارش", "مصرف مواد و زمان عملیات با قاعده تخصیص قابل ممیزی پیوند ندارد.", "ابهام درباره حاشیه سود و تصمیم قیمت‌گذاری", "بهای تمام‌شده یک نمونه سفارش را با مالی و عملیات تطبیق دهید", "صورت هزینه قابل ردیابی و قاعده تخصیص مصوب برای نمونه", "درصد سفارش‌های دارای صورت هزینه", "سفارش‌های دارای صورت هزینه کامل ÷ سفارش‌های بررسی‌شده × ۱۰۰", "مسئول مالی", "structural", ["materials", "engineering"]],
    continuity: ["تداوم تجهیز یا خدمت حیاتی", "نقاط بازیابی و زمان هدف برای توقف‌های مهم تمرین نشده‌اند.", "توقف خدمت یا تولید و زمان بازیابی طولانی", "برای تجهیز یا خدمت حیاتی تمرین بازیابی و کنترل قطعه انجام دهید", "سناریوی توقف، نتیجه تمرین و مسئول رفع نواقص", "زمان بازیابی", "میانه فاصله شروع توقف تا بازگشت خدمت", "مسئول نگهداری یا تداوم", "structural", ["access"]],
    skills: ["شکاف مهارت و تحویل بین نقش‌ها", "معیار شایستگی و مسیر یادگیری یا تحویل کار شناخته‌شده نیست.", "خطا هنگام جانشینی و تحویل ناقص", "نقش‌های کلیدی را انتخاب و تحویل یا آموزش را با یک نمونه کار بسنجید", "ماتریس مهارت یا چک‌لیست تحویل با نمونه ارزیابی", "نرخ احراز مهارت نقش", "نقش‌های دارای ارزیابی موفق ÷ نقش‌های بررسی‌شده × ۱۰۰", "مسئول تیم یا آموزش", "structural", ["governance"]],
    ai: ["آمادگی آزمون کنترل‌شده AI", "مالک داده، حدود دسترسی یا معیار پذیرش آزمون مشخص نیست.", "نتیجه غیرقابل تکرار یا استفاده ناموجه از داده", "پیش از آزمون AI مجموعه داده، دسترسی و تأیید انسانی را بررسی کنید", "طرح آزمون با داده مصوب و معیار توقف و پذیرش", "درصد نمونه‌های پذیرفته‌شده در آزمون", "خروجی‌های تأییدشده انسانی ÷ نمونه‌های آزموده‌شده × ۱۰۰", "مالک کاربرد AI", "structural", ["data", "access", "skills"]],
    market: ["اعتبار فرضیات بازار و فروش", "اطلاعات فرصت، مشتری و قیمت در یک مرور مشترک ثبت نمی‌شود.", "تمرکز بودجه فروش بر پیشنهادهای کم‌اثر", "فرصت‌های فروش، قیمت‌ها و نتیجه‌ را برای یک بخش بازار بازبینی کنید", "گزارش نمونه فرصت‌ها و فرضیه قابل آزمون درباره بخش بازار", "نرخ تبدیل فرصت به سفارش", "فرصت‌های منجر به سفارش ÷ فرصت‌های مختومه × ۱۰۰", "مسئول فروش و بازار", "structural", ["data"]],
    planning: ["انطباق برنامه و عملکرد", "مرور بودجه و سناریوها به اقدام و صاحب تصمیم متصل نیست.", "تأخیر در واکنش به انحراف برنامه یا تغییر محیط", "انحراف بودجه یا یک سناریوی محیطی را با مالک و نقطه تصمیم بازبینی کنید", "برگه انحراف یا سناریو با محرک تصمیم و اقدام مصوب", "نرخ پیگیری انحراف برنامه", "انحراف‌های دارای اقدام مصوب ÷ انحراف‌های بررسی‌شده × ۱۰۰", "مسئول مالی و برنامه‌ریزی", "structural", ["governance"]],
    exposure: ["پایش ریسک بیرونی و محیطی", "مسئول ثبت و مرور تعهدها یا داده‌های پایش مشخص نشده است.", "دیرهنگام‌بودن واکنش به تغییر تعهد یا مصرف", "تعهد یا شاخص محیطی مرتبط را برای یک فرایند ثبت و بازبینی کنید", "دفتر ثبت مورد منتخب، منبع، تناوب و مسئول مرور", "نرخ انجام مرور دوره‌ای", "موارد مرورشده در موعد ÷ موارد موعددار × ۱۰۰", "مسئول ریسک یا عملیات", "structural", ["governance"]],
};

const immediateControls = new Set(["ITS-D01", "RSK-D01", "QUA-D03"]);

// Calendar windows are for the written scope. Confirm effort and prerequisites with its owner.
const delivery = {
    governance: ["diagnosis", 7], access: ["diagnosis", 7], quality: ["pilot", 21],
    feedback: ["pilot", 21], materials: ["pilot", 21], data: ["pilot", 30],
    process: ["pilot", 30], delivery: ["pilot", 45], cost: ["pilot", 30], ai: ["diagnosis", 14],
    engineering: ["rollout", 60], supply: ["rollout", 60], skills: ["rollout", 45],
    market: ["pilot", 30], planning: ["pilot", 30], exposure: ["sustain", 60], continuity: ["sustain", 90]
};
const lowerIsBetter = new Set(["governance", "data", "process", "supply", "quality", "continuity"]);

function analyze(evidence, intake) {
    const groups = new Map();
    for (const row of evidence) {
        const rule = rules[row.id];
        if (!rule || !row.semanticRuleEligible || row.status !== "valid" || row.value >= 50) continue;
        const [issue, observation] = rule;
        const group = groups.get(issue) || [];
        group.push({...row, observation});
        groups.set(issue, group);
    }
    const findings = [...groups].map(([id, rows]) => {
        rows.sort((a, b) => a.value - b.value);
        const first = rows[0];
        const [title, hypothesis, impact, recommendation, , , , , type] = issues[id];
        const critical = rows.some(row => row.critical || (immediateControls.has(row.id) && row.value <= 25));
        const priority = rows.some(row => immediateControls.has(row.id) && row.value <= 25) ? "P0"
            : critical ? "P1" : type === "quick" ? "P2" : "P3";
        return {id, domain: first.domain, title, severity: 100 - first.value, critical, priority,
            risk: priority === "P0" ? "اختلال یا کنترل حیاتی؛ بررسی فوری" : "پیامد محتمل؛ نیازمند اعتبارسنجی",
            economicImpact: null, urgency: priority === "P0" ? "بررسی فوری" : "پس از اعتبارسنجی و رزرو ظرفیت",
            observed: {question: first.text, response: first.answer, score: first.value},
            supportingEvidence: rows.map(row => ({id: row.id, question: row.text, response: row.answer, observation: row.observation})),
            potentialEffects: [impact], hypotheses: [hypothesis], recommendation,
            validation: ["نمونه عملیاتی مرتبط را با مالک فرایند تطبیق دهید و موارد رد فرضیه را نیز ثبت کنید."]};
    }).sort((a, b) => a.priority.localeCompare(b.priority) || b.severity - a.severity || a.id.localeCompare(b.id));
    const links = findings.flatMap(item => issues[item.id][9].filter(id => groups.has(id))
        .map(from => ({from, to: item.id, status: "hypothesis", text:
            "بررسی کنید آیا «" + issues[from][0] + "» پیش‌نیاز رفع «" + item.title + "» است."})));
    const planned = new Map();
    function schedule(item) {
        if (planned.has(item.id)) return planned.get(item.id);
        const [, , , title, deliverable, kpi, formula, owner, , prerequisites] = issues[item.id];
        const [phase, duration] = delivery[item.id];
        const prior = prerequisites.filter(id => groups.has(id)).map(id => schedule(findings.find(issue => issue.id === id)));
        const start = Math.max(0, ...prior.map(action => action.window[1]));
        const window = [start, start + duration];
        const direction = lowerIsBetter.has(item.id) ? "decrease" : "increase";
        const ratio = formula.split(" ÷ ");
        const renderedFormula = ratio.length === 2 ? "صورت: " + ratio[0] + "؛ مخرج: "
            + ratio[1].replace(" × ۱۰۰", "") + "؛ نسبت را در ۱۰۰ ضرب کنید." : formula;
        const action = {id: "D-" + item.id, findingId: item.id, title, deliverable, kpi, formula: renderedFormula,
            priority: item.priority, phase, stageLabel: PHASES[phase], duration, window,
            horizon: "روز " + window[0] + " تا " + window[1],
            suggestedOwner: accountableOwner(intake, owner, item.domain),
            dependsOn: prior.length ? prior.map(link => link.id).join("، ") : null,
            dependencyIds: prior.map(link => link.id),
            gate: phase === "rollout" ? "پذیرش اجرای آزمایشی، منابع مصوب و تأیید مالک فرایند"
                : phase === "sustain" ? "تأیید اجرای کنترل و تعیین تناوب پایش" : "تأیید دامنه و دسترسی به نمونه",
            baseline: null, target: null, directionCode: direction,
            direction: direction === "decrease" ? "کاهش نسبت به خط مبنای معتبر" : "افزایش نسبت به خط مبنای معتبر",
            measurement: "نمونه، بازه و منبع یکسان را در خط مبنا و پایان بازه ثبت کنید. اگر تعداد نمونه صفر است، مقدار نرخ گزارش نشود.",
            successCriterion: "تحویل‌دادنی با مالک تأیید و KPI پس از ثبت خط مبنا با هدف توافق‌شده مقایسه شود."};
        planned.set(item.id, action);
        return action;
    }
    const roadmap = findings.map(schedule);
    const dependencyGraph = {
        status: "hypotheses",
        nodes: findings.map(item => ({id: item.id, label: item.title, domain: item.domain, priority: item.priority,
            evidenceIds: item.supportingEvidence.map(row => row.id)})),
        edges: links.map(link => ({source: link.from, target: link.to, status: link.status, label: link.text}))
    };
    const unrated = evidence.filter(row => row.status === "valid" && row.value < 50 && (!rules[row.id] || !row.semanticRuleEligible)).map(row => row.id);
    return {findings, roadmap, links, dependencyGraph, unrated, capacity: {
        status: "conditional", availableCapacity: null,
        note: "بازه‌ها از دامنه و پیش‌نیاز اقدام می‌آیند. ساعت تیم، بودجه و تقویم اجرایی ثبت نشده است؛ زمان و ظرفیت را پیش از تعهد تأیید کنید."
    }};
}
// These questions probe related operational conditions. They do not replace Scan answers.
const reviewFactors = {
    necessity: ["SAL-D01", "PRO-D02", "DAT-D02", "INV-D02", "PRO-DMX", "PRO-DOS", "INV-DDST"],
    readiness: ["STC-D01", "BPM-D03", "DAT-D02", "ITS-D02"]
};
const issueNeeds = {data: "management_reporting", process: "process_workflow", materials: "inventory_control",
    supply: "purchasing_mrp", delivery: "production_planning", quality: "quality_mgmt", feedback: "customer_service",
    engineering: "product_data", cost: "accounting_finance", market: "crm_marketing"};

function reviewScan(scan, evidence, findings, registry, intake) {
    const byId = new Map(evidence.map(row => [row.id, row]));
    const reviews = {};
    for (const [dimension, ids] of Object.entries(reviewFactors)) {
        const key = dimension === "necessity" ? "ENI" : "ERI";
        const baseline = scan?.indices?.[key];
        const rows = ids.map(id => byId.get(id)).filter(row => row?.semanticRuleEligible);
        const adverse = rows.filter(row => row.status === "valid" && row.value < 50);
        const unresolved = rows.filter(row => row.status !== "valid");
        const state = adverse.length ? "review_required" : !baseline?.reliability || baseline.reliability.status !== "observed" ||
            unresolved.length || !rows.length ? "evidence_required" : "no_observed_challenge";
        reviews[dimension] = {state, baseline: baseline?.value ?? null,
            evidence: adverse.map(row => ({id: row.id, question: row.text, response: row.answer})),
            unresolved: unresolved.map(row => ({id: row.id, question: row.text, status: row.status})),
            interpretation: adverse.length ? (dimension === "necessity"
                ? "نشانه تخصصی برای بازبینی نیاز وجود دارد. منشأ مشکل و گزینه‌های ساده‌تر را مقایسه کنید."
                : "ضعف عملیاتی مرتبط با استقرار گزارش شد. پیش‌نیازها را مستقل بررسی کنید.")
                : state === "evidence_required" ? "عوامل تصمیم‌ساز هنوز به شواهد تکمیلی نیاز دارند."
                : "در پرسش‌های مرتبط، نشانه‌ای برای تغییر خط مبنا دیده نشد. تأیید مستقل لازم است."};
    }
    const areas = new Set((scan?.fit?.needs || []).map(need => need.id));
    const deepNeeds = findings.filter(item => issueNeeds[item.id]).map(item => ({id: issueNeeds[item.id],
        evidence: item.supportingEvidence.map(row => row.id)}));
    const fromDeep = new Map(deepNeeds.map(need => [need.id, need.evidence]));
    for (const id of fromDeep.keys()) areas.add(id);
    const capabilities = new Map(registry.capabilities.map(item => [item.id, item]));
    const coverage = [...areas].map(id => {
        const item = registry.needAreas[id];
        const listed = item.capabilities.map(key => capabilities.get(key)).filter(Boolean);
        const best = Math.max(0, ...listed.map(capability => registry.statusFactors[capability.status] || 0));
        const candidates = listed.map(capability => ({id: capability.id, name: capability.name, status: capability.status,
            statusLabel: registry.statusLabels[capability.status], limitation: capability.limitations, prerequisites: capability.prerequisites,
            assessment: capabilityAssessment(capability, intake)}));
        return {id, name: item.name, coverage: Math.round(100 * best), evidence: fromDeep.get(id) || [], candidates,
            limitations: listed.filter(capability => (registry.statusFactors[capability.status] || 0) === best)
                .map(capability => capability.limitations).filter(Boolean)};
    });
    const blocked = Object.values(reviews).some(review => review.state !== "no_observed_challenge")
        || ["CONDITIONAL", "INSUFFICIENT"].includes(scan?.erp?.code);
    return {...reviews, recommendation: blocked
        ? "تصمیم خرید یا استقرار مشروط است. پیش‌نیازها و شواهد متعارض را بررسی کنید."
        : "مسیر Scan برای بررسی گزینه‌ها حفظ شده است. تصمیم استقرار پس از بررسی مستقل نیازها و پیش‌نیازهاست.",
        alternatives: blocked ? ["اصلاح فرایند یا داده", "آزمون محدود ابزار تخصصی", "بازبینی ERP پس از تکمیل شواهد"]
            : scan?.erp?.alternatives || [],
        compatibility: {scanCoverage: scan?.fit?.coverage ?? null, areas: coverage,
            interpretation: "پوشش فهرست نیازهای ثبت‌شده بر مبنای رجیستری است؛ نتیجه آمادگی استقرار یا خرید از آن استنتاج نمی‌شود."}};
}
module.exports = {analyze, reviewScan};
