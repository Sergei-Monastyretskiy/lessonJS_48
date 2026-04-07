/**
 * Контролер для ефективної роботи з великими обсягами даних через MongoDB курсори
 * 
 * MongoDB курсори дозволяють обробляти великі набори даних без завантаження
 * всіх документів у пам'ять одразу. Це значно зменшує споживання пам'яті
 * та покращує продуктивність при роботі з мільйонами записів.
 */

const User = require('../models/User');

/**
 * Потокова обробка користувачів через курсор
 * 
 * Використовує cursor().stream() для потокового читання даних.
 * Замість завантаження всіх документів у масив, обробляє їх по одному.
 * 
 * Переваги:
 * - Мінімальне споживання пам'яті
 * - Можливість обробки великих наборів даних
 * - Підтримка backpressure (автоматичне регулювання швидкості)
 * 
 * @route GET /api/cursors/stream
 * @query {string} filter - JSON фільтр MongoDB (опційно)
 * @query {string} projection - Поля для вибірки (опційно)
 * @query {number} batchSize - Розмір пакету (за замовчуванням 100)
 */
exports.streamUsers = async (req, res) => {
    try {
        const { filter = '{}', projection, batchSize = 100 } = req.query;

        // Парсинг фільтра
        let queryFilter = {};
        try {
            queryFilter = JSON.parse(filter);
        } catch (e) {
            return res.status(400).json({
                success: false,
                message: 'Невірний формат фільтра'
            });
        }

        // Створення курсору
        const cursor = User.find(queryFilter)
            .select(projection || '-password')
            .batchSize(parseInt(batchSize))
            .cursor();

        // Налаштування відповіді для streaming
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Transfer-Encoding', 'chunked');

        // Початок JSON масиву
        res.write('{"success":true,"data":[');

        let isFirst = true;
        let count = 0;

        // Обробка документів через stream
        cursor
            .on('data', (doc) => {
                // Додавання коми між документами
                if (!isFirst) {
                    res.write(',');
                }
                isFirst = false;
                count++;

                // Відправка документа
                res.write(JSON.stringify(doc));
            })
            .on('error', (error) => {
                console.error('Помилка курсору:', error);
                res.write(`],"error":"${error.message}","count":${count}}`);
                res.end();
            })
            .on('end', () => {
                // Завершення JSON
                res.write(`],"count":${count}}`);
                res.end();
            });

    } catch (error) {
        console.error('Помилка streamUsers:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при потоковій обробці користувачів',
            error: error.message
        });
    }
};

/**
 * Пакетна обробка користувачів через eachAsync
 * 
 * Використовує cursor().eachAsync() для послідовної обробки документів.
 * Дозволяє виконувати асинхронні операції для кожного документа.
 * 
 * Переваги:
 * - Контроль над обробкою кожного документа
 * - Можливість виконання асинхронних операцій
 * - Автоматичне керування backpressure
 * 
 * @route GET /api/cursors/batch-process
 * @query {string} filter - JSON фільтр MongoDB
 * @query {number} batchSize - Розмір пакету
 * @query {string} operation - Операція для виконання (transform, filter, validate)
 */
exports.batchProcess = async (req, res) => {
    try {
        const {
            filter = '{}',
            batchSize = 100,
            operation = 'transform'
        } = req.query;

        let queryFilter = {};
        try {
            queryFilter = JSON.parse(filter);
        } catch (e) {
            return res.status(400).json({
                success: false,
                message: 'Невірний формат фільтра'
            });
        }

        const results = [];
        let processed = 0;
        let errors = 0;

        // Створення курсору
        const cursor = User.find(queryFilter)
            .select('-password')
            .batchSize(parseInt(batchSize))
            .cursor();

        // Обробка кожного документа асинхронно
        await cursor.eachAsync(async (doc) => {
            processed++;

            try {
                let result;

                // Виконання операції в залежності від типу
                switch (operation) {
                    case 'transform':
                        // Трансформація даних
                        result = {
                            id: doc._id,
                            email: doc.email,
                            name: doc.name,
                            emailDomain: doc.email.split('@')[1],
                            accountAge: doc.createdAt ?
                                Math.floor((Date.now() - doc.createdAt) / (1000 * 60 * 60 * 24)) : 0
                        };
                        break;

                    case 'filter':
                        // Фільтрація документів
                        if (doc.name && doc.name.length > 5) {
                            result = {
                                id: doc._id,
                                email: doc.email,
                                name: doc.name
                            };
                        }
                        break;

                    case 'validate':
                        // Валідація документів
                        const isValid = doc.email && doc.email.includes('@');
                        result = {
                            id: doc._id,
                            email: doc.email,
                            valid: isValid,
                            issues: isValid ? [] : ['Invalid email format']
                        };
                        break;

                    default:
                        result = doc.toObject();
                }

                if (result) {
                    results.push(result);
                }
            } catch (error) {
                errors++;
                console.error(`Помилка обробки документа ${doc._id}:`, error);
            }
        });

        res.json({
            success: true,
            data: results,
            stats: {
                processed,
                returned: results.length,
                errors,
                operation
            }
        });

    } catch (error) {
        console.error('Помилка batchProcess:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при пакетній обробці',
            error: error.message
        });
    }
};

/**
 * Ітерація через курсор з обмеженням пам'яті
 * 
 * Демонструє ручну ітерацію через курсор з контролем пам'яті.
 * Використовує cursor.next() для отримання документів по одному.
 * 
 * @route GET /api/cursors/iterate
 * @query {string} filter - JSON фільтр
 * @query {number} limit - Максимальна кількість документів
 */
exports.iterateCursor = async (req, res) => {
    try {
        const { filter = '{}', limit = 1000 } = req.query;

        let queryFilter = {};
        try {
            queryFilter = JSON.parse(filter);
        } catch (e) {
            return res.status(400).json({
                success: false,
                message: 'Невірний формат фільтра'
            });
        }

        const results = [];
        let count = 0;
        const maxLimit = Math.min(parseInt(limit), 10000); // Обмеження для безпеки

        // Створення курсору
        const cursor = User.find(queryFilter)
            .select('-password')
            .lean()
            .cursor();

        // Ручна ітерація
        let doc = await cursor.next();

        while (doc !== null && count < maxLimit) {
            // Обробка документа
            results.push({
                id: doc._id,
                email: doc.email,
                name: doc.name,
                createdAt: doc.createdAt
            });

            count++;

            // Отримання наступного документа
            doc = await cursor.next();
        }

        // Закриття курсору
        await cursor.close();

        res.json({
            success: true,
            data: results,
            count,
            hasMore: doc !== null
        });

    } catch (error) {
        console.error('Помилка iterateCursor:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при ітерації курсору',
            error: error.message
        });
    }
};

/**
 * Паралельна обробка великих наборів даних
 * 
 * Розділяє велику колекцію на частини та обробляє їх паралельно
 * з використанням курсорів для кожної частини.
 * 
 * @route GET /api/cursors/parallel-process
 * @query {number} chunks - Кількість паралельних процесів (за замовчуванням 4)
 */
exports.parallelProcess = async (req, res) => {
    try {
        const { chunks = 4 } = req.query;
        const numChunks = Math.min(parseInt(chunks), 10); // Максимум 10 паралельних процесів

        // Отримання загальної кількості документів
        const totalCount = await User.countDocuments();
        const chunkSize = Math.ceil(totalCount / numChunks);

        console.log(`Паралельна обробка: ${totalCount} документів у ${numChunks} частинах`);

        // Створення промісів для паралельної обробки
        const promises = [];

        for (let i = 0; i < numChunks; i++) {
            const skip = i * chunkSize;

            const promise = (async () => {
                const results = [];
                const cursor = User.find({})
                    .select('email name createdAt')
                    .skip(skip)
                    .limit(chunkSize)
                    .lean()
                    .cursor();

                await cursor.eachAsync(async (doc) => {
                    results.push({
                        id: doc._id,
                        email: doc.email,
                        emailDomain: doc.email ? doc.email.split('@')[1] : null
                    });
                });

                return results;
            })();

            promises.push(promise);
        }

        // Очікування всіх паралельних операцій
        const startTime = Date.now();
        const chunksResults = await Promise.all(promises);
        const processingTime = Date.now() - startTime;

        // Об'єднання результатів
        const allResults = chunksResults.flat();

        res.json({
            success: true,
            data: allResults.slice(0, 100), // Обмежуємо вивід для прикладу
            stats: {
                totalDocuments: totalCount,
                processedDocuments: allResults.length,
                chunks: numChunks,
                chunkSize,
                processingTimeMs: processingTime,
                averagePerDocument: (processingTime / allResults.length).toFixed(2) + 'ms'
            }
        });

    } catch (error) {
        console.error('Помилка parallelProcess:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при паралельній обробці',
            error: error.message
        });
    }
};

/**
 * Підрахунок документів через курсор з фільтрацією
 * 
 * Ефективний підрахунок документів за допомогою курсору
 * та додаткової фільтрації в пам'яті.
 * 
 * @route GET /api/cursors/count-filtered
 * @query {string} filter - MongoDB фільтр
 * @query {string} clientFilter - Додаткова фільтрація на стороні сервера
 */
exports.countFiltered = async (req, res) => {
    try {
        const { filter = '{}', clientFilter } = req.query;

        let queryFilter = {};
        try {
            queryFilter = JSON.parse(filter);
        } catch (e) {
            return res.status(400).json({
                success: false,
                message: 'Невірний формат фільтра'
            });
        }

        let dbCount = 0;
        let clientCount = 0;
        const samples = [];

        const cursor = User.find(queryFilter)
            .select('email name createdAt')
            .lean()
            .cursor();

        await cursor.eachAsync(async (doc) => {
            dbCount++;

            // Додаткова фільтрація на стороні сервера (client-side filter)
            if (clientFilter) {
                const condition = clientFilter.toLowerCase();
                const matchesCondition =
                    (doc.email && doc.email.toLowerCase().includes(condition)) ||
                    (doc.name && doc.name.toLowerCase().includes(condition));

                if (matchesCondition) {
                    clientCount++;
                    if (samples.length < 5) {
                        samples.push({
                            email: doc.email,
                            name: doc.name
                        });
                    }
                }
            } else {
                clientCount++;
                if (samples.length < 5) {
                    samples.push({
                        email: doc.email,
                        name: doc.name
                    });
                }
            }
        });

        res.json({
            success: true,
            counts: {
                database: dbCount,
                afterClientFilter: clientCount,
                filtered: dbCount - clientCount
            },
            samples,
            hasClientFilter: !!clientFilter
        });

    } catch (error) {
        console.error('Помилка countFiltered:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при підрахунку',
            error: error.message
        });
    }
};
