// Класс для управления зумом и панорамированием карты
class MapZoomManager {
    constructor() {
        this.scale = 1.0;
        this.translateX = 0;
        this.translateY = 0;
        this.isDragging = false;
        this.lastMouseX = 0;
        this.lastMouseY = 0;
        
        this.mapViewport = document.getElementById('map-viewport');
        this.mapContainer = document.getElementById('map-container');
        
        this.initializeZoomControls();
        this.initializePanning();
        this.initializeWheelZoom();
        this.updateTransform();
    }

    initializeZoomControls() {
        document.getElementById('zoom-in').addEventListener('click', () => {
            this.zoomToPoint(1.2);
        });

        document.getElementById('zoom-out').addEventListener('click', () => {
            this.zoomToPoint(0.8);
        });

        document.getElementById('reset-view').addEventListener('click', () => {
            this.resetView();
        });
    }

    initializePanning() {
        this.mapViewport.addEventListener('mousedown', (e) => {
            if (e.button === 0 && !e.target.closest('.token')) {
                this.startPanning(e);
            }
        });

        document.addEventListener('mousemove', (e) => {
            if (this.isDragging) {
                this.onPan(e);
            }
        });

        document.addEventListener('mouseup', () => {
            this.stopPanning();
        });
    }

    initializeWheelZoom() {
        this.mapViewport.addEventListener('wheel', (e) => {
            e.preventDefault();
            
            const rect = this.mapViewport.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
            this.zoomToPoint(zoomFactor, mouseX, mouseY);
        });
    }

    startPanning(e) {
        this.isDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.mapViewport.classList.add('grabbing');
    }

    onPan(e) {
        if (!this.isDragging) return;

        const deltaX = e.clientX - this.lastMouseX;
        const deltaY = e.clientY - this.lastMouseY;

        this.translateX += deltaX;
        this.translateY += deltaY;

        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;

        this.updateTransform();
    }

    stopPanning() {
        this.isDragging = false;
        this.mapViewport.classList.remove('grabbing');
    }

    zoomToPoint(zoomFactor, centerX = null, centerY = null) {
        const rect = this.mapViewport.getBoundingClientRect();
        
        if (centerX === null) centerX = rect.width / 2;
        if (centerY === null) centerY = rect.height / 2;

        const oldScale = this.scale;
        this.scale *= zoomFactor;
        this.scale = Math.max(0.1, Math.min(5, this.scale));

        // Корректируем позицию для сохранения точки под курсором
        const scaleRatio = this.scale / oldScale;
        this.translateX = centerX - (centerX - this.translateX) * scaleRatio;
        this.translateY = centerY - (centerY - this.translateY) * scaleRatio;

        this.updateTransform();
    }

    updateTransform() {
        const transform = `translate(${this.translateX}px, ${this.translateY}px) scale(${this.scale})`;
        this.mapContainer.style.transform = transform;
        document.getElementById('zoom-level').textContent = `${Math.round(this.scale * 100)}%`;
    }

    resetView() {
        this.scale = 1.0;
        this.translateX = 0;
        this.translateY = 0;
        this.updateTransform();
    }

    screenToWorld(screenX, screenY) {
        return {
            x: (screenX - this.translateX) / this.scale,
            y: (screenY - this.translateY) / this.scale
        };
    }

    worldToScreen(worldX, worldY) {
        return {
            x: (worldX * this.scale) + this.translateX,
            y: (worldY * this.scale) + this.translateY
        };
    }

    // Получить границы карты в мировых координатах
    getWorldBounds() {
        const rect = this.mapViewport.getBoundingClientRect();
        return {
            width: rect.width ,
            height: rect.height 
        };
    }
}

// Класс для управления токенами
class TokenManager {
    constructor(mapZoomManager) {
        this.tokens = new Map();
        this.nextTokenId = 1;
        this.draggedToken = null;
        this.offsetX = 0;
        this.offsetY = 0;
        this.mapZoomManager = mapZoomManager;
        this.showLabels = true;

        this.modalManager = new ModalManager(this);

        this.initializeEventListeners();
        this.initializeLabelToggle();
        // Убрано автоматическое создание токенов
    }

    initializeEventListeners() {
        document.querySelectorAll('input[name="token-type"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                this.handleTokenTypeChange(e.target.value);
            });
        });

        const sizeSlider = document.getElementById('token-size');
        const sizeValue = document.getElementById('token-size-value');
        sizeSlider.addEventListener('input', (e) => {
            sizeValue.textContent = `${e.target.value}px`;
        });

        document.getElementById('token-image').addEventListener('change', (e) => {
            this.previewTokenImage(e.target.files[0]);
        });

        document.getElementById('add-token').addEventListener('click', () => {
            this.addToken();
        });

        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('delete-token')) {
                this.deleteToken(e.target.dataset.token);
            }
        });
    }

    initializeLabelToggle() {
        const toggle = document.getElementById('show-labels');
        toggle.addEventListener('change', (e) => {
            this.showLabels = e.target.checked;
            this.toggleAllLabels(this.showLabels);
        });
    }

    toggleAllLabels(show) {
        const tokens = document.querySelectorAll('.token-with-label');
        tokens.forEach(token => {
            const label = token.querySelector('.token-label');
            if (label) {
                label.style.display = show ? 'block' : 'none';
            }
        });
    }

    handleTokenTypeChange(type) {
        const colorGroup = document.querySelector('.token-color-group');
        const imageGroup = document.querySelector('.token-image-group');

        if (type === 'color') {
            colorGroup.style.display = 'block';
            imageGroup.style.display = 'none';
        } else {
            colorGroup.style.display = 'none';
            imageGroup.style.display = 'block';
        }
    }

    previewTokenImage(file) {
        const preview = document.getElementById('token-image-preview');
        preview.innerHTML = '';

        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = document.createElement('img');
                img.src = e.target.result;
                preview.appendChild(img);
            };
            reader.readAsDataURL(file);
        }
    }

    addToken() {
        const name = document.getElementById('token-name').value || `Токен ${this.nextTokenId}`;
        const size = parseInt(document.getElementById('token-size').value);
        const type = document.querySelector('input[name="token-type"]:checked').value;

        const tokenData = {
            id: `token-${this.nextTokenId++}`,
            name,
            size,
            type,
            x: 100,
            y: 100,
            hp: 50,
            maxHp: 50,
            status: 'healthy',
            effects: []
        };

        if (type === 'color') {
            tokenData.color = document.getElementById('token-color').value;
        } else {
            const imageFile = document.getElementById('token-image').files[0];
            if (imageFile) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    tokenData.image = e.target.result;
                    this.createTokenElement(tokenData);
                };
                reader.readAsDataURL(imageFile);
                return;
            } else {
                alert('Пожалуйста, выберите изображение для токена');
                return;
            }
        }

        this.createTokenElement(tokenData);
    }

    createTokenElement(tokenData) {
        // Создаем контейнер для токена с подписью
        const tokenContainer = document.createElement('div');
        tokenContainer.className = 'token-with-label';
        tokenContainer.id = tokenData.id;
        tokenContainer.style.left = `${tokenData.x}px`;
        tokenContainer.style.top = `${tokenData.y}px`;

        // Создаем сам токен
        const token = document.createElement('div');
        token.className = 'token';
        token.style.width = `${tokenData.size}px`;
        token.style.height = `${tokenData.size}px`;

        if (tokenData.type === 'color') {
            token.innerHTML = `
                <div class="token-color-core" style="background-color: ${tokenData.color};">
                    ${tokenData.name.charAt(0)}
                </div>
            `;
        } else {
            token.innerHTML = `
                <img src="${tokenData.image}" class="token-image-core" alt="${tokenData.name}">
            `;
        }

        // Создаем подпись
        const label = document.createElement('div');
        label.className = 'token-label';
        label.textContent = tokenData.name;
        label.style.display = this.showLabels ? 'block' : 'none';

        // Добавляем индикатор статуса
        const statusIndicator = document.createElement('div');
        statusIndicator.className = `status-indicator status-${tokenData.status}`;

        // Добавляем эффекты если есть
        let effectsOverlay = null;
        if (tokenData.effects && tokenData.effects.length > 0) {
            effectsOverlay = document.createElement('div');
            effectsOverlay.className = 'token-effects-overlay';
            
            tokenData.effects.forEach(effect => {
                const ring = document.createElement('div');
                ring.className = `effect-ring ${effect}`;
                effectsOverlay.appendChild(ring);
            });
        }

        // Собираем всё вместе
        tokenContainer.appendChild(token);
        if (effectsOverlay) {
            tokenContainer.appendChild(effectsOverlay);
        }
        tokenContainer.appendChild(statusIndicator);
        tokenContainer.appendChild(label);

        // Добавляем обработчик двойного клика для редактирования
        tokenContainer.addEventListener('dblclick', () => {
            this.modalManager.openEditModal(tokenData.id);
        });

        document.getElementById('map-container').appendChild(tokenContainer);
        this.initializeTokenDrag(tokenContainer);

        this.tokens.set(tokenData.id, tokenData);
        this.addTokenToList(tokenData);
        this.clearTokenForm();
    }

    addTokenToList(tokenData) {
        const tokenList = document.getElementById('token-list');
        const tokenItem = document.createElement('div');
        tokenItem.className = 'token-item';

        let previewHtml = '';
        if (tokenData.type === 'color') {
            previewHtml = `<div class="token-preview" style="background-color: ${tokenData.color};"></div>`;
        } else {
            previewHtml = `<div class="token-preview"><img src="${tokenData.image}" alt=""></div>`;
        }

        tokenItem.innerHTML = `
            <div class="token-info">
                ${previewHtml}
                <span>${tokenData.name}</span>
                <small style="color: #4cc9f0; margin-left: 10px;">${this.getStatusText(tokenData.status)}</small>
            </div>
            <div class="token-actions">
                <button class="edit-token" data-token="${tokenData.id}">✎</button>
                <button class="delete-token" data-token="${tokenData.id}">✕</button>
            </div>
        `;

        // Добавляем обработчик для кнопки редактирования
        const editButton = tokenItem.querySelector('.edit-token');
        editButton.addEventListener('click', (e) => {
            e.stopPropagation();
            this.modalManager.openEditModal(tokenData.id);
        });

        tokenList.appendChild(tokenItem);
    }

    getStatusText(status) {
        const statusMap = {
            'healthy': 'Здоров',
            'wounded': 'Ранен',
            'unconscious': 'Без сознания',
            'dead': 'Мёртв'
        };
        return statusMap[status] || status;
    }

    deleteToken(tokenId) {
        // Удаляем с карты
        const tokenElement = document.getElementById(tokenId);
        if (tokenElement) {
            tokenElement.remove();
        }

        // Удаляем из списка
        const tokenItem = document.querySelector(`[data-token="${tokenId}"]`)?.closest('.token-item');
        if (tokenItem) {
            tokenItem.remove();
        }

        // Удаляем из хранилища
        this.tokens.delete(tokenId);
    }

    clearTokenForm() {
        document.getElementById('token-name').value = '';
        document.getElementById('token-image').value = '';
        document.getElementById('token-image-preview').innerHTML = '';
    }

    initializeTokenDrag(tokenContainer) {
        // Перетаскивание за сам токен (не за подпись)
        const token = tokenContainer.querySelector('.token');
        token.addEventListener('mousedown', (e) => this.startDrag(e, tokenContainer));
    }

    startDrag(e, tokenContainer) {
        if (e.button !== 0) return;

        this.draggedToken = tokenContainer;
        
        const tokenRect = tokenContainer.getBoundingClientRect();
        const viewportRect = document.getElementById('map-viewport').getBoundingClientRect();
        
        // Вычисляем смещение в мировых координатах
        const worldPos = this.mapZoomManager.screenToWorld(
            tokenRect.left - viewportRect.left,
            tokenRect.top - viewportRect.top
        );
        
        this.offsetX = e.clientX - viewportRect.left - worldPos.x * this.mapZoomManager.scale;
        this.offsetY = e.clientY - viewportRect.top - worldPos.y * this.mapZoomManager.scale;

        tokenContainer.classList.add('dragging');

        document.addEventListener('mousemove', this.onDrag.bind(this));
        document.addEventListener('mouseup', this.stopDrag.bind(this));

        e.preventDefault();
        e.stopPropagation();
    }

    onDrag(e) {
        if (!this.draggedToken) return;

        const viewport = document.getElementById('map-viewport');
        const viewportRect = viewport.getBoundingClientRect();

        // Конвертируем экранные координаты в мировые
        const worldX = (e.clientX - viewportRect.left - this.offsetX) / this.mapZoomManager.scale;
        const worldY = (e.clientY - viewportRect.top - this.offsetY) / this.mapZoomManager.scale;

        // Получаем границы карты и размер токена
        const worldBounds = this.mapZoomManager.getWorldBounds();
        const tokenSize = this.draggedToken.querySelector('.token').offsetWidth / this.mapZoomManager.scale;

        // Ограничиваем перемещение в пределах карты (в мировых координатах)
        const maxX = worldBounds.width - tokenSize;
        const maxY = worldBounds.height - tokenSize;

        const newX = Math.max(0, Math.min(worldX, maxX));
        const newY = Math.max(0, Math.min(worldY, maxY));

        this.draggedToken.style.left = `${newX}px`;
        this.draggedToken.style.top = `${newY}px`;
    }

    stopDrag() {
        if (this.draggedToken) {
            this.draggedToken.classList.remove('dragging');
            this.draggedToken = null;
        }

        document.removeEventListener('mousemove', this.onDrag);
        document.removeEventListener('mouseup', this.stopDrag);
    }

    updateTokenOnMap(tokenId, tokenData) {
        const tokenElement = document.getElementById(tokenId);
        if (!tokenElement) return;

        // Обновляем размер
        const token = tokenElement.querySelector('.token');
        token.style.width = `${tokenData.size}px`;
        token.style.height = `${tokenData.size}px`;

        // Обновляем подпись
        const label = tokenElement.querySelector('.token-label');
        if (label) {
            label.textContent = tokenData.name;
        }

        // Обновляем содержимое токена
        if (tokenData.type === 'color') {
            token.innerHTML = `
                <div class="token-color-core" style="background-color: ${tokenData.color};">
                    ${tokenData.name.charAt(0)}
                </div>
            `;
        } else {
            token.innerHTML = `
                <img src="${tokenData.image}" class="token-image-core" alt="${tokenData.name}">
            `;
        }

        // Обновляем статус и эффекты
        this.updateTokenStatus(tokenElement, tokenData);
    }

    updateTokenStatus(tokenElement, tokenData) {
        // Удаляем старые индикаторы
        const oldIndicator = tokenElement.querySelector('.status-indicator');
        const oldEffects = tokenElement.querySelector('.token-effects-overlay');
        
        if (oldIndicator) oldIndicator.remove();
        if (oldEffects) oldEffects.remove();

        // Добавляем индикатор статуса
        const statusIndicator = document.createElement('div');
        statusIndicator.className = `status-indicator status-${tokenData.status || 'healthy'}`;
        tokenElement.appendChild(statusIndicator);

        // Добавляем эффекты
        if (tokenData.effects && tokenData.effects.length > 0) {
            const effectsOverlay = document.createElement('div');
            effectsOverlay.className = 'token-effects-overlay';
            
            tokenData.effects.forEach(effect => {
                const ring = document.createElement('div');
                ring.className = `effect-ring ${effect}`;
                effectsOverlay.appendChild(ring);
            });

            tokenElement.appendChild(effectsOverlay);
        }
    }

    updateTokenInList(tokenId, tokenData) {
        const tokenItem = document.querySelector(`[data-token="${tokenId}"]`)?.closest('.token-item');
        if (tokenItem) {
            let previewHtml = '';
            if (tokenData.type === 'color') {
                previewHtml = `<div class="token-preview" style="background-color: ${tokenData.color};"></div>`;
            } else {
                previewHtml = `<div class="token-preview"><img src="${tokenData.image}" alt=""></div>`;
            }

            tokenItem.querySelector('.token-info').innerHTML = `
                ${previewHtml}
                <span>${tokenData.name}</span>
                <small style="color: #4cc9f0; margin-left: 10px;">${this.getStatusText(tokenData.status)}</small>
            `;
        }
    }
}

// Класс для управления модальными окнами
class ModalManager {
    constructor(tokenManager) {
        this.tokenManager = tokenManager;
        this.currentEditingToken = null;
        
        this.initializeEditModal();
    }

    initializeEditModal() {
        this.modal = document.getElementById('edit-token-modal');
        this.closeButton = document.getElementById('close-edit-modal');
        this.saveButton = document.getElementById('save-token-changes');
        this.deleteButton = document.getElementById('delete-token-confirm');

        this.closeButton.addEventListener('click', () => this.closeModal());
        this.saveButton.addEventListener('click', () => this.saveTokenChanges());
        this.deleteButton.addEventListener('click', () => this.deleteToken());

        // Закрытие модального окна при клике вне его
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) {
                this.closeModal();
            }
        });

        // Инициализация быстрых действий
        this.initializeQuickActions();
        this.initializeStatusSelection();
        this.initializeEffectSelection();
        this.initializeFormListeners();
    }

    initializeQuickActions() {
        document.getElementById('take-damage').addEventListener('click', () => {
            this.takeDamage(5);
        });

        document.getElementById('heal-damage').addEventListener('click', () => {
            this.healDamage(5);
        });

        document.getElementById('clear-effects').addEventListener('click', () => {
            this.clearEffects();
        });
    }

    initializeStatusSelection() {
        document.querySelectorAll('.status-option[data-status]').forEach(option => {
            option.addEventListener('click', (e) => {
                // Снимаем выделение со всех опций статуса
                document.querySelectorAll('.status-option[data-status]').forEach(opt => {
                    opt.classList.remove('active');
                });
                
                // Выделяем выбранную опцию
                e.target.classList.add('active');
                
                this.updateTokenPreview();
            });
        });
    }

    initializeEffectSelection() {
        document.querySelectorAll('.status-option[data-effect]').forEach(option => {
            option.addEventListener('click', (e) => {
                const effect = e.target.dataset.effect;
                this.toggleEffect(effect);
            });
        });
    }

    initializeFormListeners() {
        // Обновление превью при изменении имени
        document.getElementById('edit-token-name').addEventListener('input', () => {
            this.updateTokenPreview();
        });

        // Обновление превью при изменении размера
        document.getElementById('edit-token-size').addEventListener('input', (e) => {
            document.getElementById('edit-token-size-value').textContent = `${e.target.value}px`;
            this.updateTokenPreview();
        });

        // Обновление шкалы HP
        document.getElementById('edit-token-hp').addEventListener('input', () => {
            this.updateHealthBar();
        });

        document.getElementById('edit-token-max-hp').addEventListener('input', () => {
            this.updateHealthBar();
        });
    }

    openEditModal(tokenId) {
        const tokenData = this.tokenManager.tokens.get(tokenId);
        if (!tokenData) return;

        this.currentEditingToken = tokenId;
        this.populateModal(tokenData);
        this.modal.classList.add('active');
    }

    closeModal() {
        this.modal.classList.remove('active');
        this.currentEditingToken = null;
    }

    populateModal(tokenData) {
        // Заполняем основные поля
        document.getElementById('edit-token-name').value = tokenData.name;
        document.getElementById('edit-token-size').value = tokenData.size;
        document.getElementById('edit-token-size-value').textContent = `${tokenData.size}px`;

        // Заполняем HP
        document.getElementById('edit-token-hp').value = tokenData.hp || 50;
        document.getElementById('edit-token-max-hp').value = tokenData.maxHp || 50;
        this.updateHealthBar();

        // Устанавливаем статус
        const status = tokenData.status || 'healthy';
        document.querySelectorAll('.status-option[data-status]').forEach(opt => {
            opt.classList.remove('active');
            if (opt.dataset.status === status) {
                opt.classList.add('active');
            }
        });

        // Заполняем эффекты
        this.updateActiveEffects(tokenData.effects || []);

        // Обновляем превью
        this.updateTokenPreview(tokenData);
    }

    updateHealthBar() {
        const hp = parseInt(document.getElementById('edit-token-hp').value) || 0;
        const maxHp = parseInt(document.getElementById('edit-token-max-hp').value) || 1;
        const percentage = Math.max(0, Math.min(100, (hp / maxHp) * 100));
        
        document.getElementById('health-fill').style.width = `${percentage}%`;
    }

    updateActiveEffects(effects) {
        const container = document.getElementById('active-effects');
        container.innerHTML = '';

        effects.forEach(effect => {
            const effectTag = document.createElement('div');
            effectTag.className = 'status-effect-tag';
            effectTag.innerHTML = `
                ${this.getEffectText(effect)}
                <button class="remove-effect" data-effect="${effect}">&times;</button>
            `;
            container.appendChild(effectTag);
        });

        // Добавляем обработчики для кнопок удаления
        container.querySelectorAll('.remove-effect').forEach(button => {
            button.addEventListener('click', (e) => {
                const effect = e.target.dataset.effect;
                this.removeEffect(effect);
            });
        });
    }

    getEffectText(effect) {
        const effectMap = {
            'prone': 'Ничком',
            'poisoned': 'Отравлен',
            'blessed': 'Благословение',
            'cursed': 'Проклятие'
        };
        return effectMap[effect] || effect;
    }

    toggleEffect(effect) {
        const tokenData = this.tokenManager.tokens.get(this.currentEditingToken);
        if (!tokenData) return;

        if (!tokenData.effects) tokenData.effects = [];

        const index = tokenData.effects.indexOf(effect);
        if (index > -1) {
            tokenData.effects.splice(index, 1);
        } else {
            tokenData.effects.push(effect);
        }

        this.updateActiveEffects(tokenData.effects);
        this.updateTokenPreview(tokenData);
    }

    removeEffect(effect) {
        const tokenData = this.tokenManager.tokens.get(this.currentEditingToken);
        if (!tokenData || !tokenData.effects) return;

        const index = tokenData.effects.indexOf(effect);
        if (index > -1) {
            tokenData.effects.splice(index, 1);
            this.updateActiveEffects(tokenData.effects);
            this.updateTokenPreview(tokenData);
        }
    }

    clearEffects() {
        const tokenData = this.tokenManager.tokens.get(this.currentEditingToken);
        if (tokenData) {
            tokenData.effects = [];
            this.updateActiveEffects([]);
            this.updateTokenPreview(tokenData);
        }
    }

    takeDamage(amount) {
        const hpInput = document.getElementById('edit-token-hp');
        let currentHp = parseInt(hpInput.value) || 0;
        currentHp = Math.max(0, currentHp - amount);
        hpInput.value = currentHp;
        this.updateHealthBar();
    }

    healDamage(amount) {
        const hpInput = document.getElementById('edit-token-hp');
        const maxHp = parseInt(document.getElementById('edit-token-max-hp').value) || 1;
        let currentHp = parseInt(hpInput.value) || 0;
        currentHp = Math.min(maxHp, currentHp + amount);
        hpInput.value = currentHp;
        this.updateHealthBar();
    }

    updateTokenPreview(tokenData = null) {
        if (!tokenData) {
            tokenData = this.tokenManager.tokens.get(this.currentEditingToken);
        }
        if (!tokenData) return;

        const preview = document.getElementById('token-preview-large');
        preview.innerHTML = '';

        // Получаем текущие значения из формы
        const name = document.getElementById('edit-token-name').value || tokenData.name;
        const size = parseInt(document.getElementById('edit-token-size').value) || tokenData.size;
        const status = document.querySelector('.status-option[data-status].active')?.dataset.status || 'healthy';
        const effects = tokenData.effects || [];

        // Обновляем данные токена для превью
        const previewData = {
            ...tokenData,
            name,
            size,
            status,
            effects
        };

        if (previewData.type === 'color') {
            preview.innerHTML = `
                <div class="token-color-core" style="background-color: ${previewData.color}; width: ${size}px; height: ${size}px;">
                    ${name.charAt(0)}
                </div>
            `;
        } else {
            preview.innerHTML = `
                <img src="${previewData.image}" class="token-image-core" alt="${name}" style="width: ${size}px; height: ${size}px;">
            `;
        }

        // Добавляем индикатор статуса
        const statusIndicator = document.createElement('div');
        statusIndicator.className = `status-indicator status-${status}`;
        preview.appendChild(statusIndicator);

        // Добавляем эффекты
        const effectsOverlay = document.createElement('div');
        effectsOverlay.className = 'token-effects-overlay';
        
        effects.forEach(effect => {
            const ring = document.createElement('div');
            ring.className = `effect-ring ${effect}`;
            effectsOverlay.appendChild(ring);
        });

        preview.appendChild(effectsOverlay);
    }

    saveTokenChanges() {
        if (!this.currentEditingToken) return;

        const tokenData = this.tokenManager.tokens.get(this.currentEditingToken);
        if (!tokenData) return;

        // Обновляем данные токена
        tokenData.name = document.getElementById('edit-token-name').value;
        tokenData.size = parseInt(document.getElementById('edit-token-size').value);
        tokenData.hp = parseInt(document.getElementById('edit-token-hp').value);
        tokenData.maxHp = parseInt(document.getElementById('edit-token-max-hp').value);
        tokenData.status = document.querySelector('.status-option[data-status].active')?.dataset.status || 'healthy';
        tokenData.effects = tokenData.effects || [];

        // Обновляем токен на карте
        this.tokenManager.updateTokenOnMap(this.currentEditingToken, tokenData);
        
        // Обновляем токен в списке
        this.tokenManager.updateTokenInList(this.currentEditingToken, tokenData);

        this.closeModal();
    }

    deleteToken() {
        if (!this.currentEditingToken) return;

        if (confirm('Вы уверены, что хотите удалить этот токен?')) {
            this.tokenManager.deleteToken(this.currentEditingToken);
            this.closeModal();
        }
    }
}

// Класс для управления интерфейсом
class UIManager {
    constructor() {
        this.currentImage = null;
        this.currentScalingMode = 'cover';
        this.initializeTabs();
        this.initializeDiceRoller();
        this.initializeMapManager();
        this.initializeNotesManager();
        this.initializeScalingControls();
    }

    initializeTabs() {
        document.querySelectorAll('.control-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.control-tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.control-section').forEach(s => s.classList.remove('active'));

                tab.classList.add('active');
                const tabId = tab.getAttribute('data-tab');
                document.getElementById(`${tabId}-section`).classList.add('active');
            });
        });
    }

    initializeScalingControls() {
        document.querySelectorAll('.scaling-option').forEach(option => {
            option.addEventListener('click', (e) => {
                // Убираем активный класс у всех кнопок
                document.querySelectorAll('.scaling-option').forEach(btn => {
                    btn.classList.remove('active');
                });
                
                // Добавляем активный класс текущей кнопке
                e.target.classList.add('active');
                
                this.currentScalingMode = e.target.dataset.scaling;
                this.applyScalingMode();
            });
        });
    }

    applyScalingMode() {
        if (!this.currentImage) return;

        const mapBackground = document.getElementById('map-background');
        
        // Убираем все классы scaling
        mapBackground.classList.remove('cover', 'contain', 'stretch');
        
        switch(this.currentScalingMode) {
            case 'cover':
                mapBackground.classList.add('cover');
                mapBackground.style.backgroundSize = 'cover';
                break;
            case 'contain':
                mapBackground.classList.add('contain');
                mapBackground.style.backgroundSize = 'contain';
                break;
            case 'stretch':
                mapBackground.style.backgroundSize = '100% 100%';
                break;
        }
    }

    initializeMapManager() {
        document.getElementById('map-upload').addEventListener('change', (e) => {
            this.handleMapUpload(e.target.files[0]);
        });

        document.getElementById('clear-map').addEventListener('click', () => {
            this.clearMap();
        });
    }

    handleMapUpload(file) {
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                // Создаем временное изображение для получения размеров
                const img = new Image();
                img.onload = () => {
                    this.currentImage = {
                        src: e.target.result,
                        width: img.width,
                        height: img.height,
                        aspectRatio: img.width / img.height
                    };
                    
                    this.applyImageToMap();
                    this.updateImageInfo(file);
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }
    }

    applyImageToMap() {
        if (!this.currentImage) return;

        const mapBackground = document.getElementById('map-background');
        const mapPreview = document.querySelector('.map-preview');
        
        // Применяем изображение к основной карте
        mapBackground.style.backgroundImage = `url(${this.currentImage.src})`;
        this.applyScalingMode();
        
        // Применяем изображение к превью
        mapPreview.style.backgroundImage = `url(${this.currentImage.src})`;
        mapPreview.style.backgroundSize = 'cover';
        mapPreview.style.backgroundPosition = 'center';
        mapPreview.textContent = '';
        
        // Автоматически подбираем лучший режим отображения
        this.autoSelectScalingMode();
    }

    autoSelectScalingMode() {
        if (!this.currentImage) return;

        const viewport = document.getElementById('map-viewport');
        const viewportRect = viewport.getBoundingClientRect();
        const viewportAspectRatio = viewportRect.width / viewportRect.height;
        const imageAspectRatio = this.currentImage.aspectRatio;

        let bestMode = 'cover';
        
        // Если изображение сильно отличается по пропорциям, используем contain
        if (Math.abs(viewportAspectRatio - imageAspectRatio) > 0.5) {
            bestMode = 'contain';
        }
        
        // Если изображение примерно таких же пропорций, используем cover
        this.currentScalingMode = bestMode;
        
        // Обновляем UI
        document.querySelectorAll('.scaling-option').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.scaling === bestMode) {
                btn.classList.add('active');
            }
        });
        
        this.applyScalingMode();
    }

    updateImageInfo(file) {
        if (!this.currentImage) return;

        const infoElement = document.getElementById('image-info');
        const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
        
        infoElement.innerHTML = `
            Размер: ${this.currentImage.width} × ${this.currentImage.height}<br>
            Пропорции: ${this.currentImage.aspectRatio.toFixed(2)}:1<br>
            Размер файла: ${sizeMB} МБ
        `;
    }

    clearMap() {
        this.currentImage = null;
        
        const mapBackground = document.getElementById('map-background');
        mapBackground.style.backgroundImage = '';
        mapBackground.classList.remove('cover', 'contain', 'stretch');
        
        const mapPreview = document.querySelector('.map-preview');
        mapPreview.style.backgroundImage = '';
        mapPreview.textContent = 'Загруженная карта появится здесь';
        
        const infoElement = document.getElementById('image-info');
        infoElement.textContent = 'Размер: не задан';
    }

    initializeDiceRoller() {
        document.querySelectorAll('.dice-button').forEach(button => {
            button.addEventListener('click', () => {
                const diceType = button.getAttribute('data-dice');
                this.rollDice(diceType);
            });
        });

        document.getElementById('roll-custom').addEventListener('click', () => {
            this.rollDice('custom');
        });
    }

    rollDice(diceType) {
        let result = '';

        if (diceType === 'custom') {
            const customDice = document.getElementById('custom-dice').value;
            if (customDice) {
                result = `Бросок ${customDice}: ${this.rollCustomDice(customDice)}`;
            } else {
                result = 'Введите формулу броска';
            }
        } else {
            const diceValue = parseInt(diceType.substring(1));
            result = `Бросок ${diceType}: ${Math.floor(Math.random() * diceValue) + 1}`;
        }

        document.getElementById('dice-result').textContent = result;
    }

    rollCustomDice(formula) {
        try {
            const match = formula.match(/(\d*)d(\d+)([+-]\d+)?/);
            if (!match) return 'Неверный формат';

            const count = match[1] ? parseInt(match[1]) : 1;
            const sides = parseInt(match[2]);
            const modifier = match[3] ? parseInt(match[3]) : 0;

            let total = 0;
            for (let i = 0; i < count; i++) {
                total += Math.floor(Math.random() * sides) + 1;
            }

            return total + modifier;
        } catch (e) {
            return 'Ошибка в формуле';
        }
    }

    initializeNotesManager() {
        document.getElementById('save-note').addEventListener('click', () => {
            this.saveNote();
        });

        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('delete-note')) {
                e.target.closest('.token-item').remove();
            }
        });
    }

    saveNote() {
        const title = document.getElementById('note-title').value;
        const content = document.getElementById('note-content').value;

        if (title && content) {
            const notesList = document.getElementById('notes-list');
            const noteItem = document.createElement('div');
            noteItem.className = 'token-item';
            noteItem.innerHTML = `
                <div>
                    <strong>${title}</strong>
                    <p style="font-size: 0.8rem; margin-top: 5px;">${content}</p>
                </div>
                <div class="token-actions">
                    <button class="delete-note">✕</button>
                </div>
            `;

            notesList.appendChild(noteItem);

            document.getElementById('note-title').value = '';
            document.getElementById('note-content').value = '';
        }
    }
}

// Инициализация приложения
document.addEventListener('DOMContentLoaded', () => {
    const mapZoomManager = new MapZoomManager();
    const tokenManager = new TokenManager(mapZoomManager);
    const uiManager = new UIManager();

    console.log('НРИ приложение запущено!');
});