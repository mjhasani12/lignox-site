# تحویل LignoX Website 3.0 به Hark

**وضعیت: Ready for Hark** برای بازطراحی روی نسخهٔ توسعه و Staging ایزوله. انتشار عمومی، استفاده از دادهٔ واقعی و اعتبارسنجی میدانی مجوز و بررسی مستقل لازم دارد.

## ورود و اجرای محلی

| محیط | نشانی | کاربرد |
|---|---|---|
| Staging محلی | https://localhost:18443/ | نسخهٔ موجود صفحات عمومی همراه با رابط‌ها و API جدید، روی PostgreSQL مستقل |
| رابط حساب | https://localhost:18443/account/ | ورود آزمایشی، سازمان، امنیت حساب و پیوند خدمات |
| Scan عملیاتی | https://localhost:18443/account/scan.html | اجرای جدید متصل به سرور و قابل آزمون بدون ورود |
| مرکز کنترل | https://localhost:18443/account/control.html | ورود مدیر با MFA و گردش سفارش و رسید |
| API | https://localhost:18443/openapi.json | قرارداد ماشین‌خوان واقعی سرویس |
| Development | http://localhost:18160/account/ | پورت انتخاب‌شدهٔ محلی این میزبان. پورت پیش‌فرض تنظیمات عمومی 8000 است. |

نشانی‌های localhost فقط روی میزبان اجرا باز می‌شوند. Staging از CA داخلی Caddy استفاده می‌کند. دستور اطمینان از CA و راه‌اندازی محیط تازه در [DEPLOYMENT.md](DEPLOYMENT.md) است. حساب آزمایشی و کلید TOTP مدیر فقط در فایل خصوصی تحویل به همراه این بسته ارائه شده‌اند و در Git نیستند. حساب‌ها، داده‌های ارزیابی، سازمان، مبلغ و اطلاعات رسید برای QA مصنوعی‌اند. از دستور پرداخت نمونه برای واریز وجه استفاده نکنید.

### اجرای Development از checkout تازه

1. شاخهٔ feature/lignox-website-engineering-v3 را checkout کنید. Python، Node و Docker Compose برای ساخت و آزمون نیاز هستند.
2. از .env.example یک .env خصوصی بسازید و WEBSITE_DB_PASSWORD و WEBSITE_DATABASE_URL مخصوص محیط را تنظیم کنید. در کانتینر، میزبان PostgreSQL نام سرویس db است. اگر پورت 8000 در اختیار نیست، WEBSITE_HTTP_PORT و WEBSITE_ORIGIN را هم‌زمان عوض کنید.
3. از ریشهٔ مخزن، docker compose -p lignox-website-dev up -d --build --wait را اجرا کنید. پس از health موفق، /account/ را باز کنید.
4. برای تست کامل از python -m pip install -r _website/requirements-dev.txt سپس python _website/run_tests.py استفاده کنید. runner از PostgreSQL موقت و دادهٔ مصنوعی استفاده می‌کند.

### اجرای Staging مستقل

1. از .staging.env.example یک .staging.env خصوصی بسازید. پورت HTTPS، WEBSITE_ORIGIN و رمز PostgreSQL مستقل انتخاب کنید. WEBSITE_MIGRATION_DATABASE_URL برای کاربر website و WEBSITE_DATABASE_URL برای website_runtime است. WEBSITE_RUNTIME_PASSWORD را مطابق URL حساب اجرایی و WEBSITE_MFA_KEYS را مستقل از کلیدهای دیگر تنظیم کنید.
2. python _website/staging_public.py .staging-public خروجی allowlist صفحات عمومی را از HEAD می‌سازد. اگر پوشه از قبل موجود است، مقصد تازه انتخاب کنید و WEBSITE_STAGING_STATIC_DIR را مطابق آن تنظیم کنید.
3. docker compose --env-file .staging.env -p lignox-website-staging -f compose.yaml -f compose.staging.yaml up -d --build --wait
4. تنها گواهی عمومی CA را از سرویس ingress دریافت کنید. حساب مدیر تازه در محیط خصوصی از طریق docker compose exec api python admin.py ساخته می‌شود. حساب‌های ارائه‌شده مخصوص همین میزبان هستند و در نصب تازه خودکار ایجاد نمی‌شوند. ثبت‌نام معمولی در نصب تازه به SMTP آزمایشی یا تأمین حساب مصنوعی مستقل نیاز دارد.

## نقشهٔ صفحات و جریان‌ها

- [فهرست کامل صفحات عمومی و رابط‌های خدمت](PAGE_INVENTORY.md)
- [جریان‌های ورود، ثبت‌نام، Scan، Deep، پرداخت، کد، مشاوره، تیم و مدیریت](USER_FLOWS.md)
- [حالت‌های موفقیت، شکست، انتظار، مجوز و دادهٔ خالی](UI_STATES.md)
- [اجزای قابل بازطراحی و مرز مسئولیت‌ها](COMPONENT_INVENTORY.md)

ورود مدیر و مشتری از همان /account/ آغاز می‌شود. تأیید ایمیل و بازنشانی رمز نیز از همان صفحه فعال می‌شوند و تغییر وضعیت از لینک نشانه‌گذاری‌شده انجام می‌گیرد. My LignoX مسیرهای /account/organization.html، /account/scan.html، /account/orders.html، /account/deep.html، /account/consulting.html، /account/teams.html و /account/privacy-tools.html را دارد. مرکز کنترل، /account/control.html، /account/consulting-control.html، /account/operations.html، /account/bank.html و /account/erasure-control.html را پوشش می‌دهد.

صفحهٔ عمومی موجود /360/ به‌عنوان تجربهٔ قبلی حفظ شده است. نسخهٔ جدید سروری در /account/scan.html است. ورود Deep از سفارش فعال‌شده در /account/orders.html انجام می‌شود. صفحهٔ سفارش، فرم وجه، بارگذاری رسید و مصرف کد را دارد. بررسی رسید و صدور کد از مرکز کنترل انجام می‌شود. هیچ مسیر عمومی به رسید خصوصی دسترسی ندارد.

## گزارش‌ها و مرز بازطراحی

- قالب PDF در _website/reports.py و نمودارهای برداری در _website/report_graphics.py هستند. گزارش آنلاین Scan از مدل scan-management-1 و Deep از deep-assessment-1 استفاده می‌کند.
- [قرارداد API](API_CONTRACT.md)، [قرارداد داده گزارش](REPORT_DATA_CONTRACT.md)، [قرارداد داده نمودار](CHART_DATA_CONTRACT.md)، [مدل امتیازدهی](SCORING_MODEL.md) و [قواعد تشخیصی](DIAGNOSTIC_RULES.md).
- Hark می‌تواند قالب، چیدمان، تایپوگرافی، CSS، تعاملات و نمودارها را بازطراحی کند. اسامی فیلدها، معنی واحدها، مقدار null، شناسهٔ شاهد و اقدام، وابستگی به نسخهٔ مدل، و جداسازی تناسب عملکردی از تصمیم خرید حفظ شوند.
- بررسی مجوز، MFA، وضعیت نشست، رضایت، انتقال مهمان، گردش پرداخت، مصرف کد، اعتبارسنجی، محاسبات و ذخیره‌سازی در Backend باقی می‌مانند. فرم‌ها از مخفی‌کردن دکمه به‌عنوان کنترل دسترسی استفاده نکنند.
- در فایل‌های نمایشی، دادهٔ مصنوعی برچسب داشته باشد. دادهٔ ناکافی را صفر یا نتیجهٔ قطعی نمایش ندهید. نمونه‌های PDF برای خوانایی و بررسی قرارداد هستند؛ هویت بصری نهایی در اختیار Hark است.

## امنیت، آزمون و موانع

[SECURITY.md](SECURITY.md)، [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)، [BACKUP_RESTORE.md](BACKUP_RESTORE.md)، [TEST_REPORT.md](TEST_REPORT.md)، [REPORT_VALIDATION.md](REPORT_VALIDATION.md) و [BACKLOG.md](BACKLOG.md) وضعیت را مستند می‌کنند. ابزارهای عمومی موجود، نسخهٔ سروری، SMTP و فایل‌های خصوصی به‌صورت مستقل استقرار می‌یابند. Production، DNS، نرم‌افزار صنعتی و دادهٔ عملیاتی در این تحویل تغییر نکرده‌اند.

SMTP خارجی، میزبانی Staging قابل دسترسی از خارج میزبان، تنظیمات Production و اعتبارسنجی میدانی Pending هستند. آزمون ایمیل با صندوق محلی/حمل کنترل‌شده، تأیید تحویل به سرویس خارجی محسوب نمی‌شود.

تست نهایی Freeze شامل ۳۶ تست JavaScript و ۲۳ تست Python، تست مرورگری Scan و گردش کامل پرداخت و Deep روی Staging، و بررسی بازیابی پشتیبان بود.
