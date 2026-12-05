// Persist preferences only. Exploration progress belongs to the current page.
// Keep the previous key to overwrite old v2 saves and discard their progress.
const SAVE_KEY = 'last-developer:public:v2';
const SAVE_VERSION = 3;
let saveAvailable = true;
let lastSnapshot = '';

function saveIndicator(text) {
    $('saveNote').textContent = text;
}

function snapshot() {
    return JSON.stringify({
        version: SAVE_VERSION,
        avatar,
        zoom: zoomLevel,
        overview,
        torch: torchEnabled,
        fx: effectsEnabled
    });
}

function saveGame() {
    try {
        const data = snapshot();
        if (data !== lastSnapshot) {
            localStorage.setItem(SAVE_KEY, data);
            lastSnapshot = data;
        }
        saveAvailable = true;
        saveIndicator('PROGRESS: SESSION ONLY');
    }
    catch (error) {
        saveAvailable = false;
        saveIndicator('SETTINGS: SESSION ONLY');
    }
}

function restoreGame() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
            const data = JSON.parse(raw);
            if (data && (data.version === 2 || data.version === SAVE_VERSION)) {
                // Migrate only allowlisted preferences. Never restore records,
                // position, route or ending state from any stored payload.
                if (data.avatar === 'human' || data.avatar === 'zombie') {
                    avatar = data.avatar;
                }
                if (Number.isFinite(data.zoom)) {
                    zoomLevel = Math.min(1.7, Math.max(0.65, data.zoom));
                }
                if (typeof data.overview === 'boolean') {
                    overview = data.overview;
                }
                if (typeof data.torch === 'boolean') {
                    torchEnabled = data.torch;
                }
                if (typeof data.fx === 'boolean') {
                    effectsEnabled = data.fx;
                }
            }
        }
    }
    catch (error) {
        // Missing, malformed or blocked storage must not prevent startup.
    }
    // Force a write on startup to replace legacy payloads, including v2.
    lastSnapshot = '';
    saveGame();
    $('zoom').textContent = overview ? 'Follow view' : 'Map view';
    $('zoom').setAttribute('aria-pressed', String(overview));
    $('torch').textContent = torchEnabled ? 'LAMP: ON' : 'LAMP: OFF';
    $('torch').setAttribute('aria-pressed', String(torchEnabled));
    updateEffects();
}

function updateZoom() {
    $('zoomIn').disabled = overview || zoomLevel >= 1.69;
    $('zoomOut').disabled = overview || zoomLevel <= 0.651;
    const value = Math.round(zoomLevel * 100) + '%';
    $('zoomIn').title = 'Zoom in · ' + value;
    $('zoomOut').title = 'Zoom out · ' + value;
}

function changeZoom(delta) {
    if (overview) {
        overview = false;
        $('zoom').textContent = 'Map view';
        $('zoom').setAttribute('aria-pressed', 'false');
    }
    zoomLevel = Math.min(1.7, Math.max(0.65, Math.round((zoomLevel + delta) * 100) / 100));
    updateZoom();
    sw.stamp = '';
    saveGame();
}
