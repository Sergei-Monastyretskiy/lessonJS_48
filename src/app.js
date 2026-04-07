const express = require('express');
const path = require('path');
const session = require('express-session');
const passport = require('passport');
const routes = require('./routes');
const authRoutes = require('./routes/auth');
const apiUsersRoutes = require('./routes/api-users');
const apiCursorsRoutes = require('./routes/api-cursors');
const apiStatsRoutes = require('./routes/api-stats');
const passportConfig = require('./config/passport-config');

const app = express();

// Ініціалізація Passport
passportConfig.initialize(passport);

// Налаштування шаблонізаторів
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'pug'); // За замовчуванням PUG
app.set('view cache', false); // Вимкнути кеш шаблонів для розробки

// Налаштування статичних файлів
app.use(express.static(path.join(__dirname, 'public')));

// Middleware для обробки JSON
app.use(express.json());

// Middleware для обробки URL-encoded даних
app.use(express.urlencoded({ extended: true }));

// Налаштування сесій
app.use(session({
    secret: 'your-secret-key-change-this-in-production', // Змініть на безпечний ключ у production
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false, // Встановіть true при використанні HTTPS
        maxAge: 24 * 60 * 60 * 1000 // 24 години
    }
}));

// Ініціалізація Passport і сесії
app.use(passport.initialize());
app.use(passport.session());

// Підключення маршрутів авторизації
app.use('/auth', authRoutes);

// Підключення API маршрутів для CRUD операцій
app.use('/api/users', apiUsersRoutes);

// Підключення API маршрутів для роботи з курсорами
app.use('/api/cursors', apiCursorsRoutes);

// Підключення API маршрутів для статистики та агрегацій
app.use('/api/stats', apiStatsRoutes);

// Підключення інших маршрутів
app.use('/', routes);

module.exports = app;
