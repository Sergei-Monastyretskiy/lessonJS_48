/**
 * Маршрути для роботи з MongoDB курсорами
 * 
 * Ці маршрути демонструють ефективну роботу з великими обсягами даних
 * без завантаження всіх документів у пам'ять одразу.
 */

const express = require('express');
const router = express.Router();
const cursorController = require('../controllers/usersCursorController');

/**
 * GET /api/cursors/stream
 * Потокова обробка користувачів
 * 
 * Query Parameters:
 * - filter: JSON фільтр MongoDB
 * - projection: Поля для вибірки
 * - batchSize: Розмір пакету (за замовчуванням 100)
 */
router.get('/stream', cursorController.streamUsers);

/**
 * GET /api/cursors/batch-process
 * Пакетна обробка з трансформацією
 * 
 * Query Parameters:
 * - filter: JSON фільтр MongoDB
 * - batchSize: Розмір пакету
 * - operation: transform|filter|validate
 */
router.get('/batch-process', cursorController.batchProcess);

/**
 * GET /api/cursors/iterate
 * Ручна ітерація через курсор
 * 
 * Query Parameters:
 * - filter: JSON фільтр
 * - limit: Максимальна кількість документів
 */
router.get('/iterate', cursorController.iterateCursor);

/**
 * GET /api/cursors/parallel-process
 * Паралельна обробка даних
 * 
 * Query Parameters:
 * - chunks: Кількість паралельних процесів (за замовчуванням 4)
 */
router.get('/parallel-process', cursorController.parallelProcess);

/**
 * GET /api/cursors/count-filtered
 * Підрахунок з фільтрацією
 * 
 * Query Parameters:
 * - filter: MongoDB фільтр
 * - clientFilter: Додаткова фільтрація на сервері
 */
router.get('/count-filtered', cursorController.countFiltered);

module.exports = router;
