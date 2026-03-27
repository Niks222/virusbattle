// Telegram WebApp
const tg = window.Telegram.WebApp;
tg.expand();
tg.enableClosingConfirmation();

// Глобальные переменные
let userId = null;
let userData = null;
let crashInterval = null;
let currentPage = 'home';

// Инициализация
async function init() {
    // Получаем user_id
    const urlParams = new URLSearchParams(window.location.search);
    userId = urlParams.get('start');
    
    if (!userId && tg.initDataUnsafe?.user) {
        userId = tg.initDataUnsafe.user.id;
    }
    
    if (!userId) {
        userId = 'test_user';
    }
    
    // Обновляем username
    if (tg.initDataUnsafe?.user?.username) {
        document.getElementById('username').textContent = `@${tg.initDataUnsafe.user.username}`;
    }
    
    // Загружаем данные пользователя
    await loadUserData();
    
    // Настройка навигации
    setupNavigation();
    
    // Загружаем главную страницу
    loadPage('home');
    
    // Запускаем polling для краш-игры
    startCrashPolling();
}

// Загрузка данных пользователя
async function loadUserData() {
    try {
        const response = await fetch(`/api/user/${userId}`);
        const data = await response.json();
        if (data.success) {
            userData = data.user;
            document.getElementById('balance').textContent = userData.balance_stars;
        }
    } catch (error) {
        console.error('Error loading user data:', error);
        showToast('Ошибка загрузки данных');
    }
}

// Обновление баланса
async function updateBalance() {
    await loadUserData();
}

// Показать уведомление
function showToast(message, duration = 2000) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
}

// Настройка навигации
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const page = item.dataset.page;
            loadPage(page);
        });
    });
}

// Загрузка страницы
async function loadPage(page) {
    currentPage = page;
    
    // Обновляем активную кнопку
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.page === page) {
            item.classList.add('active');
        }
    });
    
    const content = document.getElementById('content');
    
    switch (page) {
        case 'home':
            content.innerHTML = renderHome();
            break;
        case 'cases':
            content.innerHTML = '<div class="text-center">Загрузка...</div>';
            await loadCasesPage();
            break;
        case 'roulette':
            content.innerHTML = renderRoulette();
            setupRoulette();
            break;
        case 'crash':
            content.innerHTML = renderCrash();
            setupCrash();
            break;
        case 'profile':
            content.innerHTML = '<div class="text-center">Загрузка...</div>';
            await loadProfilePage();
            break;
    }
}

// ========== ГЛАВНАЯ СТРАНИЦА ==========
function renderHome() {
    return `
        <div class="game-card" onclick="loadPage('roulette')">
            <div class="game-card-left">
                <div class="game-icon">🎰</div>
                <div class="game-info">
                    <div class="game-title">Русская рулетка</div>
                    <div class="game-desc">50% шанс выигрыша x2</div>
                </div>
            </div>
            <div class="game-right">→</div>
        </div>
        <div class="game-card" onclick="loadPage('crash')">
            <div class="game-card-left">
                <div class="game-icon">💥</div>
                <div class="game-info">
                    <div class="game-title">Crash</div>
                    <div class="game-desc">Множитель растет, успей вывести</div>
                </div>
            </div>
            <div class="game-right">→</div>
        </div>
        <div class="game-card" onclick="loadPage('cases')">
            <div class="game-card-left">
                <div class="game-icon">📦</div>
                <div class="game-info">
                    <div class="game-title">Кейсы</div>
                    <div class="game-desc">Открывайте кейсы и получайте предметы</div>
                </div>
            </div>
            <div class="game-right">→</div>
        </div>
        <div class="game-card" onclick="startMining()">
            <div class="game-card-left">
                <div class="game-icon">⛏️</div>
                <div class="game-info">
                    <div class="game-title">Майнинг</div>
                    <div class="game-desc" id="miningDesc">Запустите майнинг на 8 часов</div>
                </div>
            </div>
            <div class="game-right" id="miningStatus"></div>
        </div>
        <div class="game-card" onclick="loadPage('profile')">
            <div class="game-card-left">
                <div class="game-icon">👤</div>
                <div class="game-info">
                    <div class="game-title">Профиль</div>
                    <div class="game-desc">Статистика и инвентарь</div>
                </div>
            </div>
            <div class="game-right">→</div>
        </div>
    `;
}

// ========== РУЛЕТКА ==========
function renderRoulette() {
    return `
        <div class="roulette-wheel">
            <div id="rouletteResult" class="roulette-result">🎰</div>
            <div class="roulette-stats">Шанс выигрыша: 50% | Множитель: x2</div>
        </div>
        <div class="bet-buttons" id="rouletteBets"></div>
    `;
}

function setupRoulette() {
    const betButtons = document.getElementById('rouletteBets');
    const bets = [10, 50, 100, 500, 1000, 5000];
    
    betButtons.innerHTML = bets.map(amount => `
        <button class="btn" onclick="rouletteBet(${amount})">${amount} ★</button>
    `).join('');
}

async function rouletteBet(amount) {
    if (userData.balance_stars < amount) {
        showToast(`❌ Недостаточно ★! Нужно ${amount} ★`);
        return;
    }
    
    const resultDiv = document.getElementById('rouletteResult');
    resultDiv.innerHTML = '🎲';
    resultDiv.classList.add('spin');
    
    try {
        const response = await fetch('/api/roulette', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: parseInt(userId), bet_amount: amount })
        });
        const result = await response.json();
        
        if (result.success) {
            if (result.win) {
                resultDiv.innerHTML = `✅ +${result.win_amount} ★`;
                showToast(`🎉 Вы выиграли ${result.win_amount} ★!`);
            } else {
                resultDiv.innerHTML = `❌ -${amount} ★`;
                showToast(`💔 Вы проиграли ${amount} ★`);
            }
            await updateBalance();
            
            setTimeout(() => {
                resultDiv.innerHTML = '🎰';
                resultDiv.classList.remove('spin');
            }, 1500);
        }
    } catch (error) {
        console.error('Roulette error:', error);
        showToast('Ошибка при игре');
        resultDiv.innerHTML = '🎰';
        resultDiv.classList.remove('spin');
    }
}

// ========== CRASH ==========
function renderCrash() {
    return `
        <div class="crash-container">
            <div id="crashMultiplier" class="crash-multiplier">1.00x</div>
            <div id="crashStatus" class="crash-status">⚡ Ставки принимаются...</div>
            <div class="bet-buttons" id="crashBets"></div>
            <button id="crashCashoutBtn" class="btn btn-primary" onclick="cashoutCrash()">💰 ВЫВЕСТИ</button>
        </div>
    `;
}

function setupCrash() {
    const betButtons = document.getElementById('crashBets');
    const bets = [10, 50, 100, 500, 1000];
    
    betButtons.innerHTML = bets.map(amount => `
        <button class="btn" onclick="crashBet(${amount})">${amount} ★</button>
    `).join('');
    
    getCrashStatus();
}

async function getCrashStatus() {
    try {
        const response = await fetch(`/api/crash/status?user_id=${userId}`);
        const data = await response.json();
        
        const multiplierEl = document.getElementById('crashMultiplier');
        const statusEl = document.getElementById('crashStatus');
        
        if (data.is_active) {
            multiplierEl.textContent = `${data.multiplier}x`;
            multiplierEl.classList.remove('crashed');
            statusEl.innerHTML = '📈 Игра активна! Выводите вовремя!';
        } else {
            multiplierEl.textContent = `💥 КРАШ! ${data.multiplier}x`;
            multiplierEl.classList.add('crashed');
            statusEl.innerHTML = '💀 Игра завершена. Ожидайте следующую...';
        }
    } catch (error) {
        console.error('Error getting crash status:', error);
    }
}

function startCrashPolling() {
    if (crashInterval) clearInterval(crashInterval);
    crashInterval = setInterval(() => {
        if (currentPage === 'crash') {
            getCrashStatus();
        }
    }, 500);
}

async function crashBet(amount) {
    if (userData.balance_stars < amount) {
        showToast(`❌ Недостаточно ★! Нужно ${amount} ★`);
        return;
    }
    
    try {
        const response = await fetch('/api/crash/bet', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: parseInt(userId), bet_amount: amount })
        });
        const result = await response.json();
        
        if (result.success) {
            showToast(`✅ Ставка ${amount} ★ принята!`);
            await updateBalance();
        } else {
            showToast(`❌ ${result.detail || 'Ошибка'}`);
        }
    } catch (error) {
        console.error('Crash bet error:', error);
        showToast('Ошибка при ставке');
    }
}

async function cashoutCrash() {
    try {
        const response = await fetch('/api/crash/cashout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: parseInt(userId) })
        });
        const result = await response.json();
        
        if (result.success) {
            showToast(`💰 Выведено ${result.win_amount} ★! Множитель: ${result.multiplier}x`);
            await updateBalance();
        } else {
            showToast(`❌ ${result.detail || 'Нет активной ставки'}`);
        }
    } catch (error) {
        console.error('Cashout error:', error);
        showToast('Ошибка при выводе');
    }
}

// ========== КЕЙСЫ ==========
async function loadCasesPage() {
    try {
        const response = await fetch('/api/cases/list');
        const data = await response.json();
        
        const content = document.getElementById('content');
        content.innerHTML = `
            <div class="case-grid">
                ${data.cases.map(c => `
                    <div class="case-item" onclick="openCase('${c.key}')">
                        <div class="case-icon">${c.image}</div>
                        <div class="case-name">${c.name}</div>
                        <div class="case-price">${c.price > 0 ? c.price + ' ★' : 'Бесплатно'}</div>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        console.error('Error loading cases:', error);
        document.getElementById('content').innerHTML = '<div class="text-center">Ошибка загрузки кейсов</div>';
    }
}

async function openCase(caseKey) {
    try {
        const response = await fetch('/api/cases/open', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: parseInt(userId), case_key: caseKey })
        });
        const result = await response.json();
        
        if (result.success) {
            showToast(result.message);
            await updateBalance();
            
            // Показываем анимацию выпадения
            showModal(`
                <div style="text-align: center">
                    <div style="font-size: 48px; margin-bottom: 16px;">${result.rarity_icon}</div>
                    <div style="font-size: 24px; font-weight: bold; color: ${result.rarity_color};">${result.item_name}</div>
                    <div style="font-size: 20px; margin: 16px 0;">+${result.reward} ★</div>
                    <button class="btn btn-primary" onclick="closeModal()">Закрыть</button>
                </div>
            `);
        } else {
            showToast(`❌ ${result.error}`);
        }
    } catch (error) {
        console.error('Error opening case:', error);
        showToast('Ошибка при открытии кейса');
    }
}

// ========== ПРОФИЛЬ ==========
async function loadProfilePage() {
    try {
        const [userRes, statsRes, inventoryRes] = await Promise.all([
            fetch(`/api/user/${userId}`),
            fetch(`/api/user/${userId}/stats`),
            fetch(`/api/inventory/${userId}`)
        ]);
        
        const userDataRes = await userRes.json();
        const statsData = await statsRes.json();
        const inventoryData = await inventoryRes.json();
        
        const user = userDataRes.user;
        const stats = statsData.stats;
        const inventory = inventoryData.items;
        
        const content = document.getElementById('content');
        content.innerHTML = `
            <div class="game-card">
                <div class="game-title">📊 Статистика</div>
                <div style="margin-top: 12px;">
                    <div>🎰 Всего ставок: ${stats.total_bets}</div>
                    <div>✅ Побед: ${stats.total_wins}</div>
                    <div>📈 Winrate: ${stats.win_rate.toFixed(1)}%</div>
                    <div>🏆 Выиграно: ${stats.total_won} ★</div>
                </div>
            </div>
            
            <div class="game-card" onclick="loadReferral()">
                <div class="game-card-left">
                    <div class="game-icon">👥</div>
                    <div class="game-info">
                        <div class="game-title">Рефералы</div>
                        <div class="game-desc">Приглашайте друзей и получайте бонусы</div>
                    </div>
                </div>
                <div class="game-right">→</div>
            </div>
            
            <div class="game-card" onclick="loadLeaderboard()">
                <div class="game-card-left">
                    <div class="game-icon">🏆</div>
                    <div class="game-info">
                        <div class="game-title">Таблица лидеров</div>
                        <div class="game-desc">Кто заработал больше всех</div>
                    </div>
                </div>
                <div class="game-right">→</div>
            </div>
            
            <div class="game-card" onclick="loadInventory()">
                <div class="game-card-left">
                    <div class="game-icon">📦</div>
                    <div class="game-info">
                        <div class="game-title">Инвентарь (${inventory.length})</div>
                        <div class="game-desc">Стоимость: ${inventoryData.total_value} ★</div>
                    </div>
                </div>
                <div class="game-right">→</div>
            </div>
            
            <div class="game-card" onclick="dailyReward()">
                <div class="game-card-left">
                    <div class="game-icon">🎁</div>
                    <div class="game-info">
                        <div class="game-title">Ежедневный бонус</div>
                        <div class="game-desc">Получите ${DAILY_REWARD} ★ каждый день</div>
                    </div>
                </div>
                <div class="game-right">→</div>
            </div>
        `;
    } catch (error) {
        console.error('Error loading profile:', error);
        document.getElementById('content').innerHTML = '<div class="text-center">Ошибка загрузки профиля</div>';
    }
}

async function loadReferral() {
    try {
        const response = await fetch(`/api/referral/${userId}`);
        const data = await response.json();
        
        showModal(`
            <div style="text-align: center">
                <div style="font-size: 48px; margin-bottom: 16px;">👥</div>
                <div style="font-size: 20px; font-weight: bold;">Реферальная система</div>
                <div style="margin: 16px 0;">
                    <div>Приглашено: ${data.count}</div>
                    <div>Заработано: ${data.earned} ★</div>
                    <div>Бонус: +${data.reward} ★ за друга</div>
                </div>
                <div style="background: rgba(0,0,0,0.3); padding: 12px; border-radius: 12px; word-break: break-all; margin: 16px 0;">
                    ${data.link}
                </div>
                <button class="btn btn-primary" onclick="copyToClipboard('${data.link}')">📋 Копировать ссылку</button>
                <button class="btn" onclick="closeModal()">Закрыть</button>
            </div>
        `);
    } catch (error) {
        console.error('Error loading referral:', error);
        showToast('Ошибка загрузки');
    }
}

async function loadLeaderboard() {
    try {
        const response = await fetch('/api/leaderboard?limit=20');
        const data = await response.json();
        
        const leadersHtml = data.leaders.map((leader, index) => `
            <div class="leaderboard-item">
                <span class="leaderboard-rank">${index + 1}</span>
                <span class="leaderboard-name">${leader.username || `User_${leader.user_id}`}</span>
                <span class="leaderboard-score">${leader.balance_stars} ★</span>
            </div>
        `).join('');
        
        showModal(`
            <div style="text-align: center; max-width: 300px;">
                <div style="font-size: 32px; margin-bottom: 16px;">🏆 ТОП ИГРОКОВ</div>
                <div style="max-height: 400px; overflow-y: auto;">
                    ${leadersHtml}
                </div>
                <button class="btn" onclick="closeModal()" style="margin-top: 16px;">Закрыть</button>
            </div>
        `);
    } catch (error) {
        console.error('Error loading leaderboard:', error);
        showToast('Ошибка загрузки');
    }
}

async function loadInventory() {
    try {
        const response = await fetch(`/api/inventory/${userId}?limit=50`);
        const data = await response.json();
        
        const itemsHtml = data.items.map(item => `
            <div class="inventory-item inventory-item-${item.rarity}">
                <span>${item.item_name}</span>
                <span style="color: #ffd700;">${item.item_value} ★</span>
            </div>
        `).join('');
        
        showModal(`
            <div style="text-align: center; max-width: 300px;">
                <div style="font-size: 32px; margin-bottom: 16px;">📦 ИНВЕНТАРЬ</div>
                <div style="margin-bottom: 12px;">Всего предметов: ${data.count}</div>
                <div style="margin-bottom: 16px;">Общая стоимость: ${data.total_value} ★</div>
                <div style="max-height: 400px; overflow-y: auto;">
                    ${itemsHtml || '<div class="text-center">Пусто</div>'}
                </div>
                <button class="btn" onclick="closeModal()" style="margin-top: 16px;">Закрыть</button>
            </div>
        `);
    } catch (error) {
        console.error('Error loading inventory:', error);
        showToast('Ошибка загрузки');
    }
}

async function dailyReward() {
    try {
        const response = await fetch(`/api/daily/${userId}`, { method: 'POST' });
        const data = await response.json();
        
        if (data.success) {
            showToast(`🎁 +${data.reward} ★! Новый баланс: ${data.new_balance} ★`);
            await updateBalance();
        } else {
            showToast(`❌ ${data.detail || 'Бонус уже получен сегодня'}`);
        }
    } catch (error) {
        console.error('Error claiming daily:', error);
        showToast('Ошибка получения бонуса');
    }
}

// ========== МАЙНИНГ ==========
async function startMining() {
    try {
        const response = await fetch('/api/mining/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: parseInt(userId) })
        });
        const result = await response.json();
        
        if (result.success) {
            showToast(result.message);
            await updateBalance();
        } else {
            showToast(`❌ ${result.detail}`);
        }
    } catch (error) {
        console.error('Error starting mining:', error);
        showToast('Ошибка запуска майнинга');
    }
}

// ========== ВСПОМОГАТЕЛЬНЫЕ ==========
function showModal(html) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `<div class="modal-content">${html}</div>`;
    document.body.appendChild(modal);
}

function closeModal() {
    const modal = document.querySelector('.modal');
    if (modal) modal.remove();
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text);
    showToast('✅ Ссылка скопирована!');
    closeModal();
}

// Запуск
init();