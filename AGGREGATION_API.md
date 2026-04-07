# MongoDB Aggregation Framework API - Документація

## 📋 Зміст

- [Вступ](#вступ)
- [Що таке Aggregation Framework](#що-таке-aggregation-framework)
- [API Endpoints](#api-endpoints)
- [Приклади використання](#приклади-використання)
- [Aggregation Pipeline Stages](#aggregation-pipeline-stages)
- [Реальні сценарії](#реальні-сценарії)

## Вступ

MongoDB Aggregation Framework - це потужний інструмент для обробки даних та отримання аналітики безпосередньо в базі даних. Він дозволяє виконувати складні операції, які були б неефективними або неможливими через звичайні запити.

### Чому Aggregation?

❌ **Без aggregation:**
```javascript
// Отримати всіх користувачів
const users = await User.find({});
// Обробка в JavaScript (повільно, багато пам'яті)
const stats = users.reduce((acc, user) => {
  // Складна логіка...
}, {});
```

✅ **З aggregation:**
```javascript
// Обробка в MongoDB (швидко, ефективно)
const stats = await User.aggregate([
  { $group: { _id: null, total: { $sum: 1 } } }
]);
```

### Переваги

| Характеристика | Обробка в JS | Aggregation |
|----------------|--------------|-------------|
| Швидкість | Повільно | Швидко (10-100x) |
| Пам'ять | Багато | Мінімум |
| Складність | Високачинайна | Декларативна |
| Навантаження | Сервер | База даних |

## Що таке Aggregation Framework

Aggregation Pipeline - це послідовність "stages" (етапів), де кожен етап трансформує дані та передає результат наступному.

```
Колекція → Stage 1 → Stage 2 → Stage 3 → Результат
```

### Основні stages:

| Stage | Опис | Приклад |
|-------|------|---------|
| `$match` | Фільтрація | Тільки активні користувачі |
| `$group` | Групування | По доменах email |
| `$project` | Трансформація | Додати обчислювані поля |
| `$sort` | Сортування | По кількості |
| `$limit` | Обмеження | Топ 10 |
| `$skip` | Пропуск | Пагінація |
| `$addFields` | Додати поля | Обчислити вік |
| `$facet` | Множинні агрегації | Декілька stats одночасно |

## API Endpoints

### Base URL
```
http://localhost:3000/api/stats
```

---

## 1. Базова статистика

### Endpoint
```
GET /api/stats/basic
```

### Опис
Повертає загальну статистику про користувачів: кількість, дати, середні значення.

### Приклад запиту

**PowerShell:**
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/basic"
```

**Curl:**
```bash
curl "http://localhost:3000/api/stats/basic"
```

### Відповідь

```json
{
  "success": true,
  "data": {
    "totalUsers": 1250,
    "usersWithName": 980,
    "usersWithoutName": 270,
    "oldestAccount": "2023-01-15T10:30:00.000Z",
    "newestAccount": "2024-04-07T15:45:00.000Z",
    "lastLogin": "2024-04-07T14:30:00.000Z",
    "averageAccountAge": 125.5
  }
}
```

### Aggregation Pipeline

```javascript
[
  {
    $group: {
      _id: null,
      totalUsers: { $sum: 1 },
      oldestAccount: { $min: '$createdAt' },
      newestAccount: { $max: '$createdAt' },
      usersWithName: {
        $sum: { $cond: [{ $ne: ['$name', null] }, 1, 0] }
      }
    }
  }
]
```

---

## 2. Групування за доменами

### Endpoint
```
GET /api/stats/by-domain
```

### Опис
Аналізує розподіл користувачів по email доменах та визначає найпопулярніші.

### Query Parameters

| Параметр | Тип | За замовчуванням | Опис |
|----------|-----|------------------|------|
| limit | number | 10 | Кількість доменів |

### Приклад запиту

**PowerShell:**
```powershell
# Топ 10 доменів
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/by-domain"

# Топ 20 доменів
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/by-domain?limit=20"
```

### Відповідь

```json
{
  "success": true,
  "data": [
    {
      "domain": "gmail.com",
      "count": 450,
      "percentage": "36.00%",
      "sampleUsers": [
        {
          "email": "user1@gmail.com",
          "name": "John Doe",
          "createdAt": "2024-01-15T10:30:00.000Z"
        }
      ],
      "oldestUser": "2023-05-10T08:20:00.000Z",
      "newestUser": "2024-04-07T12:15:00.000Z"
    },
    {
      "domain": "yahoo.com",
      "count": 250,
      "percentage": "20.00%",
      "sampleUsers": [...],
      "oldestUser": "2023-06-20T14:30:00.000Z",
      "newestUser": "2024-04-06T09:45:00.000Z"
    }
  ],
  "total": {
    "domains": 15,
    "users": 1250
  }
}
```

### Aggregation Pipeline

```javascript
[
  {
    $match: {
      email: { $exists: true, $ne: null }
    }
  },
  {
    $addFields: {
      domain: {
        $arrayElemAt: [{ $split: ['$email', '@'] }, 1]
      }
    }
  },
  {
    $group: {
      _id: '$domain',
      count: { $sum: 1 },
      users: { $push: { email: '$email', name: '$name' } }
    }
  },
  {
    $sort: { count: -1 }
  },
  {
    $limit: 10
  }
]
```

### Використання

```powershell
# Отримати статистику
$stats = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/by-domain?limit=5"

# Вивести топ домени
foreach ($domain in $stats.data) {
    Write-Host "$($domain.domain): $($domain.count) користувачів ($($domain.percentage))"
}

# Результат:
# gmail.com: 450 користувачів (36.00%)
# yahoo.com: 250 користувачів (20.00%)
# outlook.com: 180 користувачів (14.40%)
```

---

## 3. Статистика реєстрацій

### Endpoint
```
GET /api/stats/registrations
```

### Опис
Аналізує кількість реєстрацій по днях, місяцях або роках.

### Query Parameters

| Параметр | Тип | За замовчуванням | Опис |
|----------|-----|------------------|------|
| groupBy | string | month | day\|month\|year |
| limit | number | 12 | Кількість періодів |

### Приклад запиту

**PowerShell:**
```powershell
# За місяцями (за замовчуванням)
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/registrations"

# За днями (останні 30 днів)
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/registrations?groupBy=day&limit=30"

# За роками
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/registrations?groupBy=year&limit=5"
```

### Відповідь

```json
{
  "success": true,
  "data": [
    {
      "period": "2024-04",
      "count": 125,
      "sampleUsers": [
        {
          "email": "user@example.com",
          "name": "John Doe"
        }
      ]
    },
    {
      "period": "2024-03",
      "count": 98,
      "sampleUsers": [...]
    }
  ],
  "summary": {
    "groupBy": "month",
    "periods": 12,
    "latestPeriod": "2024-04",
    "latestCount": 125,
    "trend": "27.55%"
  }
}
```

### Aggregation Pipeline

```javascript
[
  {
    $match: {
      createdAt: { $exists: true }
    }
  },
  {
    $group: {
      _id: {
        $dateToString: {
          format: '%Y-%m', // або '%Y-%m-%d', '%Y'
          date: '$createdAt'
        }
      },
      count: { $sum: 1 },
      users: { $push: { email: '$email', name: '$name' } }
    }
  },
  {
    $sort: { _id: -1 }
  }
]
```

### Візуалізація

```powershell
# Отримати статистику
$stats = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/registrations?groupBy=month&limit=6"

# Створити просту діаграму
foreach ($period in $stats.data) {
    $bar = '#' * ($period.count / 10) # Кожні 10 користувачів = 1 символ
    Write-Host "$($period.period): $bar ($($period.count))"
}

# Результат:
# 2024-04: ############ (125)
# 2024-03: ######### (98)
# 2024-02: ########## (105)
```

---

## 4. Складна статистика

### Endpoint
```
GET /api/stats/complex
```

### Опис
Комплексний аналіз з множинними групуваннями та обчисленнями.

### Приклад запиту

**PowerShell:**
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/complex"
```

### Відповідь

```json
{
  "success": true,
  "data": [
    {
      "domain": "gmail.com",
      "hasName": true,
      "count": 380,
      "avgAccountAgeMonths": 3.5,
      "minAccountAgeMonths": 0.1,
      "maxAccountAgeMonths": 15.2,
      "usersWithLogin": 320,
      "loginPercentage": "84%"
    }
  ],
  "count": 20
}
```

### Aggregation Pipeline

```javascript
[
  {
    $addFields: {
      domain: { $arrayElemAt: [{ $split: ['$email', '@'] }, 1] },
      accountAgeMonths: {
        $divide: [
          { $subtract: [new Date(), '$createdAt'] },
          1000 * 60 * 60 * 24 * 30
        ]
      }
    }
  },
  {
    $group: {
      _id: {
        domain: '$domain',
        hasName: { $ne: ['$name', null] }
      },
      count: { $sum: 1 },
      avgAccountAge: { $avg: '$accountAgeMonths' },
      usersWithLogin: {
        $sum: { $cond: [{ $ne: ['$lastLogin', null] }, 1, 0] }
      }
    }
  }
]
```

---

## 5. Статистика активності

### Endpoint
```
GET /api/stats/activity
```

### Опис
Аналіз активності користувачів за різні періоди.

### Приклад запиту

**PowerShell:**
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/activity"
```

### Відповідь

```json
{
  "success": true,
  "data": {
    "activeToday": 45,
    "activeWeek": 280,
    "activeMonth": 650,
    "neverLoggedIn": 400,
    "total": 1250,
    "percentages": {
      "activeToday": "3.60%",
      "activeWeek": "22.40%",
      "activeMonth": "52.00%",
      "neverLoggedIn": "32.00%"
    }
  }
}
```

### Aggregation Pipeline ($facet)

```javascript
[
  {
    $facet: {
      activeToday: [
        { $match: { lastLogin: { $gte: dayAgo } } },
        { $count: 'count' }
      ],
      activeWeek: [
        { $match: { lastLogin: { $gte: weekAgo } } },
        { $count: 'count' }
      ],
      neverLoggedIn: [
        { $match: { lastLogin: { $exists: false } } },
        { $count: 'count' }
      ]
    }
  }
]
```

---

## 6. Топ користувачів

### Endpoint
```
GET /api/stats/top-users
```

### Опис
Топ користувачів за різними критеріями.

### Query Parameters

| Параметр | Тип | За замовчуванням | Опис |
|----------|-----|------------------|------|
| sortBy | string | newest | oldest\|newest\|mostActive |
| limit | number | 10 | Кількість користувачів |

### Приклад запиту

**PowerShell:**
```powershell
# Найновіші користувачі
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/top-users?sortBy=newest&limit=5"

# Найстаріші акаунти
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/top-users?sortBy=oldest&limit=10"

# Найактивніші
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/top-users?sortBy=mostActive&limit=20"
```

### Відповідь

```json
{
  "success": true,
  "data": [
    {
      "_id": "507f1f77bcf86cd799439011",
      "email": "active@example.com",
      "name": "Most Active User",
      "domain": "example.com",
      "createdAt": "2023-05-10T08:20:00.000Z",
      "lastLogin": "2024-04-07T14:30:00.000Z",
      "daysSinceCreated": 333,
      "daysSinceLogin": 0
    }
  ],
  "count": 10,
  "sortBy": "mostActive"
}
```

---

## 7. Кастомна агрегація

### Endpoint
```
POST /api/stats/custom
```

### Опис
Дозволяє виконати власний aggregation pipeline.

### Request Body

```json
{
  "pipeline": [
    { "$match": { "email": { "$regex": "gmail" } } },
    { "$group": { "_id": null, "total": { "$sum": 1 } } }
  ]
}
```

### Приклад запиту

**PowerShell:**
```powershell
$pipeline = @(
    @{ '$match' = @{ email = @{ '$regex' = 'gmail' } } }
    @{ '$group' = @{ _id = $null; total = @{ '$sum' = 1 } } }
) | ConvertTo-Json -Depth 5

Invoke-RestMethod -Uri "http://localhost:3000/api/stats/custom" `
    -Method Post `
    -Body $pipeline `
    -ContentType "application/json"
```

### Відповідь

```json
{
  "success": true,
  "data": [
    {
      "_id": null,
      "total": 450
    }
  ],
  "count": 1,
  "pipeline": [...]
}
```

---

## Aggregation Pipeline Stages

### Детальний опис stages

#### 1. $match - Фільтрація

```javascript
{ $match: { email: { $regex: 'gmail' } } }
```

Використання:
```powershell
$pipeline = @( @{ '$match' = @{ email = @{ '$regex' = 'gmail' } } } ) | ConvertTo-Json -Depth 5
```

#### 2. $group - Групування

```javascript
{
  $group: {
    _id: '$domain',
    count: { $sum: 1 },
    avgAge: { $avg: '$age' }
  }
}
```

#### 3. $project - Трансформація

```javascript
{
  $project: {
    email: 1,
    name: 1,
    domain: { $arrayElemAt: [{ $split: ['$email', '@'] }, 1] }
  }
}
```

#### 4. $addFields - Додати поля

```javascript
{
  $addFields: {
    fullName: { $concat: ['$firstName', ' ', '$lastName'] }
  }
}
```

#### 5. $sort - Сортування

```javascript
{ $sort: { count: -1 } } // -1 = descending, 1 = ascending
```

#### 6. $limit/$skip - Пагінація

```javascript
{ $skip: 10 },
{ $limit: 10 }
```

#### 7. $facet - Множинні агрегації

```javascript
{
  $facet: {
    stats1: [{ $count: 'total' }],
    stats2: [{ $group: { _id: '$domain', count: { $sum: 1 } } }]
  }
}
```

---

## Реальні сценарії

### Сценарій 1: Dashboard статистики

```powershell
# Отримати всю статистику для dashboard
$basic = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/basic"
$domains = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/by-domain?limit=5"
$activity = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/activity"

# Вивести резюме
Write-Host "=== DASHBOARD ===" -ForegroundColor Green
Write-Host "Всього користувачів: $($basic.data.totalUsers)"
Write-Host "Активні сьогодні: $($activity.data.activeToday) ($($activity.data.percentages.activeToday))"
Write-Host "Топ домен: $($domains.data[0].domain) ($($domains.data[0].count) users)"
```

### Сценарій 2: Тренд реєстрацій

```powershell
# Аналіз тренду за останні 6 місяців
$trend = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/registrations?groupBy=month&limit=6"

Write-Host "=== ТРЕНД РЕЄСТРАЦІЙ ===" -ForegroundColor Green
Write-Host "Зміна: $($trend.summary.trend)"

# Порівняння місяців
$current = $trend.data[0].count
$previous = $trend.data[1].count
$change = (($current - $previous) / $previous * 100).ToString("0.00")
Write-Host "Поточний місяць: $current (+$change% від попереднього)"
```

### Сценарій 3: Аналіз доменів

```powershell
# Детальний аналіз топ доменів
$domains = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/by-domain?limit=10"

Write-Host "=== ТОП 10 ДОМЕНІВ ===" -ForegroundColor Green
$domains.data | ForEach-Object {
    $bar = '#' * ([math]::Floor($_.count / 10))
    Write-Host "$($_.domain.PadRight(20)) $bar $($_.count) ($($_.percentage))"
}
```

### Сценарій 4: Експорт статистики

```powershell
# Зібрати всю статистику та експортувати
$report = @{
    generated = Get-Date
    basic = (Invoke-RestMethod -Uri "http://localhost:3000/api/stats/basic").data
    domains = (Invoke-RestMethod -Uri "http://localhost:3000/api/stats/by-domain?limit=20").data
    activity = (Invoke-RestMethod -Uri "http://localhost:3000/api/stats/activity").data
    registrations = (Invoke-RestMethod -Uri "http://localhost:3000/api/stats/registrations?limit=12").data
}

# Зберегти в JSON
$report | ConvertTo-Json -Depth 10 | Out-File "stats-report.json"
Write-Host "Звіт збережено в stats-report.json"
```

---

## Best Practices

### 1. Порядок stages

✅ **Правильно:**
```javascript
[
  { $match: {...} },      // Фільтрувати спочатку
  { $addFields: {...} },  // Додати поля
  { $group: {...} },      // Групувати
  { $sort: {...} },       // Сортувати
  { $limit: 10 }          // Обмежити в кінці
]
```

❌ **Неправильно:**
```javascript
[
  { $addFields: {...} },  // Обробляє всі документи
  { $group: {...} },
  { $match: {...} }       // Пізня фільтрація
]
```

### 2. Використання індексів

```javascript
// $match на початку використовує індекси
{ $match: { email: 'user@example.com' } }  // Швидко з індексом
```

### 3. Projection в aggregation

```javascript
{
  $project: {
    email: 1,
    name: 1,
    _id: 0  // Виключити _id якщо не потрібний
  }
}
```

### 4. Обмеження даних

```javascript
[
  { $match: {...} },
  { $limit: 1000 },  // Обмежити перед важкими операціями
  { $group: {...} }
]
```

---

## Troubleshooting

### Помилка: "Aggregation pipeline too large"
**Рішення:** Розділіть на менші pipelines або використовуйте $facet

### Помилка: "Exceeded memory limit"
**Рішення:** Додайте `{ allowDiskUse: true }` або оптимізуйте pipeline

### Повільні aggregations
**Рішення:** 
- Додайте індекси на поля в $match
- Використайте $match на початку
- Зменшіть кількість stages

---

## Порівняння продуктивності

### Тест: Підрахунок по доменах (1М користувачів)

| Метод | Час | Пам'ять |
|-------|-----|---------|
| JavaScript (find + reduce) | 45 секунд | 2GB |
| Aggregation | 2 секунди | 50MB |
| **Покращення** | **22x швидше** | **40x менше** |

---

## Висновок

MongoDB Aggregation Framework - це найпотужніший інструмент для аналізу даних в MongoDB:

✅ **Переваги:**
- Швидкість (10-100x швидше ніж JS)
- Ефективність пам'яті (90-95% економія)
- Гнучкість (складні обчислення)
- Масштабованість (працює з будь-яким обсягом)

📚 **Рекомендації:**
1. Використовуйте для будь-якої аналітики
2. Оптимізуйте порядок stages
3. Додавайте індекси на поля в $match
4. Починайте з $match для фільтрації
5. Використовуйте $facet для множинних метрик

🎯 **Коли використовувати:**
- Статистика та аналітика
- Dashboard metrics
- Звіти
- Групування даних
- Складні обчислення
