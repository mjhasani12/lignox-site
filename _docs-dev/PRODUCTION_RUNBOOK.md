# راهنمای اجرایی استقرار سایت LignoX

## محدوده و نسخه

مبنای موتور و قراردادها برچسب `lignox-360-v0.2.1` است. این بسته الگوی قابل استقرار دارد و روی Production اجرا نشده است. در پذیرش Hark، Commit طراحی و manifest تازه جداگانه ثبت شوند. مرز پذیرش و اطلاعات لازم در [چک‌لیست Go-Live](GO_LIVE_CHECKLIST.md) است.

توپولوژی این بسته یک میزبان Linux برای سایت با Docker Engine، Compose v2، Git و Python برای ابزار مدیریت انتشار است. Caddy نقاط ورود عمومی ۸۰ و ۴۴۳ را می‌گیرد. PostgreSQL 16، API، worker ایمیل و وظیفه یک‌باره مهاجرت در شبکهٔ Compose هستند. دیسک داده و مقصد پشتیبان رمزگذاری‌شده، دسترسی SSH محدود، ساعت همگام و مانیتورینگ لازم‌اند. ظرفیت میزبان پس از اندازه‌گیری بار، حجم رسید و رشد داده تعیین شود. پایگاه داده و شبکهٔ نرم‌افزار صنعتی از این نصب مستقل‌اند.

## آماده‌سازی قبل از انتشار

1. در یک کاربر عملیاتی مجاز، release را در مسیر مستقل مانند `/srv/lignox-website/releases/<sha>` checkout کنید. دسترسی Docker را محدود به همان بهره‌برداران مجاز کنید. یک پروژه و Volume جدا برای Staging و Production داشته باشید. از نمونه‌های QA و تنظیمات staging در نسخه عمومی استفاده نکنید.
2. از [.production.env.example](../.production.env.example) فایل `/etc/lignox-website/production.env` بسازید. مالک فایل کاربر استقرار و مجوز `0600` باشد. مقدارهای واقعی در خزانهٔ مورد تأیید نگه داشته شوند. در خروجی‌های اشتراکی فقط از `docker compose config --quiet` استفاده کنید.
3. از IP و subnet خصوصی بدون تداخل برای شبکهٔ Docker استفاده کنید. IP تعریف‌شده برای ingress باید همان IP مجاز برای Forwarded Headers در API باشد. این الگو برای Caddy به‌عنوان اولین reverse proxy طراحی شده است. در صورت CDN یا proxy بیرونی، مسیر اعتماد و تشخیص IP واقعی جداگانه روی Staging تأیید شود. آزمون دریافت IP جدا برای دو مشتری و رد هدر مزورانه بخشی از Go-Live است.
4. روی فایروال فقط ingress مورد تأیید و SSH محدود باز شوند. PostgreSQL و API به host یا اینترنت port mapping ندارند. برای SMTP، خروجی TCP 587 یا پورت مصوب ارائه‌دهنده را برقرار کنید. برای گواهی، خروجی HTTPS و ورودی ۸۰/۴۴۳ باید در دسترس باشند. [شرایط صدور و تمدید Caddy](https://caddyserver.com/docs/automatic-https)
5. با export فهرست مجاز، فایل‌های عمومی همان Commit را در مسیر مستقل بسازید. برای Staging فایل robots تولیدشده را حفظ کنید و دسترسی را با شبکه خصوصی یا ACL میزبان محدود کنید. برای Production پس از مجوز تبدیل به نسخه عمومی، فایل robots انتشار را از همان Commit بازیابی کنید. مسیرهای `/api/*`، `/account/*`، `/report-charts/*` و `/openapi.json` از همان origin به API هدایت می‌شوند. `/360/` تجربه مرورگر و `/account/scan.html` مسیر سروری نسخهٔ عملیاتی است.
6. نسخهٔ Caddy و PostgreSQL 16 را از image آزموده‌شده با digest ثابت در manifest نگه دارید. نسخهٔ نهایی API را یک بار build کنید. شناسه و آرشیو یا registry digest تصویر نهایی و تصویر بازگشت را نگه دارید. به build مجدد از تگ‌های پایه به‌عنوان rollback تکیه نکنید.
7. تصویر API همهٔ سرویس‌های `migrate`، `api` و `mail` را تأمین می‌کند. ابتدا روی میزبان آزمایشی با داده‌های مصنوعی همین Compose، مهاجرت و مسیرهای کاربری را آزمایش کنید. الگوی Production برای استقرار واقعی به Runbook، تنظیمات واقعی و تأیید Go-Live نیاز دارد.

### جدول تنظیمات

| محل | مقادیر و قواعد |
|---|---|
| ورودی برنامه | `WEBSITE_HOSTNAME` دامنهٔ canonical، `WEBSITE_REDIRECT_HOSTNAME` نام مستعار تأییدشده، `WEBSITE_ORIGIN` دقیقاً `https://<canonical>` و `WEBSITE_ACME_EMAIL` ایمیل عملیات. Redirect و cookie بر اساس همان دامنه آزموده شوند. |
| انتشار | `WEBSITE_RELEASE_TAG` SHA تصویر، `WEBSITE_PUBLIC_DIR` مسیر مطلق خروجی، `WEBSITE_POSTGRES_IMAGE` و `WEBSITE_CADDY_IMAGE` با digest. `WEBSITE_INGRESS_IP` و `WEBSITE_DOCKER_SUBNET` در صورت تداخل عوض شوند. |
| PostgreSQL | دیتابیس `lignox_website`. مالک و کاربر مهاجرت `website` است. `WEBSITE_DB_PASSWORD` و `WEBSITE_MIGRATION_DATABASE_URL` باید همسان باشند و URL مهاجرت به `db:5432` وصل شود. در bootstrap نقش محدود `website_runtime` با `WEBSITE_RUNTIME_PASSWORD` مستقل و دست‌کم ۲۴ کاراکتر ایجاد می‌شود. `WEBSITE_DATABASE_URL` به همین نقش runtime وصل است. کاراکترهای خاص رمز را در DSN percent-encode کنید. نمونه از PostgreSQL سایت در Compose استفاده می‌کند. PostgreSQL مدیریت‌شده به تأیید الگویی برای grant، TLS و Backup مستقل نیاز دارد. |
| SMTP | `WEBSITE_SMTP_HOST`، `WEBSITE_SMTP_PORT`، `WEBSITE_SMTP_FROM` و در صورت احراز، `WEBSITE_SMTP_USER` و `WEBSITE_SMTP_PASSWORD`. worker از STARTTLS استفاده می‌کند. From باید تأییدشده باشد. SPF، DKIM و DMARC از رکوردهای مصوب ارائه‌دهنده پیروی کنند. |
| رمزنگاری | `WEBSITE_MFA_KEYS` و `WEBSITE_MAIL_KEYS` کلیدهای Fernet جداگانه‌اند. کلید تازه در ابتدای فهرست و کلیدهای قبلی تا پایان دوره مهاجرت، انقضای پیوندها و نگهداری Backup حفظ شوند. `WEBSITE_BACKUP_KEY` یک کلید مستقل ۳۲ بایتی URL-safe Base64 است که فقط در محیط runner پشتیبان تزریق می‌شود. |
| پرداخت و مدیر | ایمیل بهره‌بردار، MFA، اطلاعات حواله و مبلغ مصوب از مالک محصول. admin از ترمینال خصوصی ساخته می‌شود. برای QA فقط رسید و وجه مصنوعی استفاده شود. |
| تنظیم خارج از محدوده | الگوی استقرار adapter روایت خارجی را غیرفعال نگه می‌دارد. مسیر فعلی پرداخت دستی است. |

### فرمان‌های انتشار، فقط بعد از مجوز

```bash
git checkout --detach lignox-360-v0.2.1
release_sha="$(git rev-parse HEAD)"
docker build -f _website/Dockerfile -t "lignox-website-runtime:$release_sha" .
python3 _website/staging_public.py "/srv/lignox-website/public/$release_sha" --ref "$release_sha"
# فقط برای نسخه عمومی پس از تأیید:
git show "$release_sha:robots.txt" > "/srv/lignox-website/public/$release_sha/robots.txt"
# با فایل خصوصی که مقادیر WEBSITE_RELEASE_TAG و WEBSITE_PUBLIC_DIR آن با بالا مطابق است:
compose=(docker compose --env-file /etc/lignox-website/production.env -p lignox-website-production -f compose.yaml -f compose.production.yaml)
"${compose[@]}" config --quiet
"${compose[@]}" up -d --wait --wait-timeout 120
"${compose[@]}" ps -a
"${compose[@]}" exec api python admin.py
```

CLI مدیر را در ترمینال خصوصی اجرا کنید. در انتشار بعدی یا rollback حساب مدیر موجود را دوباره ایجاد نکنید. برای bootstrap تازه انتخاب و ثبت مدیر با MFA لازم است. مقدار وضعیت health نشان می‌دهد API به جدول حساب‌ها دسترسی دارد و سلامت واقعی ایمیل یا مجوزهای کسب‌وکار را پوشش نمی‌دهد.

## DNS و گواهی

قبل از تغییر، zone، TTL، مقصد فعلی و روش بازگشت را ذخیره کنید. تأیید کنید دامنه canonical و نام مستعار کدام‌اند. در پنجرهٔ تأییدشده فقط رکوردهای مربوط به وب را تغییر دهید. A را به IPv4 میزبان تأییدشده و AAAA را فقط در صورت IPv6 آزموده تنظیم کنید. اگر رکوردهای فعلی یا CAA مانع صدور هستند، تغییر لازم را برای همان پنجره ثبت کنید. رکوردهای ایمیل، TXT تأیید و MX را جداگانه حفظ کنید. ابتدا Staging با نام یا مسیر مجاز خود اعتبارسنجی شود. در cutover گواهی عمومی، نام‌های گواهی، زنجیره اعتماد، redirect، DNS از چند شبکه و دسترسی از ایران بررسی شوند. کلیدها و داده‌های Caddy در `/data` خصوصی‌اند. HSTS اولیه یک ساعت است و افزایش آن پس از بهره‌برداری پایدار نیاز به تصمیم مالک دارد. [راهنمای اعتبارسنجی و DNS برای TLS](https://caddyserver.com/docs/quick-starts/https)

## پایش، Backup و Rollback

- پیش از ورود داده واقعی، پایش بیرونی HTTPS و گواهی، health پایگاه داده، درصد 5xx، حجم دیسک، صف mail، و سن آخرین Backup موفق را وصل و مسیر دریافت هشدار را امتحان کنید. در log از ثبت بدنه، توکن‌، گذرواژه، لینک بازیابی و اطلاعات رسید خودداری کنید. فرایند پاکسازی مجاز را با `python retention.py` به‌صورت dry-run بررسی کنید. اجرای `--apply` پس از تأیید سیاست نگهداری انجام شود.
- Backup با `python _website/backup.py lignox-website-production /private/offsite-spool/<timestamp>.lxpg` از میزبان اجرا می‌شود. اسکریپت داده وب را به‌صورت AES-256-GCM می‌بندد. رسید نرمال‌شده داخل PostgreSQL است؛ فایل‌های انتشار، manifest، تنظیمات کنترل‌شده، state گواهی و کلیدها باید در مسیرهای مستقل نگهداری شوند. یک نسخه رمزگذاری‌شده بیرون میزبان و سیاست نسخه‌گردانی لازم است. تناوب و نگهداری با RPO/RTO مصوب تعیین شود. فرض برنامه‌ریزی پیشنهادی برای مذاکره پشتیبان هر شب و قبل از انتشار است.
- تمرین بازیابی روی پروژه و شبکهٔ جدا انجام شود. `python _website/backup.py lignox-website-recovery /private/offsite-spool/<timestamp>.lxpg --restore-test-db website_restore_a1b2c3` یک دیتابیس تازه می‌سازد. روی همان پروژه بررسی تعداد مهاجرت، حساب، Scan، Deep، سفارش و رسید، تأیید رمزگشایی MFA و صف ایمیل کنترل‌شده را انجام دهید. در محیط recovery از ارسال واقعی ایمیل جلوگیری کنید. نتیجه و زمان بازیابی ثبت شود. برای انتقال سرویس به دیتابیس بازیابی‌شده، پروژهٔ جدید را از نویسنده‌ها جدا نگه دارید، دیتابیس خالی مقصد را کنار بگذارید، نام نسخه بررسی‌شده را به `lignox_website` ارتقا دهید، مهاجرت/grant را دوباره اجرا کنید و پس از تطبیق داده‌ها مسیر ingress را با مجوز عوض کنید. [جزئیات ابزار Backup](BACKUP_RESTORE.md)
- **Rollback برنامه با حفظ داده**. در اولین نشانهٔ خرابی ورود، بروز خطای مهاجرت، نقض دسترسی، خطای پیوستهٔ گزارش/پرداخت یا افزایش 5xx بالاتر از آستانه مصوب، ورودی نوشتن را محدود و worker را متوقف کنید. اگر نسخه قبلی با schema و دادهٔ فعلی سازگار است، همان image، تنظیم و مسیر static قبلی را در فایل تنظیمات انتخاب کنید و `compose up -d --no-deps api mail ingress` را با تعریف نسخه قبلی اجرا کنید. سازگاری خواندن ۰٫۲٫۱ در قالب قبلی و رفتار پیش‌نویس باید پیش از پذیرش نسخه قبلی آزموده شود. پس از health و آزمون زنجیره ورود/گزارش، نوشتن را باز کنید. بازگشت DNS صرفاً با تأیید و به مقصد ذخیره‌شده انجام شود. ترافیک DNS تا انقضای TTL می‌تواند دو مقصد ببیند.
- **بازیابی داده در رخداد مخرب**. از داده فعلی snapshot بگیرید. Backup پیش از انتشار را در محیط جدا بازیابی کنید و سفارش‌ها، رسیدها، حساب‌ها و تغییرهای بعد از زمان Backup را با مالک مالی تطبیق دهید. زمان آخرین تغییر قابل بازیابی و از دست رفتن احتمالی داده گزارش شود. جایگزینی مستقیم دیتابیس Production، حذف Volume، force-push و overwrite فایل پشتیبان بخشی از روال نیستند.

## آنچه اکنون بررسی شده است

Compose Production با تنظیمات مصنوعی parse شد، API و PostgreSQL پورت عمومی ندارند، و Caddyfile در کانتینر بدون شبکه validate شد. Staging محلی و تست‌های نسخه در [TEST_REPORT.md](TEST_REPORT.md) ثبت شده‌اند. TLS عمومی، SMTP واقعی، تأیید DNS، زمان بازیابی و بار روی میزبان هدف باید همان‌جا بررسی شوند.

For the final visual release candidate, use the reviewed design commit and effective static export together with the frozen scoring tag. Install the approved full film derivatives after export using [MEDIA_RELEASE.md](MEDIA_RELEASE.md); check Range and on-demand playback. The full film derivatives are distributed separately. Industrial demo imagery must pass the license and publication checks in [INDUSTRIAL_ASSET_SANDBOX.md](INDUSTRIAL_ASSET_SANDBOX.md).
