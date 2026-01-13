// Chave para o localStorage
const STORAGE_KEY = 'soundtrackMixerVideos';
const MIXER_STORAGE_KEY = 'soundtrackMixerActiveVideos';

// Variáveis globais do mixer
let youtubePlayers = [];
let mixerVideos = [];
const MAX_MIXER_SLOTS = 8;
let youtubeAPIReady = false;

// Callback quando a API do YouTube está pronta
function onYouTubeIframeAPIReady() {
    console.log('YouTube API pronta');
    youtubeAPIReady = true;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            initMixer();
        });
    } else {
        initMixer();
    }
}

// Aguarda o DOM estar completamente carregado
document.addEventListener('DOMContentLoaded', () => {
    init();
    // Se a API já estiver carregada
    if (window.YT && window.YT.Player) {
        console.log('YouTube API já estava pronta');
        youtubeAPIReady = true;
        initMixer();
    }
});

// Função de inicialização
function init() {
    // Verifica se está usando file:// e avisa
    if (window.location.protocol === 'file:') {
        console.warn('Aviso: A API do YouTube pode não funcionar corretamente com file://');
        console.warn('Recomendado: Use um servidor local (ex: python -m http.server)');
    }
    
    const form = document.getElementById('videoForm');
    form.addEventListener('submit', handleFormSubmit);
    loadVideos();
    loadGallery();
    loadMixerVideos();
}

// Extrai o ID do vídeo do YouTube a partir da URL
function extractYouTubeId(url) {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
        /^([a-zA-Z0-9_-]{11})$/ // ID direto
    ];

    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) {
            return match[1];
        }
    }
    return null;
}

// Valida se a URL é do YouTube
function isValidYouTubeUrl(url) {
    return extractYouTubeId(url) !== null;
}

// Obtém todos os vídeos do localStorage
function getVideos() {
    const videosJson = localStorage.getItem(STORAGE_KEY);
    return videosJson ? JSON.parse(videosJson) : [];
}

// Salva vídeos no localStorage
function saveVideos(videos) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(videos));
}

// Adiciona um novo vídeo
function addVideo(url, name, category) {
    const videoId = extractYouTubeId(url);
    if (!videoId) {
        alert('URL do YouTube inválida!');
        return false;
    }

    const videos = getVideos();
    const newVideo = {
        id: Date.now().toString(),
        url: url,
        videoId: videoId,
        name: name,
        category: category
    };

    videos.push(newVideo);
    saveVideos(videos);
    return true;
}

// Remove um vídeo
function removeVideo(videoId) {
    const videos = getVideos();
    const filtered = videos.filter(v => v.id !== videoId);
    saveVideos(filtered);
    loadVideos();
    loadGallery();
}

// Carrega e exibe os vídeos (se a seção existir)
function loadVideos() {
    const videosList = document.getElementById('videosList');
    if (!videosList) {
        // Seção foi removida, não precisa carregar
        return;
    }
    
    const videos = getVideos();
    
    if (videos.length === 0) {
        videosList.innerHTML = '<div class="empty-state"><p>Nenhum vídeo adicionado ainda.</p></div>';
        return;
    }

    videosList.innerHTML = videos.map(video => `
        <div class="video-card">
            <h3>${escapeHtml(video.name)}</h3>
            <span class="category">${escapeHtml(video.category)}</span>
            <div class="video-url">${escapeHtml(video.url)}</div>
            <button class="btn-remove" onclick="removeVideo('${video.id}')">Remover</button>
        </div>
    `).join('');
}

// Escapa HTML para prevenir XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Manipula o submit do formulário
function handleFormSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const url = formData.get('videoUrl').trim();
    const name = formData.get('videoName').trim();
    const category = formData.get('videoCategory').trim();

    if (!isValidYouTubeUrl(url)) {
        alert('Por favor, insira uma URL válida do YouTube!');
        return;
    }

    if (addVideo(url, name, category)) {
        e.target.reset();
        loadVideos();
        loadGallery();
    }
}

// Gera URL da thumbnail do YouTube
function getYouTubeThumbnail(videoId) {
    return `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
}

// Agrupa vídeos por categoria
function groupVideosByCategory(videos) {
    const grouped = {};
    videos.forEach(video => {
        if (!grouped[video.category]) {
            grouped[video.category] = [];
        }
        grouped[video.category].push(video);
    });
    return grouped;
}

// Carrega e exibe a galeria
function loadGallery() {
    const videos = getVideos();
    const galleryContainer = document.getElementById('galleryContainer');
    
    if (videos.length === 0) {
        galleryContainer.innerHTML = '<div class="empty-state"><p>Nenhum vídeo na galeria ainda.</p></div>';
        return;
    }

    const groupedVideos = groupVideosByCategory(videos);
    const categories = Object.keys(groupedVideos).sort();

    galleryContainer.innerHTML = categories.map(category => {
        const categoryVideos = groupedVideos[category];
        const videosHtml = categoryVideos.map(video => `
            <div class="gallery-item" data-video-id="${video.id}" onclick="selectVideoFromGallery('${video.id}')">
                <div class="gallery-thumbnail">
                    <img src="${getYouTubeThumbnail(video.videoId)}" alt="${escapeHtml(video.name)}" loading="lazy">
                </div>
                <div class="gallery-item-name">${escapeHtml(video.name)}</div>
            </div>
        `).join('');

        return `
            <div class="gallery-category">
                <h3 class="category-title">${escapeHtml(category)}</h3>
                <div class="gallery-grid">
                    ${videosHtml}
                </div>
            </div>
        `;
    }).join('');
}

// Inicializa o mixer com 8 slots
function initMixer() {
    if (!youtubeAPIReady || !window.YT || !window.YT.Player) {
        console.log('Aguardando YouTube API...');
        return;
    }
    
    const mixerPlayers = document.getElementById('mixerPlayers');
    
    if (!mixerPlayers) {
        console.log('Elementos do mixer não encontrados');
        return;
    }
    
    console.log('Inicializando mixer...');
    
    mixerPlayers.innerHTML = '';
    youtubePlayers = [];
    
    for (let i = 0; i < MAX_MIXER_SLOTS; i++) {
        // Container do slot com player e volume
        const playerContainer = document.createElement('div');
        playerContainer.className = 'mixer-slot';
        playerContainer.id = `mixer-slot-${i}`;
        playerContainer.innerHTML = `
            <div class="player-wrapper">
                <div class="mixer-player-placeholder" id="player-placeholder-${i}">
                    <div class="placeholder-content">
                        <span class="placeholder-text">Slot ${i + 1}</span>
                    </div>
                </div>
            </div>
            <div class="volume-control">
                <input 
                    type="range" 
                    class="volume-slider" 
                    id="volume-slider-${i}" 
                    min="0" 
                    max="100" 
                    value="100" 
                    orient="vertical"
                    disabled
                >
                <label for="volume-slider-${i}" class="volume-label">100%</label>
            </div>
        `;
        mixerPlayers.appendChild(playerContainer);
        
        // Inicializa o player vazio
        youtubePlayers.push(null);
    }
    
    // Carrega vídeos salvos no mixer
    loadMixerVideos();
}

// Obtém vídeos ativos no mixer
function getMixerVideos() {
    const mixerJson = localStorage.getItem(MIXER_STORAGE_KEY);
    return mixerJson ? JSON.parse(mixerJson) : [];
}

// Salva vídeos ativos no mixer
function saveMixerVideos(videos) {
    localStorage.setItem(MIXER_STORAGE_KEY, JSON.stringify(videos));
}

// Adiciona vídeo ao mixer
function addVideoToMixer(videoId) {
    const videos = getVideos();
    const video = videos.find(v => v.id === videoId);
    
    if (!video) {
        alert('Vídeo não encontrado!');
        return;
    }
    
    const mixerVideos = getMixerVideos();
    
    // Verifica se já está no mixer
    const existingIndex = mixerVideos.findIndex(mv => mv.videoId === video.id);
    if (existingIndex !== -1) {
        // Remove do mixer se já estiver
        removeVideoFromMixer(existingIndex);
        return;
    }
    
    // Encontra um slot vazio
    const emptySlotIndex = mixerVideos.length < MAX_MIXER_SLOTS 
        ? mixerVideos.length 
        : -1;
    
    if (emptySlotIndex === -1) {
        alert('Mixer está cheio! Remova um vídeo primeiro.');
        return;
    }
    
    // Adiciona ao mixer
    const newMixerVideo = {
        slotIndex: emptySlotIndex,
        videoId: video.id,
        youtubeId: video.videoId,
        name: video.name,
        volume: 100
    };
    
    mixerVideos.push(newMixerVideo);
    saveMixerVideos(mixerVideos);
    
    // Cria apenas o novo player sem afetar os existentes
    createPlayerInSlot(emptySlotIndex, newMixerVideo);
}

// Remove vídeo do mixer
function removeVideoFromMixer(slotIndex) {
    const mixerVideos = getMixerVideos();
    
    // Encontra o vídeo no slot
    const videoIndex = mixerVideos.findIndex(mv => mv.slotIndex === slotIndex);
    
    if (videoIndex !== -1) {
        // Para e remove o player
        if (youtubePlayers[slotIndex]) {
            try {
                youtubePlayers[slotIndex].stopVideo();
                youtubePlayers[slotIndex].destroy();
            } catch (e) {
                console.error('Erro ao remover player:', e);
            }
            youtubePlayers[slotIndex] = null;
        }
        
        // Remove do array
        mixerVideos.splice(videoIndex, 1);
        // Atualiza índices dos vídeos restantes
        mixerVideos.forEach((mv, idx) => {
            mv.slotIndex = idx;
        });
        
        saveMixerVideos(mixerVideos);
        
        // Restaura o placeholder do slot sem recarregar outros players
        const slot = document.getElementById(`mixer-slot-${slotIndex}`);
        if (slot) {
            const playerWrapper = slot.querySelector('.player-wrapper');
            if (playerWrapper) {
                playerWrapper.innerHTML = `
                    <div class="mixer-player-placeholder" id="player-placeholder-${slotIndex}">
                        <div class="placeholder-content">
                            <span class="placeholder-text">Slot ${slotIndex + 1}</span>
                        </div>
                    </div>
                `;
            }
            
            // Reseta o slider de volume
            const volumeSlider = document.getElementById(`volume-slider-${slotIndex}`);
            const volumeLabel = volumeSlider?.nextElementSibling;
            if (volumeSlider) {
                volumeSlider.disabled = true;
                volumeSlider.value = 100;
                if (volumeLabel) volumeLabel.textContent = '100%';
            }
        }
    }
}

// Carrega vídeos no mixer (apenas na inicialização)
function loadMixerVideos() {
    if (!youtubeAPIReady) return;
    
    const mixerVideos = getMixerVideos();
    
    // Verifica se é a primeira carga (nenhum player existe)
    const hasExistingPlayers = youtubePlayers.some(p => p !== null);
    
    if (!hasExistingPlayers) {
        // Primeira carga: inicializa todos os slots
        for (let i = 0; i < MAX_MIXER_SLOTS; i++) {
            const slot = document.getElementById(`mixer-slot-${i}`);
            if (slot && !slot.querySelector('.player-wrapper')) {
                slot.innerHTML = `
                    <div class="player-wrapper">
                        <div class="mixer-player-placeholder" id="player-placeholder-${i}">
                            <div class="placeholder-content">
                                <span class="placeholder-text">Slot ${i + 1}</span>
                            </div>
                        </div>
                    </div>
                    <div class="volume-control">
                        <input 
                            type="range" 
                            class="volume-slider" 
                            id="volume-slider-${i}" 
                            min="0" 
                            max="100" 
                            value="100" 
                            orient="vertical"
                            disabled
                        >
                        <label for="volume-slider-${i}" class="volume-label">100%</label>
                    </div>
                `;
            }
        }
    }
    
    // Carrega vídeos salvos apenas nos slots que não têm player
    mixerVideos.forEach((mixerVideo) => {
        if (mixerVideo.slotIndex < MAX_MIXER_SLOTS) {
            // Só cria se não houver player já rodando nesse slot
            if (!youtubePlayers[mixerVideo.slotIndex]) {
                createPlayerInSlot(mixerVideo.slotIndex, mixerVideo);
            }
        }
    });
}

// Cria um player do YouTube em um slot
function createPlayerInSlot(slotIndex, mixerVideo) {
    const slot = document.getElementById(`mixer-slot-${slotIndex}`);
    if (!slot) {
        console.error('Slot não encontrado:', slotIndex);
        return;
    }
    
    // Verifica se já existe um player nesse slot
    if (youtubePlayers[slotIndex]) {
        console.log('Player já existe no slot', slotIndex);
        return;
    }
    
    // Valida videoId
    if (!mixerVideo.youtubeId || mixerVideo.youtubeId.length !== 11) {
        console.error('VideoId inválido:', mixerVideo.youtubeId);
        alert('ID do vídeo inválido!');
        return;
    }
    
    console.log('Criando player no slot', slotIndex, 'com videoId:', mixerVideo.youtubeId);
    
    // Remove placeholder mas mantém a estrutura
    const playerWrapper = slot.querySelector('.player-wrapper');
    if (playerWrapper) {
        // Limpa apenas o placeholder, não destrói players existentes
        const placeholder = playerWrapper.querySelector('.mixer-player-placeholder');
        if (placeholder) {
            placeholder.remove();
        }
        
        // Remove qualquer player antigo que possa estar lá
        const oldPlayer = playerWrapper.querySelector('.youtube-player-container');
        if (oldPlayer) {
            oldPlayer.remove();
        }
        
        // Remove botão antigo se existir
        const oldBtn = playerWrapper.querySelector('.mixer-remove-btn');
        if (oldBtn) {
            oldBtn.remove();
        }
        
        // Cria container do player
        const playerDiv = document.createElement('div');
        playerDiv.id = `youtube-player-${slotIndex}`;
        playerDiv.className = 'youtube-player-container';
        playerWrapper.appendChild(playerDiv);
        
        // Cria botão de remover
        const removeBtn = document.createElement('button');
        removeBtn.className = 'mixer-remove-btn';
        removeBtn.innerHTML = '×';
        removeBtn.onclick = () => removeVideoFromMixer(slotIndex);
        playerWrapper.appendChild(removeBtn);
    }
    
    // Verifica se a API está pronta
    if (!window.YT || !window.YT.Player) {
        console.error('YouTube API não está pronta');
        alert('Erro: API do YouTube não está carregada. Recarregue a página.');
        return;
    }
    
    // Aguarda o elemento estar no DOM e adiciona delay para evitar conflitos
    setTimeout(() => {
        const playerElement = document.getElementById(`youtube-player-${slotIndex}`);
        if (!playerElement) {
            console.error('Elemento do player não encontrado após timeout');
            return;
        }
        
        try {
            // Cria o player do YouTube com configuração mínima
            const player = new YT.Player(`youtube-player-${slotIndex}`, {
                videoId: mixerVideo.youtubeId,
                width: '100%',
                height: '100%',
                playerVars: {
                    enablejsapi: 1,
                    autoplay: 0,
                    controls: 1,
                    modestbranding: 1,
                    rel: 0,
                    playsinline: 1,
                    fs: 0,
                    iv_load_policy: 3,
                    // Força qualidade menor para economizar internet
                    quality: 'small',
                    // Desabilita legendas automáticas para economizar dados
                    cc_load_policy: 0
                },
                events: {
                    onReady: (event) => {
                        console.log('Player pronto no slot', slotIndex);
                        try {
                            const volume = mixerVideo.volume || 100;
                            event.target.setVolume(volume);
                            
                            // Tenta forçar qualidade menor para economizar internet
                            try {
                                // Método alternativo: tenta definir qualidade via API
                                if (event.target.getAvailableQualityLevels) {
                                    const qualities = event.target.getAvailableQualityLevels();
                                    // Prefere qualidade menor se disponível
                                    if (qualities.includes('small')) {
                                        event.target.setPlaybackQuality('small');
                                    } else if (qualities.includes('medium')) {
                                        event.target.setPlaybackQuality('medium');
                                    }
                                }
                            } catch (e) {
                                console.log('Não foi possível definir qualidade:', e);
                            }
                            
                            // Configura o slider de volume agora que o player está pronto
                            const volumeSlider = document.getElementById(`volume-slider-${slotIndex}`);
                            const volumeLabel = volumeSlider?.nextElementSibling;
                            
                            if (volumeSlider) {
                                volumeSlider.disabled = false;
                                volumeSlider.value = volume;
                                if (volumeLabel) volumeLabel.textContent = `${volume}%`;
                                
                                // Remove event listeners anteriores
                                const newSlider = volumeSlider.cloneNode(true);
                                volumeSlider.parentNode.replaceChild(newSlider, volumeSlider);
                                
                                // Adiciona o event listener
                                newSlider.addEventListener('input', (e) => {
                                    const newVolume = parseInt(e.target.value);
                                    try {
                                        event.target.setVolume(newVolume);
                                        const label = newSlider.nextElementSibling;
                                        if (label) label.textContent = `${newVolume}%`;
                                        
                                        // Atualiza no storage
                                        const mixerVideos = getMixerVideos();
                                        if (mixerVideos[slotIndex]) {
                                            mixerVideos[slotIndex].volume = newVolume;
                                            saveMixerVideos(mixerVideos);
                                        }
                                    } catch (err) {
                                        console.error('Erro ao alterar volume:', err);
                                    }
                                });
                            }
                            
                            // Aguarda um pouco antes de tentar tocar
                            setTimeout(() => {
                                try {
                                    event.target.playVideo();
                                } catch (e) {
                                    console.log('Autoplay bloqueado pelo navegador ou erro:', e);
                                }
                            }, 500);
                        } catch (e) {
                            console.error('Erro ao configurar player:', e);
                        }
                    },
                    onError: (event) => {
                        console.error('Erro no player do YouTube:', event.data, 'Slot:', slotIndex);
                        let errorMsg = 'Erro ao carregar o vídeo.';
                        if (event.data === 150 || event.data === 101) {
                            errorMsg = 'Este vídeo não permite reprodução em players incorporados.';
                        } else if (event.data === 100) {
                            errorMsg = 'Vídeo não encontrado ou removido.';
                        } else if (event.data === 153) {
                            errorMsg = 'Erro de configuração. Tente usar um servidor local (não file://) ou verifique a URL do vídeo.';
                        }
                        // Não mostra alert para erro 153 se for problema de origem
                        if (event.data !== 153 || window.location.protocol !== 'file:') {
                            alert(errorMsg);
                        }
                    },
                    onStateChange: (event) => {
                        if (event.data === YT.PlayerState.ERROR) {
                            console.error('Erro no estado do player, slot:', slotIndex);
                        } else if (event.data === YT.PlayerState.PLAYING) {
                            console.log('Vídeo tocando no slot', slotIndex);
                        }
                    }
                }
            });
            
            youtubePlayers[slotIndex] = player;
            console.log('Player criado com sucesso no slot', slotIndex);
        } catch (e) {
            console.error('Erro ao criar player:', e);
            alert('Erro ao criar o player do YouTube. Tente novamente.');
        }
    }, 500 + (slotIndex * 200)); // Delay escalonado para evitar conflitos
}

// Função para selecionar vídeo da galeria
function selectVideoFromGallery(videoId) {
    addVideoToMixer(videoId);
}

// Torna funções acessíveis globalmente
window.removeVideo = removeVideo;
window.selectVideoFromGallery = selectVideoFromGallery;
window.onYouTubeIframeAPIReady = onYouTubeIframeAPIReady;

