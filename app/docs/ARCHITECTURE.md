# Модулі LelekaThoughts

Структура після рефакторингу 29 листопада 2026. Зовнішній вигляд, маршрути,
формати запитів, правила доступу та поведінка залишаються чинними.

## Вебверсія

- `app/components/leleka/app-shell.tsx` — оболонка, навігація та вибір екрана.
- `app/components/leleka/features/<feature>/` — екрани стрічки, пошуку,
  профілю, ланцюжків, серій, збереженого, сповіщень, налаштувань і модерації.
- `app/components/leleka/shared/` — заголовок сторінки, рядок профілю
  та спільний контракт PageProps.
- `app/components/leleka/provider.tsx` — сесія, стан застосунку,
  черга оновлень, підписки realtime та захист від застарілих відповідей.
- `app/lib/leleka/data/snapshot.ts` — завантаження й складання Snapshot;
  не керує життєвим циклом React і не змінює поточні запити.
- `app/lib/leleka/api/supabase.ts` — єдиний екземпляр браузерного клієнта.
- `app/lib/leleka/api/actions.ts` — виклики app_action.
- `app/lib/leleka/api/account.ts` — проксі акаунта.
- `app/lib/leleka/api/posts.ts` — читання постів і безпечних платних прев'ю.
- `app/lib/leleka/api/billing.ts` — платіжний API та відображення ціни.
- `app/lib/leleka/api/media.ts` — обробка, завантаження й видалення медіа.

Окремі наявні UI-модулі auth, composer, post-card, stories, messages,
billing і my-blog відповідають за свої сценарії. styles.css, themes.css,
brand.css та blog.css збережено без змін.

Внутрішній код імпортує потрібний API-модуль безпосередньо. client.ts і
paid-content.ts залишені як сумісні експорти для старих інтеграцій.
Не створювати другий Supabase-клієнт у компонентах.

## Flutter / Android

- `mobile/lib/main.dart` — ініціалізація Flutter, Supabase і AppStore.
- `mobile/lib/app/application.dart` — тема, локалі та HomeShell з навігацією.
- `mobile/lib/features/<feature>/` — екрани стрічки, пошуку, профілю,
  збереженого, сповіщень, повідомлень, налаштувань, ланцюжків,
  чернеток і модерації. Приватний State залишається поруч зі своїм Widget.
- `mobile/lib/shared/` — PersonTile та AuthRequired.
- `mobile/lib/core/config.dart` — публічна конфігурація, теми контенту
  та рядок вибірки постів; привілейованих ключів тут немає.
- `mobile/lib/core/records.dart` — тип LelekaRecord і перетворення даних.
- `mobile/lib/l10n/translations.dart` — словник інтерфейсу.
- `mobile/lib/store.dart` — AppStore, сесія, стан і поточні операції.

Окремі модулі auth, editor, posts, stories, blog, palette та widgets
зберігають свої обов'язки. screens.dart і публічні експорти main.dart/store.dart
збережені для сумісності. Внутрішні екрани імпортуються безпосередньо.

## Backend

Supabase Edge Functions уже розділено за endpoint: account, media,
private-media, cleanup, billing і billing-hook. Спільні платіжні
утиліти розташовані в functions/_shared/billing/, завантаження —
у functions/_shared/media-upload.ts.

SQL-файли та історія міграцій не перебудовуються під час цього рефакторингу.
Нове розташування UI та клієнтського коду не потребує міграції production-бази
або повторної публікації Edge Functions.

## Правила подальших змін

1. Новий екран розміщувати в каталозі відповідної функції.
2. Повторно використовуваний UI виносити у shared або ui; запити — в api/data.
3. Компонент не має створювати власний Supabase-клієнт або зберігати чужу сесію.
4. Зміни SQL/RLS, платіжних перевірок і сценаріїв користувача виконувати окремо
   від переміщення та форматування коду.
5. Не переносити server-only ключі в публічні config-файли.

## Перевірки

З каталогу app:

```powershell
npm run build:vercel
node --import tsx --test scripts/billing-database.test.ts scripts/billing-payments.test.ts scripts/security-regression.test.ts scripts/blog-database.test.ts scripts/messages-database.test.ts
```

З каталогу mobile:

```powershell
../.tooling/flutter/bin/flutter.bat analyze --no-fatal-infos
../.tooling/flutter/bin/flutter.bat test
../.tooling/flutter/bin/flutter.bat build apk --release
```

Для збірки APK потрібні JAVA_HOME та ANDROID_HOME, як у наявному локальному
налаштуванні. Flutter може показувати інформаційні зауваження щодо
застарілих SDK-імпортів; це окрема міграція SDK.
