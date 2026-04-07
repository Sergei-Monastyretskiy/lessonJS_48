/**
 * Контролер для складних аналітичних запитів через MongoDB Aggregation Framework
 * 
 * MongoDB Aggregation Framework дозволяє виконувати складну обробку даних
 * безпосередньо в базі даних, що значно ефективніше ніж обробка в JavaScript.
 * 
 * Підтримувані операції:
 * - $match - фільтрація документів
 * - $group - групування та агрегація
 * - $project - трансформація документів
 * - $sort - сортування
 * - $limit/$skip - пагінація
 * - $lookup - об'єднання колекцій
 * - $unwind - розгортання масивів
 */

const User = require('../models/User');

/**
 * Базова статистика користувачів
 * 
 * Збирає загальну статистику: кількість, середні значення, мін/макс дати
 * 
 * @route GET /api/stats/basic
 */
exports.getBasicStats = async (req, res) => {
    try {
        const stats = await User.aggregate([
            {
                // Групування всіх документів
                $group: {
                    _id: null,
                    totalUsers: { $sum: 1 },
                    oldestAccount: { $min: '$createdAt' },
                    newestAccount: { $max: '$createdAt' },
                    lastLogin: { $max: '$lastLogin' },
                    // Підрахунок користувачів з іменем
                    usersWithName: {
                        $sum: {
                            $cond: [{ $ne: ['$name', null] }, 1, 0]
                        }
                    }
                }
            },
            {
                // Трансформація результату
                $project: {
                    _id: 0,
                    totalUsers: 1,
                    usersWithName: 1,
                    usersWithoutName: {
                        $subtract: ['$totalUsers', '$usersWithName']
                    },
                    oldestAccount: 1,
                    newestAccount: 1,
                    lastLogin: 1,
                    averageAccountAge: {
                        $divide: [
                            { $subtract: [new Date(), '$oldestAccount'] },
                            1000 * 60 * 60 * 24 // Конвертація в дні
                        ]
                    }
                }
            }
        ]);

        res.json({
            success: true,
            data: stats[0] || {
                totalUsers: 0,
                message: 'Немає користувачів у базі'
            }
        });

    } catch (error) {
        console.error('Помилка getBasicStats:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при отриманні базової статистики',
            error: error.message
        });
    }
};

/**
 * Групування користувачів за доменами email
 * 
 * Аналізує розподіл користувачів по email доменам
 * та визначає найпопулярніші домени
 * 
 * @route GET /api/stats/by-domain
 * @query {number} limit - Кількість доменів (за замовчуванням 10)
 */
exports.getUsersByDomain = async (req, res) => {
    try {
        const { limit = 10 } = req.query;

        const domainStats = await User.aggregate([
            {
                // Фільтрація користувачів з email
                $match: {
                    email: { $exists: true, $ne: null }
                }
            },
            {
                // Додавання поля domain
                $addFields: {
                    domain: {
                        $arrayElemAt: [
                            { $split: ['$email', '@'] },
                            1
                        ]
                    }
                }
            },
            {
                // Групування за доменом
                $group: {
                    _id: '$domain',
                    count: { $sum: 1 },
                    users: {
                        $push: {
                            email: '$email',
                            name: '$name',
                            createdAt: '$createdAt'
                        }
                    },
                    oldestUser: { $min: '$createdAt' },
                    newestUser: { $max: '$createdAt' }
                }
            },
            {
                // Сортування за кількістю
                $sort: { count: -1 }
            },
            {
                // Обмеження результатів
                $limit: parseInt(limit)
            },
            {
                // Трансформація результату
                $project: {
                    domain: '$_id',
                    count: 1,
                    percentage: {
                        $multiply: [
                            { $divide: ['$count', { $literal: 100 }] },
                            100
                        ]
                    },
                    sampleUsers: { $slice: ['$users', 3] },
                    oldestUser: 1,
                    newestUser: 1,
                    _id: 0
                }
            }
        ]);

        // Підрахунок загальної кількості для відсотків
        const totalUsers = await User.countDocuments({
            email: { $exists: true, $ne: null }
        });

        // Перерахунок відсотків
        const statsWithPercentage = domainStats.map(stat => ({
            ...stat,
            percentage: ((stat.count / totalUsers) * 100).toFixed(2) + '%'
        }));

        res.json({
            success: true,
            data: statsWithPercentage,
            total: {
                domains: domainStats.length,
                users: totalUsers
            }
        });

    } catch (error) {
        console.error('Помилка getUsersByDomain:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при аналізі доменів',
            error: error.message
        });
    }
};

/**
 * Статистика реєстрацій по датах
 * 
 * Аналізує кількість реєстрацій по днях/місяцях/роках
 * 
 * @route GET /api/stats/registrations
 * @query {string} groupBy - day, month, year (за замовчуванням month)
 * @query {number} limit - Кількість періодів
 */
exports.getRegistrationStats = async (req, res) => {
    try {
        const { groupBy = 'month', limit = 12 } = req.query;

        let dateFormat;
        switch (groupBy) {
            case 'day':
                dateFormat = '%Y-%m-%d';
                break;
            case 'year':
                dateFormat = '%Y';
                break;
            case 'month':
            default:
                dateFormat = '%Y-%m';
        }

        const stats = await User.aggregate([
            {
                $match: {
                    createdAt: { $exists: true }
                }
            },
            {
                // Групування за періодом
                $group: {
                    _id: {
                        $dateToString: {
                            format: dateFormat,
                            date: '$createdAt'
                        }
                    },
                    count: { $sum: 1 },
                    users: {
                        $push: {
                            email: '$email',
                            name: '$name'
                        }
                    }
                }
            },
            {
                $sort: { _id: -1 }
            },
            {
                $limit: parseInt(limit)
            },
            {
                $project: {
                    period: '$_id',
                    count: 1,
                    sampleUsers: { $slice: ['$users', 3] },
                    _id: 0
                }
            }
        ]);

        // Обчислення тренду
        const trend = stats.length >= 2 ?
            ((stats[0].count - stats[1].count) / stats[1].count * 100).toFixed(2) :
            0;

        res.json({
            success: true,
            data: stats,
            summary: {
                groupBy,
                periods: stats.length,
                latestPeriod: stats[0]?.period,
                latestCount: stats[0]?.count,
                trend: `${trend}%`
            }
        });

    } catch (error) {
        console.error('Помилка getRegistrationStats:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при аналізі реєстрацій',
            error: error.message
        });
    }
};

/**
 * Складна статистика з множинними групуваннями
 * 
 * Комплексний аналіз користувачів з багатьма метриками
 * 
 * @route GET /api/stats/complex
 */
exports.getComplexStats = async (req, res) => {
    try {
        const complexStats = await User.aggregate([
            {
                // Додавання обчислюваних полів
                $addFields: {
                    domain: {
                        $arrayElemAt: [
                            { $split: ['$email', '@'] },
                            1
                        ]
                    },
                    accountAgeMonths: {
                        $divide: [
                            { $subtract: [new Date(), '$createdAt'] },
                            1000 * 60 * 60 * 24 * 30
                        ]
                    },
                    hasName: { $ne: ['$name', null] },
                    hasLastLogin: { $ne: ['$lastLogin', null] }
                }
            },
            {
                // Множинне групування
                $group: {
                    _id: {
                        domain: '$domain',
                        hasName: '$hasName'
                    },
                    count: { $sum: 1 },
                    avgAccountAge: { $avg: '$accountAgeMonths' },
                    minAccountAge: { $min: '$accountAgeMonths' },
                    maxAccountAge: { $max: '$accountAgeMonths' },
                    usersWithLogin: {
                        $sum: {
                            $cond: ['$hasLastLogin', 1, 0]
                        }
                    }
                }
            },
            {
                $sort: { count: -1 }
            },
            {
                $limit: 20
            },
            {
                $project: {
                    domain: '$_id.domain',
                    hasName: '$_id.hasName',
                    count: 1,
                    avgAccountAgeMonths: {
                        $round: ['$avgAccountAge', 1]
                    },
                    minAccountAgeMonths: {
                        $round: ['$minAccountAge', 1]
                    },
                    maxAccountAgeMonths: {
                        $round: ['$maxAccountAge', 1]
                    },
                    usersWithLogin: 1,
                    loginPercentage: {
                        $concat: [
                            {
                                $toString: {
                                    $round: [
                                        {
                                            $multiply: [
                                                { $divide: ['$usersWithLogin', '$count'] },
                                                100
                                            ]
                                        },
                                        1
                                    ]
                                }
                            },
                            '%'
                        ]
                    },
                    _id: 0
                }
            }
        ]);

        res.json({
            success: true,
            data: complexStats,
            count: complexStats.length
        });

    } catch (error) {
        console.error('Помилка getComplexStats:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при складному аналізі',
            error: error.message
        });
    }
};

/**
 * Статистика активності користувачів
 * 
 * Аналіз останньої активності користувачів та групування по активності
 * 
 * @route GET /api/stats/activity
 */
exports.getActivityStats = async (req, res) => {
    try {
        const now = new Date();
        const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
        const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
        const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

        const activityStats = await User.aggregate([
            {
                $facet: {
                    // Активні за останню добу
                    activeToday: [
                        {
                            $match: {
                                lastLogin: { $gte: dayAgo }
                            }
                        },
                        {
                            $count: 'count'
                        }
                    ],
                    // Активні за тиждень
                    activeWeek: [
                        {
                            $match: {
                                lastLogin: { $gte: weekAgo }
                            }
                        },
                        {
                            $count: 'count'
                        }
                    ],
                    // Активні за місяць
                    activeMonth: [
                        {
                            $match: {
                                lastLogin: { $gte: monthAgo }
                            }
                        },
                        {
                            $count: 'count'
                        }
                    ],
                    // Неактивні (ніколи не логінилися)
                    neverLoggedIn: [
                        {
                            $match: {
                                $or: [
                                    { lastLogin: { $exists: false } },
                                    { lastLogin: null }
                                ]
                            }
                        },
                        {
                            $count: 'count'
                        }
                    ],
                    // Загальна кількість
                    total: [
                        {
                            $count: 'count'
                        }
                    ]
                }
            }
        ]);

        const stats = activityStats[0];
        const total = stats.total[0]?.count || 0;

        const result = {
            activeToday: stats.activeToday[0]?.count || 0,
            activeWeek: stats.activeWeek[0]?.count || 0,
            activeMonth: stats.activeMonth[0]?.count || 0,
            neverLoggedIn: stats.neverLoggedIn[0]?.count || 0,
            total
        };

        // Додавання відсотків
        result.percentages = {
            activeToday: total > 0 ? ((result.activeToday / total) * 100).toFixed(2) + '%' : '0%',
            activeWeek: total > 0 ? ((result.activeWeek / total) * 100).toFixed(2) + '%' : '0%',
            activeMonth: total > 0 ? ((result.activeMonth / total) * 100).toFixed(2) + '%' : '0%',
            neverLoggedIn: total > 0 ? ((result.neverLoggedIn / total) * 100).toFixed(2) + '%' : '0%'
        };

        res.json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error('Помилка getActivityStats:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при аналізі активності',
            error: error.message
        });
    }
};

/**
 * Топ користувачів за різними критеріями
 * 
 * @route GET /api/stats/top-users
 * @query {string} sortBy - oldest, newest, mostActive (за замовчуванням newest)
 * @query {number} limit - Кількість користувачів
 */
exports.getTopUsers = async (req, res) => {
    try {
        const { sortBy = 'newest', limit = 10 } = req.query;

        let sortCriteria = {};
        let matchCriteria = {};

        switch (sortBy) {
            case 'oldest':
                sortCriteria = { createdAt: 1 };
                break;
            case 'mostActive':
                sortCriteria = { lastLogin: -1 };
                matchCriteria = { lastLogin: { $exists: true } };
                break;
            case 'newest':
            default:
                sortCriteria = { createdAt: -1 };
        }

        const topUsers = await User.aggregate([
            {
                $match: matchCriteria
            },
            {
                $addFields: {
                    domain: {
                        $arrayElemAt: [
                            { $split: ['$email', '@'] },
                            1
                        ]
                    },
                    daysSinceCreated: {
                        $floor: {
                            $divide: [
                                { $subtract: [new Date(), '$createdAt'] },
                                1000 * 60 * 60 * 24
                            ]
                        }
                    },
                    daysSinceLogin: {
                        $cond: {
                            if: { $ne: ['$lastLogin', null] },
                            then: {
                                $floor: {
                                    $divide: [
                                        { $subtract: [new Date(), '$lastLogin'] },
                                        1000 * 60 * 60 * 24
                                    ]
                                }
                            },
                            else: null
                        }
                    }
                }
            },
            {
                $sort: sortCriteria
            },
            {
                $limit: parseInt(limit)
            },
            {
                $project: {
                    email: 1,
                    name: 1,
                    domain: 1,
                    createdAt: 1,
                    lastLogin: 1,
                    daysSinceCreated: 1,
                    daysSinceLogin: 1,
                    _id: 1
                }
            }
        ]);

        res.json({
            success: true,
            data: topUsers,
            count: topUsers.length,
            sortBy
        });

    } catch (error) {
        console.error('Помилка getTopUsers:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при отриманні топ користувачів',
            error: error.message
        });
    }
};

/**
 * Кастомний агрегаційний запит
 * 
 * Дозволяє виконати власний aggregation pipeline
 * 
 * @route POST /api/stats/custom
 * @body {array} pipeline - MongoDB aggregation pipeline
 */
exports.customAggregation = async (req, res) => {
    try {
        const { pipeline } = req.body;

        if (!Array.isArray(pipeline)) {
            return res.status(400).json({
                success: false,
                message: 'Pipeline має бути масивом'
            });
        }

        // Обмеження для безпеки
        if (pipeline.length > 10) {
            return res.status(400).json({
                success: false,
                message: 'Pipeline занадто довгий (максимум 10 stages)'
            });
        }

        const result = await User.aggregate(pipeline);

        res.json({
            success: true,
            data: result,
            count: result.length,
            pipeline
        });

    } catch (error) {
        console.error('Помилка customAggregation:', error);
        res.status(500).json({
            success: false,
            message: 'Помилка при виконанні кастомної агрегації',
            error: error.message
        });
    }
};
