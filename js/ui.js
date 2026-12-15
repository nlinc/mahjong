import { SUITS, HANDS_CARD, CARD_CATEGORIES, analyzeHandStrengths, selectCoPilotRecommendations, getHandDifficulty, saveCustomHand, deleteCustomHand } from './engine.js?v=14';

// DOM selectors
export const elements = {
    lobbyScreen: document.getElementById('lobby-screen'),
    roomLobbyScreen: document.getElementById('room-lobby-screen'),
    gameScreen: document.getElementById('game-screen'),
    updateBanner: document.getElementById('update-banner'),
    btnRefreshApp: document.getElementById('btn-refresh-app'),
    btnDismissUpdate: document.getElementById('btn-dismiss-update'),
    
    // Buttons
    btnSinglePlayer: document.getElementById('btn-single-player'),
    btnMultiplayerLobby: document.getElementById('btn-multiplayer-lobby'),
    btnBackToSolo: document.getElementById('btn-back-to-solo'),
    resumePanel: document.getElementById('resume-panel'),
    btnResumeRoom: document.getElementById('btn-resume-room'),
    btnLeaveSavedRoom: document.getElementById('btn-leave-saved-room'),
    roomOptions: document.getElementById('room-options'),
    btnCreateRoom: document.getElementById('btn-create-room'),
    btnJoinRoom: document.getElementById('btn-join-room'),
    btnLeaveLobby: document.getElementById('btn-leave-lobby'),
    btnStartGame: document.getElementById('btn-start-game'),
    btnCopyCode: document.getElementById('btn-copy-code'),
    btnViewCard: document.getElementById('btn-view-card'),
    btnViewGuideGame: document.getElementById('btn-view-guide-game'),
    btnOpenGuideLobby: document.getElementById('btn-open-guide-lobby'),
    btnMenu: document.getElementById('btn-menu'),
    btnSortSuit: document.getElementById('btn-sort-suit'),
    btnSortValue: document.getElementById('btn-sort-value'),
    btnRackDiscard: document.getElementById('btn-rack-discard'),
    btnUndoClaim: document.getElementById('btn-undo-claim'),
    btnDeclareMahjong: document.getElementById('btn-declare-mahjong'),
    btnRestartGame: document.getElementById('btn-restart-game'),
    btnLeaveGame: document.getElementById('btn-leave-game'),
    btnCloseMenu: document.getElementById('btn-close-menu'),
    joinRoomForm: document.getElementById('join-room-form'),
    
    // Game Inputs
    inputRoomId: document.getElementById('input-room-id'),
    inputPlayerName: document.getElementById('input-player-name'),
    chkFillBots: document.getElementById('chk-fill-bots'),
    multiplayerPanels: document.getElementById('multiplayer-panels'),
    
    // Labels & Lists
    lobbyRoomCode: document.getElementById('lobby-room-code'),
    roomShareMessage: document.getElementById('room-share-message'),
    lobbyPlayerCount: document.getElementById('lobby-player-count'),
    lobbyPlayersList: document.getElementById('lobby-players-list'),
    lobbyMessage: document.getElementById('lobby-message'),
    lblGamePhase: document.getElementById('lbl-game-phase'),
    lblWallCount: document.getElementById('lbl-wall-count'),
    lblRoomIdDisplay: document.getElementById('lbl-room-id-display'),
    turnInstruction: document.getElementById('turn-instruction'),
    
    // Overlays
    charlestonOverlay: document.getElementById('charleston-overlay'),
    cardOverlay: document.getElementById('card-overlay'),
    guideOverlay: document.getElementById('guide-overlay'),
    menuOverlay: document.getElementById('menu-overlay'),
    roundResultOverlay: document.getElementById('round-result-overlay'),
    claimConsole: document.getElementById('claim-console'),
    gameToast: document.getElementById('game-toast'),
    
    // Board Containers
    discardRiver: document.getElementById('discard-river'),
    playerTileRack: document.getElementById('player-tile-rack'),
    myExposuresRow: document.getElementById('my-exposures-row'),
    
    // Claim console specifics
    claimTileDisplay: document.getElementById('claim-tile-display'),
    btnClaimPung: document.getElementById('btn-claim-pung'),
    btnClaimKong: document.getElementById('btn-claim-kong'),
    btnClaimQuint: document.getElementById('btn-claim-quint'),
    btnClaimMahjong: document.getElementById('btn-claim-mahjong'),
    btnClaimPass: document.getElementById('btn-claim-pass'),
    
    // Charleston specifics
    charStepTitle: document.getElementById('char-step-title'),
    charInstructions: document.getElementById('char-instructions'),
    charSelectCount: document.getElementById('char-select-count'),
    charSelectedTilesContainer: document.getElementById('char-selected-tiles-container'),
    btnCharlestonConfirm: document.getElementById('btn-charleston-confirm'),
    btnCharlestonStop: document.getElementById('btn-charleston-stop'),
    
    // Card specifics
    cardScrollView: document.getElementById('card-scroll-view'),
    roundResultIcon: document.getElementById('round-result-icon'),
    roundResultTitle: document.getElementById('round-result-title'),
    roundResultSummary: document.getElementById('round-result-summary'),
    roundResultPattern: document.getElementById('round-result-pattern'),
    roundResultHandSection: document.getElementById('round-result-hand-section'),
    roundResultTiles: document.getElementById('round-result-tiles'),
    roundResultExposures: document.getElementById('round-result-exposures'),
    btnResultNewRound: document.getElementById('btn-result-new-round'),
    btnResultViewCard: document.getElementById('btn-result-view-card'),
    btnResultLobby: document.getElementById('btn-result-lobby'),

    // Co-pilot
    btnToggleCopilot: document.getElementById('btn-toggle-copilot'),
    coPilotPanel: document.getElementById('co-pilot-panel'),
    coPilotSuggestions: document.getElementById('co-pilot-suggestions')
};

// Map of Unicode tile representations for display
export const TILE_UNICODE = {
    [SUITS.FLOWERS]: '🌸',
    [SUITS.JOKERS]: '🃏',
    [SUITS.DOTS]: { 1: '🀙', 2: '🀚', 3: '🀛', 4: '🀜', 5: '🀝', 6: '🀞', 7: '🀟', 8: '🀠', 9: '🀡' },
    [SUITS.BAMS]: { 1: '🀐', 2: '🀑', 3: '🀒', 4: '🀓', 5: '🀔', 6: '🀕', 7: '🀖', 8: '🀗', 9: '🀘' },
    [SUITS.CRAKES]: { 1: '🀇', 2: '🀈', 3: '🀉', 4: '🀊', 5: '🀋', 6: '🀌', 7: '🀍', 8: '🀎', 9: '🀏' },
    [SUITS.WINDS]: { 'E': '🀀', 'S': '🀁', 'W': '🀂', 'N': '🀃' },
    [SUITS.DRAGONS]: { 'G': '🀅', 'R': '🀄', 'W': '🀆' }
};

export function getTileChar(suit, val) {
    return getTileLabel(suit, val);
}

function getTileLabel(suit, val) {
    const suitNames = { dots: 'Dot', bams: 'Bam', crakes: 'Crak', winds: 'Wind', dragons: 'Dragon' };
    if (suit === SUITS.FLOWERS) return 'Flower';
    if (suit === SUITS.JOKERS) return 'Joker';
    if (suit === SUITS.DRAGONS) return ({
        G: 'Green Dragon', R: 'Red Dragon', W: 'White Dragon (Soap)'
    })[val] || `${val} Dragon`;
    if (suit === SUITS.WINDS) return ({ E: 'East Wind', S: 'South Wind', W: 'West Wind', N: 'North Wind' })[val];
    return `${val} ${suitNames[suit] || suit}`;
}

function getTileFaceMarkup(suit, val) {
    const safeVal = String(val);
    if (suit === SUITS.DOTS) {
        const pips = Array.from({ length: Number(val) }, (_, index) => `<i class="pip pip-${index % 3}"></i>`).join('');
        return `<span class="tile-corner">${safeVal}</span><span class="tile-pips count-${safeVal}">${pips}</span><span class="tile-caption">DOT</span>`;
    }
    if (suit === SUITS.BAMS) {
        const sticks = Array.from({ length: Number(val) }, (_, index) => `<i class="bam bam-${index % 2}"></i>`).join('');
        return `<span class="tile-corner">${safeVal}</span><span class="tile-bams count-${safeVal}">${sticks}</span><span class="tile-caption">BAM</span>`;
    }
    if (suit === SUITS.CRAKES) {
        return `<span class="tile-corner">${safeVal}</span><span class="tile-glyph crak-glyph">萬</span><span class="tile-caption">CRAK</span>`;
    }
    if (suit === SUITS.WINDS) {
        return `<span class="tile-glyph wind-glyph">${safeVal}</span><span class="tile-caption">WIND</span>`;
    }
    if (suit === SUITS.DRAGONS) {
        if (val === 'W') {
            return '<span class="soap-frame" aria-hidden="true"><span class="soap-zero">0</span></span><span class="tile-caption">SOAP</span>';
        }
        const glyph = { G: '發', R: '中' }[val] || safeVal;
        const caption = val === 'G' ? 'GREEN' : val === 'R' ? 'RED' : 'DRAGON';
        return `<span class="tile-glyph dragon-glyph">${glyph}</span><span class="tile-caption">${caption}</span>`;
    }
    if (suit === SUITS.FLOWERS) {
        return '<span class="tile-glyph flower-glyph">✿</span><span class="tile-caption">FLOWER</span>';
    }
    return '<span class="tile-glyph joker-glyph">★</span><span class="tile-caption">JOKER</span>';
}

function setTileFace(element, tile) {
    element.setAttribute('data-suit', tile.suit);
    element.setAttribute('data-val', tile.val);
    element.innerHTML = getTileFaceMarkup(tile.suit, tile.val);
}

// Show active screen
export function switchScreen(targetScreen) {
    document.querySelectorAll('.screen').forEach(s => {
        s.classList.remove('active');
    });
    targetScreen.classList.add('active');
}

// Show/Hide Overlays
export function toggleOverlay(overlay, forceShow = null) {
    if (forceShow === true) {
        overlay.classList.remove('hidden');
    } else if (forceShow === false) {
        overlay.classList.add('hidden');
    } else {
        overlay.classList.toggle('hidden');
    }
}

// Toast message
let toastTimeout;
export function showToast(message) {
    elements.gameToast.textContent = message;
    elements.gameToast.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        elements.gameToast.classList.add('hidden');
    }, 2500);
}

// Render Player Rack
export function renderPlayerRack(hand, selectedIds, onTileSelect, onTileDblClick) {
    const rack = elements.playerTileRack;
    const focusedTile = document.activeElement;
    const focusedId = rack.contains(focusedTile) ? focusedTile.dataset.id : undefined;
    let focusTarget;
    rack.innerHTML = '';
    
    hand.forEach(tile => {
        const tileEl = document.createElement('button');
        tileEl.type = 'button';
        tileEl.className = 'tile';
        const selected = selectedIds.has(tile.id);
        if (selected) {
            tileEl.classList.add('selected');
        }
        tileEl.setAttribute('data-id', tile.id);
        setTileFace(tileEl, tile);
        tileEl.setAttribute('aria-label', getTileLabel(tile.suit, tile.val));
        tileEl.setAttribute('aria-pressed', String(selected));
        
        tileEl.addEventListener('click', () => {
            onTileSelect(tile.id);
        });
        
        tileEl.addEventListener('dblclick', () => {
            onTileDblClick(tile.id);
        });
        
        rack.appendChild(tileEl);
        if (tileEl.dataset.id === focusedId) focusTarget = tileEl;
    });
    focusTarget?.focus({ preventScroll: true });
}

// Render Discard River
export function renderDiscardRiver(discards) {
    elements.discardRiver.innerHTML = '';
    
    if (discards.length === 0) {
        const placeholder = document.createElement('div');
        placeholder.className = 'river-placeholder';
        placeholder.textContent = 'Discarded tiles will appear here';
        elements.discardRiver.appendChild(placeholder);
        return;
    }
    
    discards.forEach((tile, index) => {
        const tileEl = document.createElement('div');
        tileEl.className = 'tile tile-discarded';
        setTileFace(tileEl, tile);
        tileEl.setAttribute('title', getTileLabel(tile.suit, tile.val));
        tileEl.setAttribute('aria-label', getTileLabel(tile.suit, tile.val));
        
        // Highlight last discard
        if (index === discards.length - 1) {
            tileEl.classList.add('new-drawn');
            tileEl.style.boxShadow = '0 0 12px var(--accent)';
        }
        
        elements.discardRiver.appendChild(tileEl);
    });
    
    // Auto scroll bottom
    elements.discardRiver.scrollTop = elements.discardRiver.scrollHeight;
}

function renderExposureMeld(container, meld, meldIndex, exchangeOptions, gap, marginRight) {
    const groupEl = document.createElement('div');
    groupEl.className = 'exposed-meld-group';
    groupEl.style.gap = gap;
    groupEl.style.marginRight = marginRight;
    const required = meld.find(tile => tile.suit !== SUITS.JOKERS);
    const matchingNatural = required && exchangeOptions?.playerHand?.find(tile =>
        tile.suit === required.suit && tile.val === required.val
    );

    meld.forEach(tile => {
        const canExchange = tile.suit === SUITS.JOKERS && matchingNatural && exchangeOptions?.onExchange;
        const tileEl = document.createElement(canExchange ? 'button' : 'div');
        if (canExchange) tileEl.type = 'button';
        tileEl.className = `tile tile-exposed${canExchange ? ' joker-exchange' : ''}`;
        setTileFace(tileEl, tile);
        const label = getTileLabel(tile.suit, tile.val);
        const title = canExchange
            ? `Exchange ${getTileLabel(matchingNatural.suit, matchingNatural.val)} for this Joker`
            : label;
        tileEl.setAttribute('title', title);
        tileEl.setAttribute('aria-label', title);
        if (canExchange) {
            tileEl.addEventListener('click', () => exchangeOptions.onExchange(
                exchangeOptions.targetSeat,
                meldIndex,
                tile.id
            ));
        }
        groupEl.appendChild(tileEl);
    });
    container.appendChild(groupEl);
}

// Render Opponent Seat
export function renderOpponentSeat(seatIndex, seatDivId, playerState, isActiveTurn, exchangeOptions = null) {
    const seatEl = document.getElementById(seatDivId);
    if (!seatEl) return;
    
    const profileName = seatEl.querySelector('.name');
    const profileStatus = seatEl.querySelector('.status-indicator');
    const tileCountBar = seatEl.querySelector('.tile-count-bar');
    const exposuresRow = seatEl.querySelector('.exposed-melds-row');
    
    if (playerState) {
        profileName.textContent = playerState.name;
        profileStatus.textContent = isActiveTurn ? '⭐ Active Turn' : (playerState.active ? 'Ready' : 'Offline');
        
        const count = playerState.handCount || 13;
        tileCountBar.textContent = `${count} Tiles`;
        
        // Render exposures
        exposuresRow.innerHTML = '';
        if (playerState.exposures && playerState.exposures.length > 0) {
            playerState.exposures.forEach((meld, meldIndex) =>
                renderExposureMeld(exposuresRow, meld, meldIndex, exchangeOptions, '2px', '8px')
            );
        }
    } else {
        profileName.textContent = 'Empty Slot';
        profileStatus.textContent = 'Waiting...';
        tileCountBar.textContent = '0 Tiles';
        exposuresRow.innerHTML = '';
    }
}

// Render Player Exposures
export function renderMyExposures(exposures, exchangeOptions = null) {
    elements.myExposuresRow.innerHTML = '';
    if (!exposures || exposures.length === 0) return;
    
    exposures.forEach((meld, meldIndex) =>
        renderExposureMeld(elements.myExposuresRow, meld, meldIndex, exchangeOptions, '3px', '12px')
    );
}

function appendResultTiles(container, tiles) {
    for (const tile of tiles || []) {
        const tileEl = document.createElement('div');
        tileEl.className = 'tile result-tile';
        setTileFace(tileEl, tile);
        container.appendChild(tileEl);
    }
}

export function renderRoundResult(result, winnerHand, winnerExposures, canStartRound, actions) {
    if (!result) {
        elements.roundResultOverlay.classList.add('hidden');
        return;
    }
    const isDraw = result.type === 'draw';
    elements.roundResultIcon.textContent = isDraw ? '🤝' : '🏆';
    const winnerName = result.winnerName || 'Player';
    elements.roundResultTitle.textContent = isDraw ? 'Round Drawn' : winnerName === 'You' ? 'You Win!' : `${winnerName} Wins!`;
    elements.roundResultSummary.textContent = result.message || (isDraw ? 'The wall is empty.' : 'Mahjong!');

    const hasPattern = Boolean(result.patternDisplay);
    elements.roundResultPattern.classList.toggle('hidden', !hasPattern);
    elements.roundResultPattern.textContent = hasPattern ? `Matched pattern: ${result.patternDisplay} · ${result.patternDescription || ''}` : '';
    elements.btnResultViewCard.classList.toggle('hidden', !hasPattern);

    elements.roundResultHandSection.classList.toggle('hidden', isDraw || !winnerHand);
    elements.roundResultTiles.innerHTML = '';
    elements.roundResultExposures.innerHTML = '';
    if (!isDraw && winnerHand) {
        appendResultTiles(elements.roundResultTiles, winnerHand);
        for (const meld of winnerExposures || []) {
            const group = document.createElement('div');
            group.className = 'result-meld';
            appendResultTiles(group, meld);
            elements.roundResultExposures.appendChild(group);
        }
    }

    elements.btnResultNewRound.disabled = !canStartRound;
    elements.btnResultNewRound.textContent = canStartRound ? 'New Round' : 'Waiting for Host';
    elements.btnResultNewRound.onclick = actions.onNewRound;
    elements.btnResultViewCard.onclick = actions.onViewCard;
    elements.btnResultLobby.onclick = actions.onLobby;
    elements.roundResultOverlay.classList.remove('hidden');
}

// Render Claim Prompt
export function renderClaimPrompt(discardTile, discardPlayerName, claims, onClaimSelected) {
    if (claims.length === 0) {
        elements.claimConsole.classList.add('hidden');
        return;
    }
    
    const announcement = elements.claimConsole.querySelector('.claim-tile-announcement');
    announcement.textContent = `${discardPlayerName} discarded:`;
    const tileDisplay = document.createElement('span');
    tileDisplay.id = 'claim-tile-display';
    tileDisplay.className = 'tile claim-tile-face';
    setTileFace(tileDisplay, discardTile);
    announcement.appendChild(tileDisplay);
    
    // Toggle action buttons
    elements.btnClaimPung.classList.toggle('hidden', !claims.includes('pung'));
    elements.btnClaimKong.classList.toggle('hidden', !claims.includes('kong'));
    elements.btnClaimQuint.classList.toggle('hidden', !claims.includes('quint'));
    elements.btnClaimMahjong.classList.toggle('hidden', !claims.includes('mahjong'));
    
    // Setup listeners
    const triggerClaim = (type) => {
        elements.claimConsole.classList.add('hidden');
        onClaimSelected(type);
    };
    
    elements.btnClaimPung.onclick = () => triggerClaim('pung');
    elements.btnClaimKong.onclick = () => triggerClaim('kong');
    elements.btnClaimQuint.onclick = () => triggerClaim('quint');
    elements.btnClaimMahjong.onclick = () => triggerClaim('mahjong');
    elements.btnClaimPass.onclick = () => triggerClaim('pass');
    
    elements.claimConsole.classList.remove('hidden');
}

// Render Charleston overlay
export function renderCharlestonStep(step, selectedTiles, onTileRemove, onConfirm) {
    const stepNames = [
        "First Pass: Right ➡️",
        "First Pass: Across ⬆️",
        "First Pass: Left ⬅️",
        "Second Pass: Left ⬅️",
        "Second Pass: Across ⬆️",
        "Second Pass: Right ➡️",
        "Courtesy Pass 🤝"
    ];
    
    const directionNames = ['right', 'across', 'left', 'left', 'across', 'right'];
    elements.charStepTitle.textContent = stepNames[step] || "Charleston Passing";
    elements.charInstructions.textContent = `Select 3 tiles from your rack to pass ${directionNames[step] || 'across'}.`;
    elements.charSelectCount.textContent = selectedTiles.length;
    
    elements.charSelectedTilesContainer.innerHTML = '';
    
    for (let i = 0; i < 3; i++) {
        let slotEl;
        if (selectedTiles[i]) {
            slotEl = document.createElement('button');
            slotEl.type = 'button';
            slotEl.className = 'tile';
            setTileFace(slotEl, selectedTiles[i]);
            slotEl.setAttribute('aria-label', `Remove ${getTileLabel(selectedTiles[i].suit, selectedTiles[i].val)} from pass`);
            slotEl.addEventListener('click', () => {
                onTileRemove(selectedTiles[i].id);
            });
        } else {
            slotEl = document.createElement('div');
            slotEl.className = 'tile-placeholder';
            slotEl.textContent = 'Select';
        }
        elements.charSelectedTilesContainer.appendChild(slotEl);
    }
    
    elements.btnCharlestonConfirm.disabled = selectedTiles.length < 3;
    elements.btnCharlestonConfirm.onclick = onConfirm;
    
    // Show stop button after the first round (after step 3, before step 4)
    // In our index, step 3 is left. Before starting step 4, we could stop.
    // We will handle option to stop in app logic
}

let latestHandStrengths = []; // Cache of the latest analysis
let pinnedCoPilotId = null;
let openCardCategory = null;

function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    })[char]);
}

function renderPatternMarkup(hand) {
    if (!hand?.groups?.length) return escapeHtml(hand?.display || '');
    const compact = String(hand.display || '').replace(/\s+/g, '');
    const expectedLength = hand.groups.reduce((sum, group) => sum + group.size, 0);
    if (compact.length !== expectedLength) return escapeHtml(hand.display);
    let offset = 0;
    return hand.groups.map(group => {
        const label = compact.slice(offset, offset + group.size);
        offset += group.size;
        const suitKey = ['A', 'B', 'C'].includes(group.suit) ? group.suit.toLowerCase() : 'honor';
        const meaning = suitKey === 'honor' ? 'Suitless or named tile' : `Suit ${group.suit}`;
        return `<span class="pattern-group pattern-suit-${suitKey}" title="${meaning}">${escapeHtml(label)}</span>`;
    }).join('<span class="pattern-gap" aria-hidden="true"> </span>');
}

// Setup Card Catalog viewer
export function initCardReference() {
    const tabs = document.querySelectorAll('.card-viewer-modal .tab-btn');

    const updateHandCount = () => {
        const count = Object.entries(HANDS_CARD)
            .filter(([category]) => category !== CARD_CATEGORIES.CUSTOM)
            .reduce((sum, [, hands]) => sum + hands.length, 0);
        const countEl = document.getElementById('practice-hand-count');
        if (countEl) countEl.textContent = String(count);
    };

    const renderCustomEditor = () => {
        const editor = document.createElement('section');
        editor.className = 'custom-card-editor';
        editor.innerHTML = `
            <div class="custom-editor-heading">
                <div><h3>Add a hand from your card</h3><p>Saved privately on this device and used by the co-pilot and Mahjong checker.</p></div>
                <span class="custom-count">${HANDS_CARD[CARD_CATEGORIES.CUSTOM].length} saved</span>
            </div>
            <form id="custom-hand-form">
                <label for="custom-hand-name">Hand name or card section</label>
                <input id="custom-hand-name" maxlength="60" placeholder="Example: Consecutive run #1">
                <label for="custom-hand-pattern">14-tile pattern</label>
                <input id="custom-hand-pattern" autocapitalize="characters" autocomplete="off" placeholder="FF 1111A 2222B 3333C" required>
                <div class="notation-help"><strong>How:</strong> Repeat each tile, then add A/B/C for numbered suits. Use F for Flowers; E/S/W/N for winds; R/G/0 for Red/Green/White Dragons.</div>
                <label class="custom-concealed"><input id="custom-hand-concealed" type="checkbox"> Concealed hand</label>
                <p id="custom-hand-error" class="custom-hand-error" role="alert"></p>
                <button class="btn btn-primary btn-sm" type="submit">Save Hand</button>
            </form>`;
        elements.cardScrollView.appendChild(editor);

        editor.querySelector('#custom-hand-form').addEventListener('submit', event => {
            event.preventDefault();
            const error = editor.querySelector('#custom-hand-error');
            try {
                saveCustomHand({
                    name: editor.querySelector('#custom-hand-name').value,
                    pattern: editor.querySelector('#custom-hand-pattern').value,
                    isConcealed: editor.querySelector('#custom-hand-concealed').checked
                });
                loadCategory(CARD_CATEGORIES.CUSTOM);
            } catch (err) {
                error.textContent = err.message;
            }
        });
    };
    
    const loadCategory = (cat) => {
        tabs.forEach(t => t.classList.toggle('active', t.getAttribute('data-category') === cat));
        elements.cardScrollView.innerHTML = '';
        elements.cardScrollView.scrollTop = 0;

        if (cat === CARD_CATEGORIES.CUSTOM) renderCustomEditor();
        
        const hands = HANDS_CARD[cat] || [];
        if (hands.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'small-text custom-empty';
            empty.textContent = cat === CARD_CATEGORIES.CUSTOM ? 'No custom hands yet. Add the first one above.' : 'No hands defined for this category.';
            elements.cardScrollView.appendChild(empty);
            return;
        }
        
        hands.forEach(h => {
            const row = document.createElement('div');
            row.className = 'hand-card-row';
            row.dataset.handId = h.id;
            
            // Find current match percentage if available
            const strength = latestHandStrengths.find(s => s.id === h.id);
            const pctText = strength ? `<div class="card-match-pct${strength.percentage >= 50 ? ' high' : ''}" title="${strength.matchCount} of 14 tiles collected" aria-label="${strength.matchCount} of 14 tiles collected, ${strength.percentage} percent">${strength.matchCount}/14 · ${strength.percentage}%</div>` : '';
            const difficulty = strength?.difficulty || getHandDifficulty(h.groups, h.isConcealed);
            const difficultyClass = difficulty.level.toLowerCase();
            const difficultyText = `${difficulty.level}: ${difficulty.reason}`;

            row.innerHTML = `
                <div class="hand-pattern" aria-label="${escapeHtml(h.display)}">${renderPatternMarkup(h)}</div>
                <div class="hand-details">
                    <span>${escapeHtml(h.desc)}</span>
                    <span class="hand-badges">
                        <span class="difficulty-badge difficulty-${difficultyClass}" title="${escapeHtml(difficultyText)}" aria-label="Difficulty ${escapeHtml(difficultyText)}">${escapeHtml(difficulty.level)}</span>
                        <span class="expose-badge">${h.isConcealed ? 'C' : 'X'}</span>
                    </span>
                </div>
                ${pctText}
            `;
            if (h.isCustom) {
                const remove = document.createElement('button');
                remove.className = 'btn-delete-hand';
                remove.type = 'button';
                remove.textContent = 'Delete';
                remove.setAttribute('aria-label', `Delete ${h.desc}`);
                remove.addEventListener('click', () => {
                    deleteCustomHand(h.id);
                    loadCategory(CARD_CATEGORIES.CUSTOM);
                });
                row.appendChild(remove);
            }
            elements.cardScrollView.appendChild(row);
        });
    };
    
    tabs.forEach(btn => {
        btn.addEventListener('click', () => {
            loadCategory(btn.getAttribute('data-category'));
        });
    });
    
    // Default load first
    updateHandCount();
    loadCategory('consec');
    openCardCategory = loadCategory;
}

export function showCardPattern(category, handId) {
    toggleOverlay(elements.cardOverlay, true);
    if (category && openCardCategory) openCardCategory(category);
    const row = handId ? elements.cardScrollView.querySelector(`[data-hand-id="${CSS.escape(handId)}"]`) : null;
    if (row) {
        row.classList.add('result-pattern-highlight');
        row.scrollIntoView({ block: 'center' });
    }
}

export function clearCoPilotGuidance() {
    elements.playerTileRack.querySelectorAll('.tile').forEach(tile => {
        tile.classList.remove('copilot-keep', 'copilot-discard');
        tile.removeAttribute('data-copilot-guidance');
    });
}

export function resetCoPilotTarget() {
    pinnedCoPilotId = null;
    elements.btnToggleCopilot.classList.remove('has-pinned-target');
    clearCoPilotGuidance();
}

export function hasPinnedCoPilotTarget() {
    return Boolean(pinnedCoPilotId);
}

function applyCoPilotGuidance(target, hand) {
    clearCoPilotGuidance();
    if (!target?.fit) return;
    const keepIds = new Set(target.fit.keepTileIds);
    const handById = new Map(hand.map(tile => [String(tile.id), tile]));
    elements.playerTileRack.querySelectorAll('.tile').forEach(tileElement => {
        const tile = handById.get(tileElement.getAttribute('data-id'));
        if (!tile) return;
        if (keepIds.has(tile.id)) {
            tileElement.classList.add('copilot-keep');
            tileElement.setAttribute('data-copilot-guidance', 'Helps target');
        } else if (tile.suit !== SUITS.JOKERS) {
            tileElement.classList.add('copilot-discard');
            tileElement.setAttribute('data-copilot-guidance', 'Consider passing or discarding');
        }
    });
}

function openCoPilotPattern(item) {
    showCardPattern(item.category, item.id);
}

export function renderCoPilotSuggestions(hand, exposures = [], visibleDeadTiles = []) {
    if (!hand || hand.length === 0) return;
    if (!elements.coPilotSuggestions) {
        console.warn("Co-pilot suggestions container not found in DOM.");
        return;
    }
    
    // Analyze hand strengths
    latestHandStrengths = analyzeHandStrengths(hand, exposures, visibleDeadTiles);
    
    // Render top 3 suggestions in the Co-pilot panel
    elements.coPilotSuggestions.innerHTML = '';
    const header = elements.coPilotPanel.querySelector('.co-pilot-header');
    const exposedCount = exposures.flat().length;
    if (header) header.textContent = exposedCount
        ? `🔒 Committed: only patterns compatible with ${exposures.length} exposed meld${exposures.length === 1 ? '' : 's'}`
        : '💡 Mahjong Co-pilot Suggestions';
    
    let recommendations = selectCoPilotRecommendations(latestHandStrengths, 3);
    const pinnedTarget = latestHandStrengths.find(item => item.id === pinnedCoPilotId);
    if (pinnedCoPilotId && !pinnedTarget) pinnedCoPilotId = null;
    elements.btnToggleCopilot.classList.toggle('has-pinned-target', Boolean(pinnedCoPilotId));
    if (pinnedTarget) {
        const existingPinned = recommendations.find(item => item.id === pinnedTarget.id);
        const pinnedRecommendation = {
            ...(existingPinned || pinnedTarget),
            roles: ['Pinned Path', ...(existingPinned?.roles || [])]
        };
        recommendations = [pinnedRecommendation, ...recommendations.filter(item => item.id !== pinnedTarget.id)].slice(0, 3);
    }
    const activeTarget = pinnedTarget || recommendations[0];
    applyCoPilotGuidance(activeTarget, hand);

    if (!recommendations.length) {
        const warning = document.createElement('p');
        warning.className = 'copilot-no-match';
        warning.textContent = visibleDeadTiles.length
            ? 'No reachable card patterns remain with the exposed and discarded tiles.'
            : 'No card patterns are compatible with the exposed tiles. This meld may be invalid.';
        elements.coPilotSuggestions.appendChild(warning);
        clearCoPilotGuidance();
        return;
    }
    recommendations.forEach(item => {
        const isHigh = item.percentage >= 50;
        const isPinned = item.id === pinnedCoPilotId;
        const isActive = item.id === activeTarget?.id;
        const card = document.createElement('article');
        card.className = `copilot-suggestion-card${isHigh ? ' high-match' : ''}${isActive ? ' active-target' : ''}${isPinned ? ' pinned-target' : ''}`;
        
        let catText = item.category.toUpperCase().replace('_', ' ');
        if (catText.startsWith('NUM ')) catText = catText.replace('NUM ', '');

        card.innerHTML = `
            <div class="copilot-role-row">
                <span class="copilot-role">${escapeHtml(item.roles.join(' · '))}</span>
                ${isPinned ? '<span class="copilot-pinned">📌 Pinned</span>' : ''}
            </div>
            <button type="button" class="copilot-target-button" aria-pressed="${isPinned}" aria-label="${isPinned ? 'Unpin' : 'Use'} ${escapeHtml(item.desc)}">
                <span class="copilot-pattern" title="${escapeHtml(item.desc)}">${renderPatternMarkup(item)}</span>
                <span class="copilot-info">
                    <span>${catText}</span>
                    <span class="copilot-metrics">
                        <span class="difficulty-badge difficulty-${item.difficulty.level.toLowerCase()}" title="${escapeHtml(`${item.difficulty.level}: ${item.difficulty.reason}`)}">${escapeHtml(item.difficulty.level)}</span>
                        <span class="copilot-pct" title="${item.matchCount} of 14 tiles collected">${item.matchCount}/14 · ${item.percentage}%</span>
                    </span>
                </span>
                <span class="copilot-why">${escapeHtml(item.recommendationReason)}</span>
                <span class="copilot-pin-action">${isPinned ? 'Tap to unpin' : isActive ? 'Pin this path' : 'Use this path'}</span>
            </button>
            <button type="button" class="copilot-view-button">View on card</button>
        `;
        card.querySelector('.copilot-target-button').addEventListener('click', () => {
            pinnedCoPilotId = isPinned ? null : item.id;
            renderCoPilotSuggestions(hand, exposures, visibleDeadTiles);
        });
        card.querySelector('.copilot-view-button').addEventListener('click', () => openCoPilotPattern(item));
        elements.coPilotSuggestions.appendChild(card);
    });
}
export function setupMenuOverlay(onRestart, onLeave) {
    elements.btnRestartGame.onclick = () => {
        toggleOverlay(elements.menuOverlay, false);
        onRestart();
    };
    elements.btnLeaveGame.onclick = () => {
        toggleOverlay(elements.menuOverlay, false);
        onLeave();
    };
    
    elements.btnMenu.onclick = () => toggleOverlay(elements.menuOverlay, true);
    
    if (elements.btnCloseMenu) {
        elements.btnCloseMenu.onclick = () => toggleOverlay(elements.menuOverlay, false);
    }
}
export function setupGuideOverlay() {
    const guide = elements.guideOverlay;
    const openGuide = event => {
        // Safari does not automatically focus a button clicked with a pointer.
        event.currentTarget.focus({ preventScroll: true });
        guide.showModal();
    };
    elements.btnViewGuideGame.onclick = openGuide;
    elements.btnOpenGuideLobby.onclick = openGuide;
    document.getElementById('btn-close-guide').onclick = () => guide.close();
}
export function setupCardOverlay() {
    elements.btnViewCard.onclick = () => toggleOverlay(elements.cardOverlay, true);
    document.getElementById('btn-close-card').onclick = () => toggleOverlay(elements.cardOverlay, false);
    initCardReference();
}
