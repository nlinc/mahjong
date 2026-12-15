/* Unit Tests for Mahjong PWA validation engine */
import {
    createWall, sortHandBySuit, sortHandByValue, 
    checkMahjong, SUITS, HANDS_CARD, parseCustomPattern, checkGroupMatch,
    analyzeHandStrengths, selectCoPilotRecommendations, getHandFit, getHandDifficulty,
    buildClaimMeld, checkDiscardClaims, undoLastClaim, isValidCharlestonPass, exchangeExposedJoker
} from './js/engine.js';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

console.log("-------------------------------------------------");
console.log("🀄 running American Mahjong Engine Unit Tests...");
console.log("-------------------------------------------------");

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
    if (condition) {
        console.log(`✅ PASS: ${message}`);
        passCount++;
    } else {
        console.log(`❌ FAIL: ${message}`);
        failCount++;
    }
}

// 1. Wall Generation Tests
try {
    const wall = createWall();
    assert(wall.length === 152, `Wall should contain exactly 152 tiles (got ${wall.length})`);
    
    const jokers = wall.filter(t => t.suit === SUITS.JOKERS);
    assert(jokers.length === 8, `Wall should contain exactly 8 Jokers (got ${jokers.length})`);
    
    const flowers = wall.filter(t => t.suit === SUITS.FLOWERS);
    assert(flowers.length === 8, `Wall should contain exactly 8 Flowers (got ${flowers.length})`);
    
    const dots = wall.filter(t => t.suit === SUITS.DOTS);
    assert(dots.length === 36, `Wall should contain exactly 36 Dots (got ${dots.length})`);
} catch (e) {
    assert(false, `Wall generation failed: ${e.message}`);
}

// A Joker in any exposed meld can be redeemed for its matching natural tile,
// but only after the exchanger has started their turn by drawing or calling.
try {
    const joker = { id: 301, suit: SUITS.JOKERS, val: 'J' };
    const fiveDot = id => ({ id, suit: SUITS.DOTS, val: 5 });
    const exchangeState = {
        gamePhase: 'playing',
        currentTurn: 0,
        claimWindow: null,
        canExchangeJoker: false,
        hands: [[fiveDot(305)], [], [], []],
        exposures: [[], [[fiveDot(302), fiveDot(303), fiveDot(304), joker]], [], []],
        lastClaimUndo: { seat: 0 }
    };
    assert(!exchangeExposedJoker(exchangeState, 0, 1, 0, joker.id), 'Joker exchange must wait until the player has drawn or called');
    exchangeState.canExchangeJoker = true;
    const exchange = exchangeExposedJoker(exchangeState, 0, 1, 0, joker.id);
    assert(exchange?.joker.id === joker.id, 'Matching natural tile should redeem the exposed Joker');
    assert(exchangeState.hands[0].some(tile => tile.id === joker.id), 'Redeemed Joker should move into the exchanger rack');
    assert(exchangeState.exposures[1][0].every(tile => tile.suit === SUITS.DOTS && tile.val === 5), 'Natural tile should replace the Joker in the exposed meld');
    assert(exchangeState.lastClaimUndo === null, 'Joker exchange should close the prior claim undo window');
} catch (e) {
    assert(false, `Joker exchange failed: ${e.message}`);
}

// Charleston synchronization only treats a complete, unique 3-tile payload as submitted.
try {
    assert(isValidCharlestonPass([1, 2, 3]), 'A unique three-tile Charleston pass should be valid');
    assert(!isValidCharlestonPass([]), 'An empty legacy Charleston pass must not lock the submit button');
    assert(!isValidCharlestonPass([1, 2]), 'An incomplete Charleston pass must remain retryable');
    assert(!isValidCharlestonPass([1, 1, 2]), 'A Charleston pass cannot contain duplicate tile IDs');
} catch (e) {
    assert(false, `Charleston pass validation failed: ${e.message}`);
}

// 2. Hand Matching Tests - Consec 1 (FFFF 11111 22222)
try {
    // Hand A: Pure natural tiles
    const handA = [
        { id: 1, suit: SUITS.FLOWERS, val: 'F' },
        { id: 2, suit: SUITS.FLOWERS, val: 'F' },
        { id: 3, suit: SUITS.FLOWERS, val: 'F' },
        { id: 4, suit: SUITS.FLOWERS, val: 'F' },
        // Quint of 5 Dots
        { id: 5, suit: SUITS.DOTS, val: 5 },
        { id: 6, suit: SUITS.DOTS, val: 5 },
        { id: 7, suit: SUITS.DOTS, val: 5 },
        { id: 8, suit: SUITS.DOTS, val: 5 },
        { id: 9, suit: SUITS.DOTS, val: 5 }, // 5th tile must be a joker because there are only 4 naturals!
        // Quint of 6 Dots
        { id: 10, suit: SUITS.DOTS, val: 6 },
        { id: 11, suit: SUITS.DOTS, val: 6 },
        { id: 12, suit: SUITS.DOTS, val: 6 },
        { id: 13, suit: SUITS.DOTS, val: 6 },
        { id: 14, suit: SUITS.JOKERS, val: 'J' } // joker for the 6 quint
    ];
    // Replace the 5th tile of 5 Dots with Joker too
    handA[8] = { id: 9, suit: SUITS.JOKERS, val: 'J' };

    const resA = checkMahjong(handA);
    assert(resA.matched === true, `Hand A (natural + jokers) should match Consec 1 (got: ${resA.matched})`);
    assert(resA.handInfo?.category === 'consec', 'Winning result should identify the matched card category');

    const flowerNaturalOnlyGroups = [
        { size: 4, suit: SUITS.FLOWERS, val: 'F', isRelative: false },
        { size: 5, suit: SUITS.DOTS, val: 5, isRelative: false },
        { size: 5, suit: SUITS.DOTS, val: 6, isRelative: false }
    ];
    const invalidFlowerJokerHand = [
        ...[31, 32, 33].map(id => ({ id, suit: SUITS.FLOWERS, val: 'F' })),
        { id: 34, suit: SUITS.JOKERS, val: 'J' },
        ...[35, 36, 37, 38].map(id => ({ id, suit: SUITS.DOTS, val: 5 })),
        { id: 39, suit: SUITS.JOKERS, val: 'J' },
        ...[40, 41, 42, 43].map(id => ({ id, suit: SUITS.DOTS, val: 6 })),
        { id: 44, suit: SUITS.JOKERS, val: 'J' }
    ];
    assert(!checkGroupMatch(flowerNaturalOnlyGroups, invalidFlowerJokerHand), 'A Joker must never substitute for a Flower');

    // Hand B: Invalid tile count (13 tiles)
    const handB = handA.slice(0, 13);
    const resB = checkMahjong(handB);
    assert(resB.matched === false, `Hand B (13 tiles) should fail validation (got: ${resB.matched})`);

} catch (e) {
    assert(false, `Consec 1 tests failed: ${e.message}`);
}

// 3. Hand Matching Tests - Singles & Pairs 2 (EE SS WW NN DD DD 11)
// Pairs of East, South, West, North, pair of Green Dragon, pair of Red Dragon, pair of X number.
try {
    const handC = [
        { id: 1, suit: SUITS.WINDS, val: 'E' }, { id: 2, suit: SUITS.WINDS, val: 'E' },
        { id: 3, suit: SUITS.WINDS, val: 'S' }, { id: 4, suit: SUITS.WINDS, val: 'S' },
        { id: 5, suit: SUITS.WINDS, val: 'W' }, { id: 6, suit: SUITS.WINDS, val: 'W' },
        { id: 7, suit: SUITS.WINDS, val: 'N' }, { id: 8, suit: SUITS.WINDS, val: 'N' },
        { id: 9, suit: SUITS.DRAGONS, val: 'G' }, { id: 10, suit: SUITS.DRAGONS, val: 'G' },
        { id: 11, suit: SUITS.DRAGONS, val: 'R' }, { id: 12, suit: SUITS.DRAGONS, val: 'R' },
        { id: 13, suit: SUITS.BAMS, val: 5 }, { id: 14, suit: SUITS.BAMS, val: 5 }
    ];
    const resC = checkMahjong(handC);
    assert(resC.matched === true, `Hand C (Singles/Pairs 2) should match successfully (got: ${resC.matched})`);

    // Hand D: One of the pairs contains a Joker (EE SS WW NN DD DD 5 + J)
    const handD = [...handC];
    handD[13] = { id: 14, suit: SUITS.JOKERS, val: 'J' }; // Replace 5 Bam with Joker
    const resD = checkMahjong(handD);
    assert(resD.matched === false, `Hand D (contains Joker in pair) should FAIL validation (got: ${resD.matched})`);

    // 4. Co-pilot Suggestions Strength Analyzer Test
    const { analyzeHandStrengths } = await import("./js/engine.js");
    const testHand = [
        { id: 1, suit: SUITS.WINDS, val: 'E' }, { id: 2, suit: SUITS.WINDS, val: 'E' },
        { id: 3, suit: SUITS.WINDS, val: 'S' }, { id: 4, suit: SUITS.WINDS, val: 'S' },
        { id: 5, suit: SUITS.WINDS, val: 'W' }, { id: 6, suit: SUITS.WINDS, val: 'W' },
        { id: 7, suit: SUITS.WINDS, val: 'N' }, { id: 8, suit: SUITS.WINDS, val: 'N' }
    ];
    const strengths = analyzeHandStrengths(testHand);
    assert(strengths.length > 0, "Should generate strength recommendations");
    assert(strengths[0].percentage > 0, `Top match should be >0% (got ${strengths[0].percentage}%)`);
    assert(strengths[0].percentage === Math.round((strengths[0].matchCount / 14) * 100), 'Collected percentage should always be matched tiles divided by 14');
    assert(strengths[0].difficulty?.level, 'Every hand recommendation should include a difficulty level');
    passCount++;
    console.log(`✅ PASS: Hand Analyzer test (top match: ${strengths[0].percentage}%)`);

} catch (e) {
    assert(false, `Singles & Pairs tests failed: ${e.message}`);
}

// Learner mode must surface an attainable path even when a harder hand has a
// higher raw percentage, and its concrete fit drives rack guidance.
try {
    const learningRack = [1, 2, 3, 4, 5, 6, 7].map((val, index) => ({
        id: 700 + index, suit: SUITS.DOTS, val
    }));
    const learningStrengths = analyzeHandStrengths(learningRack);
    const learningChoices = selectCoPilotRecommendations(learningStrengths);
    const bestPath = learningChoices.find(item => item.roles.includes('Best Path'));
    const closestPath = learningChoices.find(item => item.roles.includes('Closest'));
    assert(bestPath?.difficulty.level === 'Easy', `Best Path should favor an attainable hand (got ${bestPath?.difficulty.level})`);
    assert(closestPath?.difficulty.level === 'Expert' && closestPath.matchCount > bestPath.matchCount, 'Closest must preserve the higher-progress Expert option without making it the Best Path');
    assert(bestPath.fit.keepTileIds.length === bestPath.matchCount, 'Best Path must identify the rack tiles that support its chosen interpretation');

    const eastPair = [{ size: 2, suit: SUITS.WINDS, val: 'E', isRelative: false }];
    const deadEasts = [801, 802, 803].map(id => ({ id, suit: SUITS.WINDS, val: 'E' }));
    assert(getHandFit(eastPair, [], [], deadEasts).blocked, 'A natural pair must become unreachable when too many copies are visibly dead');
} catch (e) {
    assert(false, `Learner-focused co-pilot ranking failed: ${e.message}`);
}

// 3b. Structural difficulty is independent of current collection progress.
try {
    const flexibleRun = getHandDifficulty(HANDS_CARD.consec.find(hand => hand.id === 'consec_5').groups, false);
    const concealedPairsHand = HANDS_CARD.winds.find(hand => hand.id === 'winds_8');
    const concealedPairs = getHandDifficulty(concealedPairsHand.groups, concealedPairsHand.isConcealed);
    const jokerHeavyHand = HANDS_CARD.quints.find(hand => hand.id === 'quints_2');
    const jokerHeavy = getHandDifficulty(jokerHeavyHand.groups, jokerHeavyHand.isConcealed);
    const impossible = getHandDifficulty([
        { size: 2, suit: 'A', val: 1, isRelative: false },
        { size: 2, suit: 'A', val: 1, isRelative: false },
        { size: 2, suit: 'A', val: 1, isRelative: false }
    ], true);
    assert(flexibleRun.level === 'Easy', `Flexible consecutive run should be Easy (got ${flexibleRun.level})`);
    assert(concealedPairs.level === 'Extreme', `Fixed concealed pairs should be Extreme (got ${concealedPairs.level})`);
    assert(jokerHeavy.minJokers === 4 && ['Expert', 'Extreme'].includes(jokerHeavy.level), `Two Sextets should require four Jokers and be Expert+ (got ${jokerHeavy.minJokers}, ${jokerHeavy.level})`);
    assert(impossible.level === 'Impossible', `A pattern requiring six natural copies in pairs should be Impossible (got ${impossible.level})`);
} catch (e) {
    assert(false, `Difficulty analysis failed: ${e.message}`);
}

// 4. Exposed-hand validation
try {
    const complete = [
        { id: 1, suit: SUITS.FLOWERS, val: 'F' }, { id: 2, suit: SUITS.FLOWERS, val: 'F' },
        ...['N', 'N', 'N', 'E', 'E', 'E', 'W', 'W', 'W', 'S', 'S', 'S'].map((val, index) => ({ id: index + 3, suit: SUITS.WINDS, val }))
    ];
    const northExposure = [complete.slice(2, 5)];
    const concealed = [...complete.slice(0, 2), ...complete.slice(5)];
    assert(checkMahjong(concealed, northExposure).matched, 'Exposed tiles should count toward a valid exposable Mahjong hand');
    const exposedSuggestions = analyzeHandStrengths(concealed, northExposure);
    assert(exposedSuggestions.some(hand => hand.id === 'winds_1'), 'Co-pilot should retain patterns compatible with an exposed meld');
    assert(exposedSuggestions.every(hand => !HANDS_CARD[hand.category].find(item => item.id === hand.id)?.isConcealed), 'Co-pilot must exclude concealed patterns after an exposure');

    const southFlowerSouth = [[complete[11], complete[0], complete[12]]];
    const remainingAfterInvalidExposure = complete.filter(tile => !southFlowerSouth[0].includes(tile));
    assert(!checkMahjong(remainingAfterInvalidExposure, southFlowerSouth).matched, 'A mixed South-Flower-South exposure must never validate');
    assert(analyzeHandStrengths(remainingAfterInvalidExposure, southFlowerSouth).length === 0, 'Co-pilot must reject every pattern for an illegal mixed exposure');

    const claimRack = [
        { id: 40, suit: SUITS.WINDS, val: 'S' },
        { id: 41, suit: SUITS.FLOWERS, val: 'F' },
        { id: 42, suit: SUITS.JOKERS, val: 'J' }
    ];
    const claimedSouth = { id: 43, suit: SUITS.WINDS, val: 'S' };
    const builtClaim = buildClaimMeld(claimRack, claimedSouth, 'pung');
    assert(builtClaim?.meld.every(tile => tile.suit === SUITS.WINDS || tile.suit === SUITS.JOKERS), 'Claim construction must consume only matching tiles or Jokers');
    assert(!builtClaim?.consumedIds.includes(41), 'Claim construction must never consume an unrelated Flower');

    const redExposure = [[
        { id: 50, suit: SUITS.DRAGONS, val: 'R' },
        { id: 51, suit: SUITS.DRAGONS, val: 'R' },
        { id: 52, suit: SUITS.DRAGONS, val: 'R' }
    ]];
    const doomedRack = [
        { id: 53, suit: SUITS.BAMS, val: 3 },
        { id: 54, suit: SUITS.JOKERS, val: 'J' }
    ];
    const threeBamDiscard = { id: 55, suit: SUITS.BAMS, val: 3 };
    assert(!checkDiscardClaims(doomedRack, threeBamDiscard, redExposure).includes('pung'), 'A call that eliminates every card pattern must not be offered');
    const northRack = [
        { id: 56, suit: SUITS.WINDS, val: 'N' },
        { id: 57, suit: SUITS.WINDS, val: 'N' }
    ];
    assert(checkDiscardClaims(northRack, { id: 58, suit: SUITS.WINDS, val: 'N' }).includes('pung'), 'A call compatible with card patterns should remain available');

    const undoWindow = { tile: threeBamDiscard, discarder: 2, eligible: { '0': ['pung'] }, responses: { '0': 'pung' } };
    const undoState = {
        hands: [[], [], [], []],
        exposures: [[builtClaim.meld], [], [], []],
        discards: [],
        currentTurn: 0,
        activeDiscard: null,
        claimWindow: null,
        lastClaimUndo: {
            seat: 0,
            claimedTile: claimedSouth,
            consumedTiles: builtClaim.meld.slice(0, -1),
            meldIds: builtClaim.meld.map(tile => tile.id),
            exposureIndex: 0,
            priorClaimWindow: undoWindow
        }
    };
    assert(undoLastClaim(undoState, 0), 'The most recent call should be undoable before a discard');
    assert(undoState.exposures[0].length === 0 && undoState.hands[0].length === 2, 'Undo should return consumed rack tiles and remove the exposure');
    assert(undoState.claimWindow.responses['0'] === 'pass', 'Undo should restore the claim window as a pass');

    const concealedPattern = [
        { id: 20, suit: SUITS.FLOWERS, val: 'F' }, { id: 21, suit: SUITS.FLOWERS, val: 'F' },
        ...[1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6].map((val, index) => ({ id: index + 22, suit: SUITS.DOTS, val }))
    ];
    assert(!checkMahjong(concealedPattern.slice(2), [concealedPattern.slice(0, 2)]).matched, 'A concealed card hand must fail when any tiles are exposed');
} catch (e) {
    assert(false, `Exposure validation failed: ${e.message}`);
}

// 5. DOM contract checks catch missing registry entries before runtime.
try {
    const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
    const ui = readFileSync(new URL('./js/ui.js', import.meta.url), 'utf8');
    const app = readFileSync(new URL('./js/app.js', import.meta.url), 'utf8');
    const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
    const firestoreRules = readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
    const htmlIds = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    const duplicateIds = htmlIds.filter((id, index) => htmlIds.indexOf(id) !== index);
    assert(duplicateIds.length === 0, `HTML IDs must be unique${duplicateIds.length ? `: ${duplicateIds.join(', ')}` : ''}`);

    const registryEntries = [...ui.matchAll(/\b([A-Za-z][A-Za-z0-9]+): document\.getElementById\('([^']+)'\)/g)];
    const registryNames = new Set(registryEntries.map(match => match[1]));
    const missingHtmlIds = registryEntries.map(match => match[2]).filter(id => !htmlIds.includes(id));
    assert(missingHtmlIds.length === 0, `Every UI registry ID must exist in HTML${missingHtmlIds.length ? `: ${missingHtmlIds.join(', ')}` : ''}`);

    const usedElementNames = new Set([...app.matchAll(/elements\.([A-Za-z][A-Za-z0-9]+)/g)].map(match => match[1]));
    const missingRegistryNames = [...usedElementNames].filter(name => !registryNames.has(name));
    assert(missingRegistryNames.length === 0, `Every app element reference must be registered${missingRegistryNames.length ? `: ${missingRegistryNames.join(', ')}` : ''}`);
    assert(!css.includes('.claim-tile-announcement span'), 'Claim prompt styles must not override nested tile labels');
    assert(html.includes('co-pilot-color-key') && css.includes('--pattern-suit-a'), 'Co-pilot and card reference must include the relative-suit color key');
    assert(html.includes('co-pilot-guidance-key') && css.includes('.tile.copilot-keep') && css.includes('.tile.copilot-discard'), 'Co-pilot must explain and render keep/discard rack guidance');
    assert(app.includes('visibleDeadTiles()') && ui.includes('Pinned Path'), 'Co-pilot must use visible dead tiles and keep pinned paths stable');
    assert(app.includes('hidden && !hasPinnedCoPilotTarget()') && app.includes('coPilotIsOpen || hasPinnedCoPilotTarget()'), 'Pinned co-pilot guidance must remain active while its panel is closed');
    assert(css.includes('.discard-river {\n    position: absolute;') && css.includes('.table-center {') && css.includes('overscroll-behavior: contain'), 'Discard river must scroll without contributing to mobile board height');
    assert(css.includes('max-width: 72px') && !css.includes('width: min(48vw, 220px)'), 'Mobile opponent meld trays must stay out of the discard river');
    assert(html.includes('id="update-banner"') && app.includes("registration.addEventListener('updatefound'") && app.includes('APP_UPDATE_READY') && app.includes('CHECK_APP_VERSION'), 'Installed service-worker updates must offer an in-app refresh banner');
    assert(ui.includes("W: 'White Dragon (Soap)'") && ui.includes('tile-caption">SOAP'), 'White Dragon must render and read as Soap');
    assert(css.includes('body.charleston-active .game-header') && css.includes('.tile-exposed.joker-exchange'), 'Charleston header access and highlighted Joker exchanges must remain styled');
    assert(css.includes('body.charleston-active .seat-bottom > * { pointer-events: auto; }'), 'Charleston controls must remain tappable while the co-pilot is open');
    const board = html.slice(html.indexOf('<main class="game-board-felt">'), html.indexOf('</main>', html.indexOf('<main class="game-board-felt">')));
    const boardStyle = css.match(/body\.charleston-active \.game-board-felt\s*\{([^}]+)\}/)?.[1] || '';
    assert(/id="charleston-overlay"[\s\S]*id="btn-charleston-confirm"[\s\S]*id="co-pilot-panel"[\s\S]*id="player-tile-rack"/.test(board) &&
        /#charleston-overlay\s*\{[^}]*position:\s*static/.test(css) && boardStyle.includes('flex-direction: column') && boardStyle.includes('overflow-y: auto'),
        'Pass controls, suggestions and rack must share a scrollable column without a floating pass overlay');
    const soloStart = app.slice(app.indexOf('function startSoloGame()'), app.indexOf('function createFreshGameState()'));
    assert(['clearTimeout(botTimer)', 'myCharlestonSelections = []', 'charlestonPassPending = false', 'resetCoPilotTarget()', 'createFreshGameState()', "gameToast.classList.add('hidden')"]
        .every(reset => soloStart.indexOf(reset) >= 0 && soloStart.indexOf(reset) < soloStart.indexOf('renderGame()')),
        'Starting solo or restarting clears pending bot work, pass, target and toast before the new hand renders');
    const passUI = app.slice(app.indexOf('function renderCharleston()'), app.indexOf('function passSourceFor('));
    assert(passUI.includes("claimConsole.classList.add('hidden')") && passUI.includes('updateActionButtons()') &&
        passUI.includes('turnInstruction.textContent') && passUI.includes('prompts[myCharlestonSelections.length]'),
        'Each Charleston refreshes its selection prompt and removes old claim and discard actions');
    const waitCue = app.slice(app.indexOf('function submittedPassPrompt()'), app.indexOf('function renderCharleston()'));
    assert(['seat === appState.playerIndex', 'player.isBot', '!player.active', 'isValidCharlestonPass(appState.charlestonPasses[seat])',
        'player.name', 'seatDistance(appState.playerIndex, seat)'].every(part => waitCue.includes(part)) &&
        !waitCue.includes('.hands') && !waitCue.includes('innerHTML') && passUI.includes('alreadySubmitted ? submittedPassPrompt()') &&
        html.includes('id="turn-instruction" role="status"'), 'Only pending humans are announced by name and relative seat after submission');
    const guide = html.slice(html.indexOf('id="guide-overlay"'), html.indexOf('</dialog>', html.indexOf('id="guide-overlay"')));
    assert(['right, across, then left', 'left, across, then right', 'Skip second Charleston', 'skips the <strong>Courtesy Pass</strong>',
        'first discard', 'no Sextet call', 'refreshing the page ends your hand'].every(step => guide.includes(step)),
        'Guide explains the two supported passes, skip, direct transition to discard, call limits and refresh loss');
    const warning = app.slice(app.indexOf('function hasActiveSoloHand()'), app.indexOf('function setupServiceWorkerUpdates()'));
    assert(warning.includes("appState.mode === 'solo'") && warning.includes("['charleston', 'playing'].includes(appState.gamePhase)") &&
        warning.includes('event.preventDefault()') && soloStart.includes("addEventListener('beforeunload', warnBeforeLeaving)") &&
        app.includes("if (appState.gamePhase === 'gameover') window.removeEventListener('beforeunload', warnBeforeLeaving)") &&
        app.slice(app.indexOf('function exitToMainLobby()')).includes("removeEventListener('beforeunload', warnBeforeLeaving)"),
        'Solo leave warnings are removed on round end and exit');
    assert(app.includes("btnRefreshApp.addEventListener('click', refreshApp)") && warning.includes('hasActiveSoloHand() && !window.confirm(') &&
        warning.indexOf('window.confirm(') < warning.indexOf('removeEventListener(') &&
        warning.indexOf('removeEventListener(') < warning.indexOf('window.location.reload()') && !/localStorage|sessionStorage/.test(warning),
        'Update refresh allows cancellation before a single approved reload without saving a hand');
    assert(app.includes("if (hasUnsentSelection()) window.addEventListener('beforeunload', warnBeforeLeaving)") &&
        warning.includes('!hasActiveSoloHand() && !hasUnsentSelection()'),
        'Browser refresh protects unsubmitted multiplayer selections as well as solo play');
    const workerSource = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
    const cacheVersion = workerSource.match(/CACHE_NAME = 'mahjong-pwa-v(\d+)'/)?.[1];
    assert(cacheVersion && html.includes(`id="update-banner" data-cache-version="${cacheVersion}"`),
        'The page identifies its own cache generation even during worker takeover');
    assert(css.includes('.update-banner {\n    flex: none;') && css.includes('#app-container {\n    width: 100%;\n    flex: 1;'),
        'An update takes space above the board without covering Menu');

    // Exercise the shipping update handlers independently of the browser and network.
    const events = {};
    const listen = (type, callback) => { events[type] = callback; };
    const state = { mode: 'multi', gamePhase: 'charleston', playerIndex: 1, charlestonPasses: [] };
    const selection = [1, 2, 3];
    let visible = false, prompts = 0, reloads = 0, approved = false, queries = 0;
    const worker = { postMessage: msg => { if (msg.type === 'CHECK_APP_VERSION') queries++; } };
    const registration = { active: worker, addEventListener: listen };
    const serviceWorker = { controller: worker, addEventListener: listen, register: async () => registration };
    const handlers = app.slice(app.indexOf('function hasActiveSoloHand()'), app.indexOf('function assertRequiredElements()'));
    const shouldWarn = runInNewContext(handlers + '\nsetupServiceWorkerUpdates(); hasUnsentSelection;', {
        navigator: { serviceWorker }, document: { addEventListener: listen },
        appState: state, myCharlestonSelections: selection, isValidCharlestonPass,
        elements: {
            updateBanner: { dataset: { cacheVersion }, classList: { add: () => { visible = false; }, remove: () => { visible = true; } } },
            btnRefreshApp: { addEventListener: (_, fn) => { events.refresh = fn; } },
            btnDismissUpdate: { addEventListener: (_, fn) => { events.later = fn; } }
        },
        window: {
            confirm: () => { prompts++; return approved; }, removeEventListener() {},
            location: { reload: () => { reloads++; } }
        }
    });
    await Promise.resolve();
    const reportVersion = (type, n) => events.message({ data: { type, version: 'mahjong-pwa-v' + n } });
    events.controllerchange();
    reportVersion('APP_VERSION', Number(cacheVersion) - 1);
    reportVersion('APP_UPDATE_READY', cacheVersion);
    assert(queries >= 2 && !visible && !reloads, 'Current or older workers do not interrupt play on activation');
    reportVersion('APP_VERSION', Number(cacheVersion) + 1);
    assert(visible && !reloads, 'A newer worker offers an explicit update');
    events.refresh();
    assert(prompts === 1 && reloads === 0 && selection.length === 3, 'Canceling refresh preserves an unsubmitted multiplayer pass');
    events.later();
    reportVersion('APP_UPDATE_READY', Number(cacheVersion) + 1);
    assert(!visible && !reloads, 'Later suppresses repeated notifications on this page');
    state.charlestonPasses[1] = [1, 2, 3];
    assert(!shouldWarn(), 'A confirmed pass does not trigger a draft warning');
    Object.assign(state, { gamePhase: 'playing', currentTurn: 1, selectedTileId: 0 });
    assert(shouldWarn(), 'An unsent discard selection is protected even for tile zero');
    approved = true;
    events.refresh();
    assert(prompts === 2 && reloads === 1, 'Accepting a protected update reloads exactly once');
    state.gamePhase = 'gameover';
    assert(!shouldWarn(), 'Completed multiplayer hands never warn about stale selections');
    assert(ui.includes("tileEl.setAttribute('title', getTileLabel(tile.suit, tile.val))"), 'Discarded tiles must expose readable tile names');
    assert(ui.includes("winnerName === 'You' ? 'You Win!'") && !ui.includes("`${result.winnerName || 'Player'} Wins!`"), 'Round result must use second-person winner grammar');
    assert(app.includes("elements.roundResultOverlay.classList.add('hidden')") && app.indexOf("switchScreen(elements.lobbyScreen)") < app.lastIndexOf('await leaveRoom'), 'Exit to Lobby must hide the result and switch screens before remote cleanup');
    const leaveHandler = app.slice(app.indexOf('async function handleLeaveLobby()'), app.indexOf('function restartLocalGame()'));
    assert(leaveHandler.indexOf('await leaveRoom(') >= 0 &&
        leaveHandler.indexOf('forgetGuest()') > leaveHandler.indexOf('await leaveRoom(') &&
        leaveHandler.slice(leaveHandler.indexOf('catch')).includes('offerGuestRecovery()'),
        'A failed exit must preserve the guest proof and offer recovery');
    assert(app.slice(app.indexOf('function exitToMainLobby()')).includes('toggleOverlay(elements.charlestonOverlay, false)'),
        'Leaving during the Charleston clears the overlay so the next room can open');
    assert(html.includes('<button type="button" class="copy-hint" id="btn-copy-code" disabled>'), 'Copy Share Link must wait for the room and then be keyboard-accessible');
    assert(html.includes('id="room-share-message" class="room-share-message" role="status"'), 'The room lobby announces clipboard feedback');
    assert(html.includes('<label for="num-blind-count">Tiles to pass blindly:</label>'), 'Blind-pass count must have a programmatic label');
    assert(html.includes('aria-label="Close practice card"') && html.includes('aria-label="Close how-to guide"'), 'Icon-only close buttons must have descriptive labels');
    assert(css.includes('.btn:disabled'), 'Disabled buttons must have a visible disabled state');
    assert(app.includes('crypto.getRandomValues(new Uint8Array(5))'), 'Multiplayer room codes must use cryptographic randomness');
    assert(firestoreRules.includes("roomId.matches('^[A-Z0-9]{5}$')"), 'Firestore must enforce the five-character room-code format');
    assert(firestoreRules.includes('function validPlayer(player, seat)'), 'Firestore must validate player records');
} catch (e) {
    assert(false, `DOM contract checks failed: ${e.message}`);
}

// 6. Expanded and custom card checks
try {
    const practiceHands = Object.entries(HANDS_CARD)
        .filter(([category]) => category !== 'custom')
        .flatMap(([, hands]) => hands);
    assert(practiceHands.length === 81, `Expanded original card should contain 81 hands (got ${practiceHands.length})`);
    const malformed = practiceHands.filter(hand =>
        !Array.isArray(hand.groups) || hand.groups.some(Array.isArray) ||
        hand.groups.reduce((sum, group) => sum + Number(group.size || 0), 0) !== 14
    );
    assert(malformed.length === 0, `Every practice pattern must define exactly 14 tiles${malformed.length ? `: ${malformed.map(hand => hand.id).join(', ')}` : ''}`);
    const malformedDisplays = practiceHands.filter(hand => hand.display.replace(/\s+/g, '').length !== 14);
    assert(malformedDisplays.length === 0, `Every displayed pattern must show exactly 14 tile symbols${malformedDisplays.length ? `: ${malformedDisplays.map(hand => hand.id).join(', ')}` : ''}`);

    const customGroups = parseCustomPattern('FF 1111A 2222B 3333C');
    assert(customGroups.reduce((sum, group) => sum + group.size, 0) === 14, 'Custom notation should parse a complete 14-tile hand');
    let invalidCustomRejected = false;
    try { parseCustomPattern('FF 111A'); } catch { invalidCustomRejected = true; }
    assert(invalidCustomRejected, 'Custom notation should reject incomplete hands');
} catch (e) {
    assert(false, `Expanded card checks failed: ${e.message}`);
}

// Multiplayer uses the same room transforms for Firestore and local tabs.
// Exercise them without a network, real browser storage, or Firebase credentials.
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
try {
    const rooms = new Map();
    let storageEvent;
    globalThis.window = { addEventListener(type, fn) { if (type === 'storage') storageEvent = fn; } };
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: key => rooms.get(key) ?? null,
        setItem: (key, value) => rooms.set(key, value),
        removeItem: key => rooms.delete(key)
    } });
    const { createRoom, joinRoom, newGuestTicket, resumeGuest, subscribeToRoom, mutateRoom, leaveRoom } = await import('./js/firebase.js');
    const code = 'TEST1';
    const room = () => JSON.parse(rooms.get('mahjong_room_' + code) ?? 'null');
    const host = (await createRoom(code, 'Host')).players[0];
    const guest = (await joinRoom(code, 'Sam')).players.at(-1);
    const other = (await joinRoom(code, 'Sam')).players.at(-1);
    await leaveRoom(code, host.id);
    assert(room().players[0].id === guest.id && room().players[0].isHost && room().players[0].seat === 0,
        'Leave promotes and reseats the next human even with identical names');
    const newcomer = (await joinRoom(code, 'Sam')).players.at(-1);
    const ids = [host, guest, other, newcomer].map(player => player.id);
    assert(new Set(ids).size === 4 && ids.every(id => id.length >= 2 && id.length <= 12),
        'Filling a vacated seat uses a distinct player ID within the Firestore limit');
    await leaveRoom(code, guest.id);
    await leaveRoom(code, guest.id);
    assert(room().players.length === 2 && room().players[0].id === other.id && room().players[1].id === newcomer.id,
        'An exit after reseating and its retry remove only the intended player');
    await mutateRoom(code, current => {
        current.status = 'playing';
        current.gameState.hands = [[1], [2], [], []];
        return current;
    });
    await leaveRoom(code, other.id);
    assert(room().players[0].isBot && !room().players[0].isHost && room().players[1].isHost &&
        room().players[1].seat === 1 && room().gameState.hands[1][0] === 2,
        'Mid-game departure leaves the deal intact and promotes a human');
    assert(await joinRoom(code, 'Late').then(() => false, () => true), 'Cannot join an active game through local storage');
    await leaveRoom(code, newcomer.id);
    assert(!room(), 'Only the last human leaving deletes the room');
    const replacement = (await createRoom(code, 'Host')).players[0];
    await leaveRoom(code, host.id);
    assert(room()?.players[0].id === replacement.id, 'A delayed exit cannot remove the next room using the same code');
    assert(await createRoom(code, 'Collision').then(() => false, () => true) && room()?.players[0].id === replacement.id,
        'A random room-code collision must preserve the existing room');

    const ticket = newGuestTicket(code);
    const member = (await joinRoom(code, 'Same', ticket)).players[1];
    await joinRoom(code, 'Same');
    assert(member.id.length === 12 && !JSON.stringify(room()).includes(ticket.proof),
        'Only a rules-compatible fingerprint is stored in the shared roster');
    await leaveRoom(code, replacement.id);
    const promoted = await resumeGuest(ticket);
    assert(promoted.player.id === member.id && promoted.player.isHost && promoted.player.seat === 0,
        'Resume follows the original guest through host promotion and reseating');
    await mutateRoom(code, current => {
        current.status = 'charleston';
        current.gameState.charlestonPasses = [null, [4, 5, 6], null, null];
        return current;
    });
    const pending = JSON.stringify(room());
    const restored = await resumeGuest(JSON.parse(JSON.stringify(ticket)));
    assert(restored.player.id === member.id && JSON.stringify(restored.room) === pending &&
        JSON.stringify(room()) === pending, 'Restoring an outstanding pass leaves the exact deal and roster untouched');
    assert(!await resumeGuest(newGuestTicket(code)) && !await resumeGuest({ ...ticket, proof: member.id }),
        'A fresh tab or public player ID cannot resume another guest');
    assert(await resumeGuest({ ...ticket, firebase: true }).then(() => false, () => true),
        'A disconnected Firestore guest cannot recover against a local room');
    const wrongSeat = { playerId: member.id, playerIndex: 1 };
    assert(await mutateRoom(code, current => current, wrongSeat).then(() => false, () => true),
        'A delayed action cannot target another seat with the same name');
    const key = 'mahjong_room_' + code;
    const oldListener = await subscribeToRoom(code, () => {});
    const seen = [];
    const stop = await subscribeToRoom(code, value => seen.push(value));
    oldListener();
    storageEvent({ key, newValue: null });
    storageEvent({ key, newValue: rooms.get(key) });
    assert(seen.length === 2 && seen.every(value => value?.roomId === code),
        'Old subscriptions and queued deletion events cannot displace the current room');
    stop();
    const save = localStorage.setItem;
    localStorage.setItem = () => { throw new Error('Simulated rejected exit'); };
    const failed = await leaveRoom(code, member.id).then(() => false, () => true);
    localStorage.setItem = save;
    const retry = await resumeGuest(ticket);
    assert(failed && retry?.player.id === member.id && JSON.stringify(room()) === pending,
        'After a rejected exit, the same guest can revalidate the unchanged pending pass');
    await leaveRoom(code, retry.player.id);
    assert(!await resumeGuest(ticket), 'A bot cannot be reclaimed by an old reload proof');
    const left = { playerId: member.id, playerIndex: 0 };
    assert(await mutateRoom(code, current => current, left).then(() => false, () => true),
        'A stale guest action cannot play for a bot');
    await leaveRoom(code, room().players[1].id);
    assert(!await resumeGuest(ticket), 'A deleted room cannot be restored');
    await createRoom(code, 'Same');
    assert(!await resumeGuest(ticket), 'Reusing a room code does not transfer guest control');
} catch (e) {
    assert(false, `Room membership checks failed: ${e.message}`);
} finally {
    delete globalThis.window;
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
}

console.log("-------------------------------------------------");
console.log(`📊 Test Summary: Passed ${passCount}/${passCount + failCount}`);
console.log("-------------------------------------------------");

if (failCount > 0) {
    process.exit(1);
} else {
    process.exit(0);
}
