# کارگاه بلور · Crystal Workshop

سایت تعاملی برای درس حالت جامد: ساخت سلول واحد، شبکه‌ی وارون، پراش اشعه‌ی ایکس، ابر‌سلول سه‌بعدی و حالت مسابقه.
یک سایت ایستا بدون بیلد است که با HTML، CSS و JavaScript ماژولار نوشته شده و برای اجرا فقط یک مرورگر مدرن با WebGL لازم دارد.

> **وضعیت:** منتشر شده روی GitHub Pages: [xdmustafa.github.io/Crystal-Workshop](https://xdmustafa.github.io/Crystal-Workshop/)
>
> **مخزن:** [XDMustafa/Crystal-Workshop](https://github.com/XDMustafa/Crystal-Workshop) — شاخهٔ `main`؛ GitHub Pages از ریشهٔ `main` ساخته می‌شود.

---

## فارسی

### نگاه کلی
«کارگاه بلور» یک ابزار آموزشی تعاملی برای درس حالت جامد است. همه‌چیز در مرورگر اجرا می‌شود: Three.js به‌صورت محلی در `vendor/` قرار دارد و فرمول‌های ریاضی با KaTeX (ورودی LaTeX) رندر می‌شوند. هیچ سرور، پایگاه داده یا مرحلهٔ build لازم نیست.

### حالت‌ها (از چپ به راست ترتیب منو)
1. **ساخت** — ساخت سلول واحد SC/BCC/FCC/HCP با برش اتم‌ها؛ محاسبهٔ سهم هر جایگاه با کسرها و شمارش اتم‌های درون سلول.
2. **همسایه** — انتخاب اتم و روشن‌کردن نزدیک‌ترین همسایه‌ها؛ نمایش عدد همسایگی و فاصلهٔ نزدیک‌ترین همسایه.
3. **انباشت** — تغییر شعاع اتم‌ها تا تماس کامل؛ مقایسهٔ بازده انباشتگی با SC/BCC/FCC/HCP.
4. **پرسش** — چهار پرسش برگهٔ ماکت با بازخورد و توضیح؛ گزینه‌های فاصله با LaTeX نمایش داده می‌شوند.
5. **لایه** — بازی چیدن لایه‌های فشرده A/B/C و تشخیص HCP، FCC یا نقص چیدمان.
6. **تاکردن** — انیمیشن تاکردن گستردهٔ کاغذی سلول.
7. **ویگنر** — سلول ویگنر–سایتز و اولین منطقهٔ بریلوئن.
8. **وارون** — شبکهٔ وارون تعاملی: سلول مستقیم، نقطه‌های وارون در واحدهای `2π/a`، بردارهای پایهٔ `b₁, b₂, b₃`، کلیک روی نقطه برای دیدن `(hkl)` و `|G|`، مقایسه با شبکهٔ مستقیم هم‌ساختار، منطقهٔ بریلوئن و جابه‌جایی `BCC ↔ FCC`.
9. **پراش** — شبیه‌سازی پراش پودری با `a = 3.6 Å` و `λ = 1.54 Å` (Cu Kα): تغییر `θ` با اسلایدر یا کشیدن روی نمودار، ظاهر شدن تدریجی پیک‌های مجاز، نمایش زندهٔ قانون براگ `2d sin θ = nλ`، پویش خودکار و هندسهٔ سه‌بعدی صفحه‌ها و پرتوها.
10. **فوق‌سلول** — ابر‌سلول `3×3×3` برای SC/BCC/FCC با شمارش اتم‌های معادل و نقطه‌های مرزی، انتخاب محور و لایه، صفحهٔ نیمه‌شفاف و کلیک روی اتم برای مختصات سلول.
11. **مسابقه** — چالش ۱۲۰ ثانیه‌ای: ساخت سلول و پاسخ به ۴ پرسش با امتیازدهی، توقف/ادامه با تغییر حالت، نتیجه و رتبه، و لینک چالش برای دوستان.

### فیزیک و فرمول‌ها
- شبکهٔ وارون در واحدهای `2π/a`:
  - SC: همهٔ سه‌تایی‌های صحیح → SC با یال `1`.
  - BCC: شرط `h + k + l` زوج → FCC با یال `2`.
  - FCC: همه زوج یا همه فرد → BCC با یال `2`.
  - `d = a / √(h² + k² + l²)` و `|G| = 2π / d`.
- پراش: بازتاب‌های مجاز BCC شرط `h + k + l` زوج و FCC شرط «همه زوج یا همه فرد»؛ مرتبه‌های بالاتر همان خانواده به‌صورت `(2h, 2k, 2l)` ظاهر می‌شوند.
- ابر‌سلول `3×3×3`: تعداد اتم‌های معادل `27 × N` (۲۷، ۵۴ یا ۱۰۸) و تعداد نقطه‌های شبکه‌ی نمایش‌داده‌شده با مرزها ۶۴ برای SC، ۹۱ برای BCC و ۱۷۲ برای FCC.
- امتیاز مسابقه: هر جایگاه درست `+10`، هر خطا `−2`، تکمیل سلول `+25`، هر پاسخ درست `+15`، و هر ثانیهٔ باقی‌مانده `+1`.

### لینک چالش چگونه کار می‌کند؟
لینک نتیجه چیزی شبیه این است:

```
https://<your-site>/#challenge=bcc&score=271
```

این لینک **کاملاً سمت کاربر** است و هیچ سرور یا پایگاه داده‌ای لازم ندارد:
- ساختار و رکورد در بخش `#fragment` نشانی قرار می‌گیرند؛ مرورگر این بخش را حتی به سرور نمی‌فرستد.
- هر کس لینک را باز کند، سایت همان ساختار را با هدف «زدن رکورد» شروع می‌کند.
- هیچ اطلاعاتی از کاربران ذخیره یا ارسال نمی‌شود و کاربران از نتیجهٔ هم باخبر نمی‌شوند؛ برای فرستادن رکورد جدید، لینک نتیجهٔ تازه را می‌فرستند.
- برای «جدول امتیاز»، اعلان، حساب کاربری یا ذخیرهٔ نتایج به‌صورت مرکزی به یک بک‌اند یا سرویس serverless نیاز است؛ این نسخه ندارد.
- میزبانی ایستا مثل GitHub Pages برای این قابلیت کافی است.

### اجرا
فایل‌ها ایستا هستند و مرحلهٔ build ندارند:

```bash
cd "Crystal Workshop"
python3 -m http.server 8080
# http://localhost:8080
```

یا در FreeMilk دکمهٔ **Run** را بزنید. برای دیدن سایت روی گوشی، همان صفحه در عرض کم (مثلاً ۳۹۳×۸۵۲) طراحی شده است.

### انتشار روی GitHub Pages
1. در GitHub یک مخزن خالی بسازید (مثلاً `crystal-workshop`).
2. برای به‌روزرسانی سایت بعد از تغییرات:
   ```bash
   git remote add origin https://github.com/<user>/crystal-workshop.git
   git push -u origin main
   ```
3. در GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**، شاخهٔ `main` و پوشهٔ `/ (root)`.
4. آدرس عمومی چیزی شبیه `https://<user>.github.io/crystal-workshop/` می‌شود. همان لینک را برای استاد بفرستید؛ لینک‌های چالش هم روی همین دامنه ساخته می‌شوند.

### ساختار پروژه
```
index.html          صفحهٔ اصلی، بارگذاری CSS/JS و KaTeX
style.css           طراحی Liquid Glass، حالت شب، ریسپانسیو گوشی
app.js              وضعیت برنامه، حالت‌ها، مسابقه، لینک چالش
scene.js            سلول‌ها، اتم‌ها، صحنهٔ Three.js و پالت
recip.js            شبکهٔ وارون و اثبات BCC↔FCC
xrd.js              فیزیک پراش، نمودار 2θ و هندسهٔ براگ
super.js            ابر‌سلول سه‌بعدی و مختصات سلول‌ها
stack.js            بازی چیدن لایه‌ها
fold.js             انیمیشن تاکردن گسترده
ws.js               سلول ویگنر–سایتز
i18n.js             متن‌های فارسی/انگلیسی
vendor/three.*.js   Three.js محلی
vendor/katex/       KaTeX 0.16.22 و فونت‌های آن
```

### نکته‌های فنی
- اعداد رابط کاربری در هر دو نسخه انگلیسی نمایش داده می‌شوند تا با فونت فارسی هم‌ترازی و خوانایی بهتری داشته باشند؛ فرمول‌ها با LaTeX/KaTeX رندر می‌شوند.
- فونت فارسی از `Estedad` یا `Vazirmatn` استفاده می‌کند و در نبودشان به `Tahoma` برمی‌گردد.
- همهٔ کتابخانه‌ها محلی هستند؛ سایت به CDN وابستگی ندارد.
- مرورگرهای مدرن با WebGL پشتیبانی می‌شوند.

### مرحلهٔ بعد
- **Manim** (انیمیشن ۲–۳ دقیقه‌ای) برای آخر گذاشته شده است؛ اسکریپت آن باید روی سیستم محلی کاربر اجرا شود.
- صفحه‌های میلر (اختیاری) هنوز ساخته نشده‌اند.

---

## English

### Overview
**Crystal Workshop** is an interactive solid-state physics teaching site: build unit cells, explore reciprocal lattices, simulate X-ray diffraction, inspect a 3D supercell and run a timed contest.
It is a plain static site (HTML, CSS, modular JavaScript) with no build step and no server. It only needs a modern browser with WebGL.

> **Status:** Published on GitHub Pages: [xdmustafa.github.io/Crystal-Workshop](https://xdmustafa.github.io/Crystal-Workshop/)
>
> **Repository:** [XDMustafa/Crystal-Workshop](https://github.com/XDMustafa/Crystal-Workshop) — branch `main`; GitHub Pages builds from the root of `main`.

### Modes (menu order)
1. **Build** — build SC/BCC/FCC/HCP unit cells by slicing atoms, count the fraction at each site and tally the atoms inside the cell.
2. **Nbrs** — pick an atom and light up its nearest neighbours; show coordination number and nearest-neighbour distance.
3. **Pack** — grow atoms until they touch; compare packing efficiency with SC/BCC/FCC/HCP.
4. **Quiz** — the four model-sheet questions with feedback and explanations; distance options are typeset with LaTeX.
5. **Stack** — stack close-packed A/B/C layers and classify HCP, FCC or a stacking fault.
6. **Fold** — animate the paper net folding into the unit cell.
7. **W–S** — Wigner–Seitz cell and the first Brillouin zone.
8. **Recip** — interactive reciprocal lattice: direct cell, reciprocal points in units of `2π/a`, primitive basis `b₁, b₂, b₃`, click a point for `(hkl)` and `|G|`, overlay the direct partner lattice, show the Brillouin zone and swap `BCC ↔ FCC`.
9. **XRD** — powder diffraction simulation for `a = 3.6 Å`, `λ = 1.54 Å` (Cu Kα): change `θ` with the slider or drag on the chart, reveal allowed peaks progressively, show Bragg’s law `2d sin θ = nλ` live, auto-scan and a 3D plane/beam geometry.
10. **Super** — `3×3×3` supercell for SC/BCC/FCC with equivalent and boundary-site counts, axis and layer selection, a translucent plane and clickable atoms with cell coordinates.
11. **Contest** — a 120-second challenge: build the cell and answer four questions for points, pause/resume by switching modes, view the result and rank, and share a challenge link.

### Physics and formulas
- Reciprocal lattice in units of `2π/a`:
  - SC: all integer triples → SC with edge `1`.
  - BCC: `h + k + l` even → FCC with edge `2`.
  - FCC: all even or all odd → BCC with edge `2`.
  - `d = a / √(h² + k² + l²)` and `|G| = 2π / d`.
- XRD: BCC keeps `h + k + l` even; FCC keeps all even or all odd. Higher orders of a family appear as `(2h, 2k, 2l)` at larger angles.
- `3×3×3` supercell: `27 × N` equivalent atoms (27, 54 or 108); drawn boundary-inclusive sites: 64 (SC), 91 (BCC), 172 (FCC).
- Contest scoring: correct site `+10`, mistake `−2`, cell complete `+25`, correct answer `+15`, and `+1` per second left.

### How the challenge link works
A result link looks like:

```
https://<your-site>/#challenge=bcc&score=271
```

It is **fully client-side** and needs no server or database:
- Structure and target score live in the URL `#fragment`; browsers do not send the fragment to the server.
- Anyone opening the link starts the same structure with “beat this score” as the target.
- Nothing is stored or transmitted, and players are not notified of each other’s attempts; to pass a new score on, send the new result link.
- A leaderboard, notifications, accounts or centrally stored results would need a backend or serverless database; this version does not have one.
- Any static host, including GitHub Pages, is enough for challenge links.

### Run locally
```bash
cd "Crystal Workshop"
python3 -m http.server 8080
# http://localhost:8080
```

Or press **Run** in FreeMilk. The layout is designed for phones too (tested at 393×852).

### Publish on GitHub Pages
1. Create an empty GitHub repository (for example `crystal-workshop`).
2. To update the published site after changes:
   ```bash
   git remote add origin https://github.com/<user>/crystal-workshop.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, branch `main`, folder `/ (root)`.
4. The public URL will be something like `https://<user>.github.io/crystal-workshop/`; send that to your professor. Challenge links use the same domain.

### Project layout
```
index.html          entry page, CSS/JS and KaTeX loading
style.css           Liquid Glass design, dark theme, phone layout
app.js              state, modes, contest, challenge links
scene.js            cells, atoms, Three.js scene and palette
recip.js            reciprocal lattice and BCC↔FCC proof
xrd.js              diffraction physics, 2θ chart, Bragg geometry
super.js            3D supercell and cell coordinates
stack.js            layer-stacking game
fold.js             paper-net folding animation
ws.js               Wigner–Seitz cell
i18n.js             Persian/English strings
vendor/three.*.js   local Three.js
vendor/katex/       KaTeX 0.16.22 and its fonts
```

### Technical notes
- UI numbers use Latin digits in both languages for better alignment with the Persian typeface; mathematical formulas are rendered from LaTeX with KaTeX.
- Persian text uses `Estedad` or `Vazirmatn`, falling back to `Tahoma`.
- All libraries are vendored locally; there is no CDN dependency.
- Modern WebGL-capable browsers are supported.

### Roadmap
- **Manim** (2–3 minute animation) is left for last and must be run on the user’s own machine.
- Miller-indices pages are optional and not built yet.
