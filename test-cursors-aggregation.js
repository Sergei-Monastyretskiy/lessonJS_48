/**
 * Тестовий скрипт для перевірки Cursors та Aggregation API
 * 
 * Тестує:
 * - 5 endpoints для роботи з курсорами
 * - 7 endpoints для статистики та агрегацій
 */

const BASE_URL = 'http://localhost:3000';

// Кольорові виводи
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSection(title) {
    console.log('\n' + '='.repeat(70));
    log(title, 'bright');
    console.log('='.repeat(70));
}

function logTest(testName) {
    log(`\n📝 ТЕСТ: ${testName}`, 'blue');
}

function logSuccess(message) {
    log(`✅ ${message}`, 'green');
}

function logError(message) {
    log(`❌ ${message}`, 'red');
}

function logInfo(message) {
    log(`ℹ️  ${message}`, 'cyan');
}

// HTTP запит
async function makeRequest(url, options = {}) {
    try {
        const response = await fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });

        const data = await response.json();
        return { response, data };
    } catch (error) {
        throw new Error(`Помилка запиту: ${error.message}`);
    }
}

// ==================== ТЕСТИ КУРСОРІВ ====================

async function testCursorStream() {
    logTest('Cursor Stream - Потокова обробка');

    try {
        const { response, data } = await makeRequest(`${BASE_URL}/api/cursors/stream?limit=10`);

        if (response.status === 200 && data.success) {
            logSuccess(`Отримано ${data.count} користувачів через stream`);
            if (data.data && data.data.length > 0) {
                logInfo(`Приклад користувача: ${data.data[0].email}`);
            }
            return true;
        } else {
            logError(`Помилка: ${JSON.stringify(data)}`);
            return false;
        }
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testCursorBatchProcess() {
    logTest('Cursor Batch Process - Пакетна обробка');

    try {
        const operations = ['transform', 'filter', 'validate'];
        let allPassed = true;

        for (const operation of operations) {
            logInfo(`Тестування операції: ${operation}`);
            const { response, data } = await makeRequest(
                `${BASE_URL}/api/cursors/batch-process?operation=${operation}&batchSize=50`
            );

            if (response.status === 200 && data.success) {
                logSuccess(`${operation}: обробл ${data.stats.processed}, повернено ${data.stats.returned}`);
            } else {
                logError(`${operation} failed`);
                allPassed = false;
            }
        }

        return allPassed;
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testCursorIterate() {
    logTest('Cursor Iterate - Ручна ітерація');

    try {
        const { response, data } = await makeRequest(
            `${BASE_URL}/api/cursors/iterate?limit=100`
        );

        if (response.status === 200 && data.success) {
            logSuccess(`Ітеровано ${data.count} документів`);
            logInfo(`Є ще документи: ${data.hasMore}`);
            return true;
        } else {
            logError(`Помилка: ${JSON.stringify(data)}`);
            return false;
        }
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testCursorParallel() {
    logTest('Cursor Parallel Process - Паралельна обробка');

    try {
        const { response, data } = await makeRequest(
            `${BASE_URL}/api/cursors/parallel-process?chunks=4`
        );

        if (response.status === 200 && data.success) {
            logSuccess(`Оброблено ${data.stats.processedDocuments} документів`);
            logInfo(`Час обробки: ${data.stats.processingTimeMs}ms`);
            logInfo(`Середній час на документ: ${data.stats.averagePerDocument}`);
            logInfo(`Використано ${data.stats.chunks} паралельних процесів`);
            return true;
        } else {
            logError(`Помилка: ${JSON.stringify(data)}`);
            return false;
        }
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testCursorCountFiltered() {
    logTest('Cursor Count Filtered - Підрахунок з фільтрацією');

    try {
        // Тест без client filter
        let { response, data } = await makeRequest(
            `${BASE_URL}/api/cursors/count-filtered`
        );

        if (response.status === 200 && data.success) {
            logSuccess(`Знайдено в БД: ${data.counts.database}`);
        }

        // Тест з client filter
        ({ response, data } = await makeRequest(
            `${BASE_URL}/api/cursors/count-filtered?clientFilter=gmail`
        ));

        if (response.status === 200 && data.success) {
            logSuccess(`З фільтром "gmail": ${data.counts.afterClientFilter} з ${data.counts.database}`);
            logInfo(`Відфільтровано: ${data.counts.filtered} документів`);
            return true;
        } else {
            logError(`Помилка: ${JSON.stringify(data)}`);
            return false;
        }
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

// ==================== ТЕСТИ АГРЕГАЦІЙ ====================

async function testStatsBasic() {
    logTest('Stats Basic - Базова статистика');

    try {
        const { response, data } = await makeRequest(`${BASE_URL}/api/stats/basic`);

        if (response.status === 200 && data.success) {
            const stats = data.data;
            logSuccess(`Всього користувачів: ${stats.totalUsers}`);
            logInfo(`З іменем: ${stats.usersWithName}`);
            logInfo(`Без імені: ${stats.usersWithoutName}`);
            logInfo(`Середній вік акаунта: ${stats.averageAccountAge?.toFixed(1)} днів`);
            return true;
        } else {
            logError(`Помилка: ${JSON.stringify(data)}`);
            return false;
        }
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testStatsByDomain() {
    logTest('Stats By Domain - Групування за доменами');

    try {
        const { response, data } = await makeRequest(
            `${BASE_URL}/api/stats/by-domain?limit=5`
        );

        if (response.status === 200 && data.success) {
            logSuccess(`Знайдено ${data.data.length} доменів`);
            data.data.slice(0, 3).forEach((domain, i) => {
                logInfo(`${i + 1}. ${domain.domain}: ${domain.count} користувачів (${domain.percentage})`);
            });
            return true;
        } else {
            logError(`Помилка: ${JSON.stringify(data)}`);
            return false;
        }
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testStatsRegistrations() {
    logTest('Stats Registrations - Статистика реєстрацій');

    try {
        const groupings = ['day', 'month', 'year'];
        let allPassed = true;

        for (const groupBy of groupings) {
            logInfo(`Групування по: ${groupBy}`);
            const { response, data } = await makeRequest(
                `${BASE_URL}/api/stats/registrations?groupBy=${groupBy}&limit=5`
            );

            if (response.status === 200 && data.success) {
                logSuccess(`${groupBy}: ${data.data.length} періодів, тренд: ${data.summary.trend}`);
            } else {
                logError(`${groupBy} failed`);
                allPassed = false;
            }
        }

        return allPassed;
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testStatsComplex() {
    logTest('Stats Complex - Складна статистика');

    try {
        const { response, data } = await makeRequest(`${BASE_URL}/api/stats/complex`);

        if (response.status === 200 && data.success) {
            logSuccess(`Отримано ${data.count} груп статистики`);
            if (data.data.length > 0) {
                const sample = data.data[0];
                logInfo(`Приклад: домен ${sample.domain}, ${sample.count} користувачів, login: ${sample.loginPercentage}`);
            }
            return true;
        } else {
            logError(`Помилка: ${JSON.stringify(data)}`);
            return false;
        }
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testStatsActivity() {
    logTest('Stats Activity - Статистика активності');

    try {
        const { response, data } = await makeRequest(`${BASE_URL}/api/stats/activity`);

        if (response.status === 200 && data.success) {
            const stats = data.data;
            logSuccess('Статистика активності отримана');
            logInfo(`Активні сьогодні: ${stats.activeToday} (${stats.percentages.activeToday})`);
            logInfo(`Активні за тиждень: ${stats.activeWeek} (${stats.percentages.activeWeek})`);
            logInfo(`Активні за місяць: ${stats.activeMonth} (${stats.percentages.activeMonth})`);
            logInfo(`Ніколи не логінилися: ${stats.neverLoggedIn} (${stats.percentages.neverLoggedIn})`);
            return true;
        } else {
            logError(`Помилка: ${JSON.stringify(data)}`);
            return false;
        }
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testStatsTopUsers() {
    logTest('Stats Top Users - Топ користувачів');

    try {
        const criteria = ['newest', 'oldest', 'mostActive'];
        let allPassed = true;

        for (const sortBy of criteria) {
            logInfo(`Критерій: ${sortBy}`);
            const { response, data } = await makeRequest(
                `${BASE_URL}/api/stats/top-users?sortBy=${sortBy}&limit=3`
            );

            if (response.status === 200 && data.success) {
                logSuccess(`${sortBy}: отримано ${data.count} користувачів`);
                if (data.data.length > 0) {
                    logInfo(`  Перший: ${data.data[0].email}`);
                }
            } else {
                logError(`${sortBy} failed`);
                allPassed = false;
            }
        }

        return allPassed;
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

async function testStatsCustom() {
    logTest('Stats Custom - Кастомна агрегація');

    try {
        const pipeline = [
            { $match: { email: { $exists: true } } },
            { $group: { _id: null, total: { $sum: 1 } } }
        ];

        const { response, data } = await makeRequest(
            `${BASE_URL}/api/stats/custom`,
            {
                method: 'POST',
                body: JSON.stringify({ pipeline })
            }
        );

        if (response.status === 200 && data.success) {
            logSuccess(`Кастомна агрегація виконана`);
            logInfo(`Результат: ${JSON.stringify(data.data[0])}`);
            return true;
        } else {
            logError(`Помилка: ${JSON.stringify(data)}`);
            return false;
        }
    } catch (error) {
        logError(`Критична помилка: ${error.message}`);
        return false;
    }
}

// ==================== ГОЛОВНА ФУНКЦІЯ ====================

async function runAllTests() {
    logSection('🚀 ПОЧАТОК ТЕСТУВАННЯ CURSORS & AGGREGATION API');

    const results = {
        passed: 0,
        failed: 0,
        total: 0
    };

    const tests = [
        // Тести курсорів
        { name: 'Cursor Stream', fn: testCursorStream, category: 'Cursors' },
        { name: 'Cursor Batch Process', fn: testCursorBatchProcess, category: 'Cursors' },
        { name: 'Cursor Iterate', fn: testCursorIterate, category: 'Cursors' },
        { name: 'Cursor Parallel', fn: testCursorParallel, category: 'Cursors' },
        { name: 'Cursor Count Filtered', fn: testCursorCountFiltered, category: 'Cursors' },

        // Тести агрегацій
        { name: 'Stats Basic', fn: testStatsBasic, category: 'Aggregation' },
        { name: 'Stats By Domain', fn: testStatsByDomain, category: 'Aggregation' },
        { name: 'Stats Registrations', fn: testStatsRegistrations, category: 'Aggregation' },
        { name: 'Stats Complex', fn: testStatsComplex, category: 'Aggregation' },
        { name: 'Stats Activity', fn: testStatsActivity, category: 'Aggregation' },
        { name: 'Stats Top Users', fn: testStatsTopUsers, category: 'Aggregation' },
        { name: 'Stats Custom', fn: testStatsCustom, category: 'Aggregation' }
    ];

    let currentCategory = '';

    for (const test of tests) {
        // Вивести заголовок категорії
        if (test.category !== currentCategory) {
            logSection(`📊 ${test.category.toUpperCase()} TESTS`);
            currentCategory = test.category;
        }

        results.total++;
        try {
            const success = await test.fn();
            if (success) {
                results.passed++;
            } else {
                results.failed++;
            }
        } catch (error) {
            logError(`Критична помилка в тесті ${test.name}: ${error.message}`);
            results.failed++;
        }

        // Невелика затримка між тестами
        await new Promise(resolve => setTimeout(resolve, 300));
    }

    // Підсумок
    logSection('📊 РЕЗУЛЬТАТИ ТЕСТУВАННЯ');

    log(`\nВсього тестів: ${results.total}`, 'bright');
    logSuccess(`Пройдено: ${results.passed}`);
    logError(`Провалено: ${results.failed}`);

    const percentage = ((results.passed / results.total) * 100).toFixed(2);
    log(`\nУспішність: ${percentage}%`, percentage === '100.00' ? 'green' : 'yellow');

    // Детальна статистика по категоріях
    const cursorTests = tests.filter(t => t.category === 'Cursors').length;
    const aggTests = tests.filter(t => t.category === 'Aggregation').length;

    log(`\n📈 Статистика по категоріях:`, 'cyan');
    log(`  Cursors API: ${cursorTests} тестів`, 'cyan');
    log(`  Aggregation API: ${aggTests} тестів`, 'cyan');

    if (results.failed === 0) {
        log('\n🎉 ВСІ ТЕСТИ ПРОЙДЕНІ УСПІШНО!', 'green');
        log('✨ Cursors та Aggregation API працюють коректно', 'green');
    } else {
        log('\n⚠️  ДЕЯКІ ТЕСТИ ПРОВАЛИЛИСЬ', 'yellow');
        log('💡 Перевірте підключення до MongoDB та переконайтесь, що сервер запущений', 'yellow');
    }

    // Рекомендації
    if (results.passed > 0 && results.failed > 0) {
        log('\n💡 Рекомендації:', 'cyan');
        log('  1. Переконайтесь, що в базі є тестові дані', 'cyan');
        log('  2. Перевірте підключення до MongoDB Atlas', 'cyan');
        log('  3. Перегляньте логи сервера для деталей', 'cyan');
    }
}

// Запуск тестів
if (require.main === module) {
    runAllTests().catch(error => {
        logError(`\n🔥 Критична помилка: ${error.message}`);
        logInfo('Переконайтесь, що сервер запущений на http://localhost:3000');
        process.exit(1);
    });
}

module.exports = { runAllTests };
