#!/bin/bash

echo "🚀 Allure AI Analyzer - Быстрый старт"
echo "======================================"
echo ""

# Проверка Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js не установлен!"
    echo "   Установите Node.js: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v)
echo "✅ Node.js установлен: $NODE_VERSION"

# Проверка npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm не установлен!"
    exit 1
fi

NPM_VERSION=$(npm -v)
echo "✅ npm установлен: $NPM_VERSION"
echo ""

# Установка зависимостей
if [ ! -d "node_modules" ]; then
    echo "📦 Установка зависимостей..."
    npm install
    echo ""
fi

# Проверка .env файла
if [ ! -f ".env" ]; then
    echo "⚠️  Файл .env не найден!"
    echo "   Создаю из шаблона .env.example..."
    
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo "✅ Создан файл .env"
        echo ""
        echo "❗ ВАЖНО: Отредактируйте .env и добавьте ваши ключи:"
        echo "   - OPENAI_API_KEY (обязательно)"
        echo "   - SLACK_WEBHOOK_URL (опционально)"
        echo "   - JIRA_URL и JIRA_TOKEN (опционально)"
        echo ""
        read -p "Нажмите Enter после настройки .env файла..."
    else
        echo "❌ Файл .env.example не найден!"
        echo "   Создайте .env вручную с ключом OPENAI_API_KEY"
        exit 1
    fi
fi

# Проверка OPENAI_API_KEY
source .env
if [ -z "$OPENAI_API_KEY" ] || [ "$OPENAI_API_KEY" = "sk-your-openai-api-key-here" ]; then
    echo "❌ OPENAI_API_KEY не настроен!"
    echo "   Получите ключ на: https://platform.openai.com/api-keys"
    echo "   И добавьте его в файл .env"
    exit 1
fi

echo "✅ OPENAI_API_KEY настроен"
echo ""

# Проверка allure-results
if [ ! -d "allure-results" ]; then
    echo "📁 Папка allure-results не найдена"
    echo ""
    echo "Выберите действие:"
    echo "  1) Сгенерировать тестовые данные для демо"
    echo "  2) Указать путь к существующим Allure результатам"
    echo "  3) Выход"
    echo ""
    read -p "Ваш выбор (1-3): " choice
    
    case $choice in
        1)
            echo ""
            echo "🎲 Генерация тестовых данных..."
            node generate-test-data.js
            ;;
        2)
            read -p "Укажите путь к allure-results: " allure_path
            if [ -d "$allure_path" ]; then
                ln -s "$allure_path" allure-results
                echo "✅ Создана символическая ссылка"
            else
                echo "❌ Указанный путь не существует!"
                exit 1
            fi
            ;;
        3)
            echo "Выход..."
            exit 0
            ;;
        *)
            echo "❌ Неверный выбор!"
            exit 1
            ;;
    esac
    echo ""
fi

# Подсчет файлов результатов
RESULT_FILES=$(ls allure-results/*-result.json 2>/dev/null | wc -l)

if [ "$RESULT_FILES" -eq 0 ]; then
    echo "⚠️  В папке allure-results нет файлов результатов!"
    echo "   Запустите ваши UI-тесты с Allure reporter"
    exit 1
fi

echo "✅ Найдено результатов тестов: $RESULT_FILES"
echo ""

# Запуск анализатора
echo "🤖 Запуск AI-анализатора..."
echo "======================================"
echo ""

node index.js

# Проверка результата
if [ $? -eq 0 ]; then
    echo ""
    echo "======================================"
    echo "✅ Анализ завершен успешно!"
    echo ""
    echo "📊 Результаты:"
    echo "   - JSON отчет: analysis-report.json"
    
    if [ ! -z "$SLACK_WEBHOOK_URL" ]; then
        echo "   - Отправлено в Slack"
    fi
    
    if [ ! -z "$JIRA_URL" ]; then
        echo "   - Созданы issues в Jira"
    fi
    
    echo ""
    echo "💡 Совет: Просмотрите analysis-report.json для детального анализа"
else
    echo ""
    echo "❌ Ошибка при выполнении анализа!"
    echo "   Проверьте логи выше для деталей"
    exit 1
fi