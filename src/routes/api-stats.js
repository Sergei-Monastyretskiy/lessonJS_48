/**
 * Маршрути для статистики та агрегаційних запитів
 * 
 * MongoDB Aggregation Framework дозволяє виконувати складні аналітичні
 * запити безпосередньо в базі даних.
 */

const express = require('express');
const router = express.Router();
const statsController = require('../controllers/usersStatsController');

/**
 * GET /api/stats/basic
 * Базова статистика користувачів
 * 
 * Повертає:
 * - Загальна кількість користувачів
 * - Найстаріший/найновіший акаунт
 * - Середній вік акаунта
 */
router.get('/basic', statsController.getBasicStats);

/**
 * GET /api/stats/by-domain
 * Групування користувачів за email доменами
 * 
 * Query Parameters:
 * - limit: Кількість доменів (за замовчуванням 10)
 */
router.get('/by-domain', statsController.getUsersByDomain);

/**
 * GET /api/stats/registrations
 * Статистика реєстрацій по датах
 * 
 * Query Parameters:
 * - groupBy: day|month|year (за замовчуванням month)
 * - limit: Кількість періодів (за замовчуванням 12)
 */
router.get('/registrations', statsController.getRegistrationStats);

/**
 * GET /api/stats/complex
 * Складна статистика з множинними групуваннями
 * 
 * Комплексний аналіз з багатьма метриками
 */
router.get('/complex', statsController.getComplexStats);

/**
 * GET /api/stats/activity
 * Статистика активності користувачів
 * 
 * Повертає розподіл користувачів за активністю:
 * - Активні за добу/тиждень/місяць
 * - Неактивні користувачі
 */
router.get('/activity', statsController.getActivityStats);

/**
 * GET /api/stats/top-users
 * Топ користувачів за різними критеріями
 * 
 * Query Parameters:
 * - sortBy: oldest|newest|mostActive (за замовчуванням newest)
 * - limit: Кількість користувачів (за замовчуванням 10)
 */
router.get('/top-users', statsController.getTopUsers);

/**
 * POST /api/stats/custom
 * Кастомний агрегаційний запит
 * 
 * Body:
 * - pipeline: MongoDB aggregation pipeline (array)
 */
router.post('/custom', statsController.customAggregation);

module.exports = router;
