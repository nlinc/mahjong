/* Firebase & LocalStorage Room Synchronizer */

// We dynamically support Firebase if configured, otherwise fallback to LocalStorage tab-sync
let db = null;
let useFirebase = false;

// Default config for the project
const defaultFirebaseConfig = {
    projectId: "mahjong-lincoln",
    appId: "1:626242943126:web:db95ad98a48ed4c0e36ab7",
    storageBucket: "mahjong-lincoln.firebasestorage.app",
    apiKey: "AIzaSyCWULCN7sxPverHGK9gvmRuqB88f7dYhC8",
    authDomain: "mahjong-lincoln.firebaseapp.com",
    messagingSenderId: "626242943126",
    projectNumber: "626242943126"
};

// Subscriptions storage
const listeners = {};

function encodeRoom(room) {
    const encoded = structuredClone(room);
    const state = encoded.gameState;
    if (!state) return encoded;
    if (Array.isArray(state.hands)) state.hands = Object.fromEntries(state.hands.map((hand, seat) => [seat, hand]));
    if (Array.isArray(state.exposures)) {
        state.exposures = Object.fromEntries(state.exposures.map((melds, seat) => [seat,
            Object.fromEntries((melds || []).map((meld, index) => [index, meld]))
        ]));
    }
    if (Array.isArray(state.charlestonPasses)) {
        state.charlestonPasses = Object.fromEntries(state.charlestonPasses.map((pass, seat) => [seat, pass]));
    }
    return encoded;
}

function decodeRoom(room) {
    const decoded = structuredClone(room);
    const state = decoded.gameState;
    if (!state) return decoded;
    if (state.hands && !Array.isArray(state.hands)) state.hands = [0, 1, 2, 3].map(seat => state.hands[String(seat)] || []);
    if (state.exposures && !Array.isArray(state.exposures)) {
        state.exposures = [0, 1, 2, 3].map(seat => {
            const melds = state.exposures[String(seat)] || {};
            return Object.keys(melds).sort((a, b) => Number(a) - Number(b)).map(key => melds[key]);
        });
    }
    if (state.charlestonPasses && !Array.isArray(state.charlestonPasses)) {
        state.charlestonPasses = [0, 1, 2, 3].map(seat => state.charlestonPasses[String(seat)] ?? null);
    }
    return decoded;
}

// LocalStorage Room state listener to mock multiplayer across tabs
window.addEventListener('storage', (event) => {
    if (!useFirebase && event.key && event.key.startsWith('mahjong_room_')) {
        const roomId = event.key.replace('mahjong_room_', '');
        if (listeners[roomId]) {
            try {
                // A queued storage event can predate a leave and resume.
                const latest = localStorage.getItem(event.key);
                if (latest === event.newValue) listeners[roomId](JSON.parse(latest));
            } catch (e) {
                console.error("Failed to parse local room state:", e);
            }
        }
    }
});

export async function initFirebase() {
    if (db) return;
    
    // Attempt to load Firebase config from localStorage if saved by user, or fallback to default config
    const savedConfig = localStorage.getItem('mahjong_firebase_config');
    let config = null;
    if (savedConfig) {
        try {
            config = JSON.parse(savedConfig);
        } catch (e) {
            console.warn("Failed to parse saved Firebase config:", e);
        }
    }
    if (!config) {
        config = defaultFirebaseConfig;
    }

    if (config) {
        try {
            const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js");
            const { getFirestore } = await import("https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js");
            
            const app = initializeApp(config);
            db = getFirestore(app);
            useFirebase = true;
            console.log("Firebase initialized successfully for multiplayer.");
        } catch (e) {
            console.warn("Failed to initialize Firebase, falling back to LocalStorage sync:", e);
        }
    }
}

export function isFirebaseConnected() {
    return useFirebase;
}

export function saveFirebaseConfig(config) {
    try {
        localStorage.setItem('mahjong_firebase_config', JSON.stringify(config));
        return true;
    } catch (e) {
        return false;
    }
}

// A seat can change or be reused. Nine random bytes fit the rules' 12-character ID.
function newPlayerId() {
    return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(9))));
}

export async function createRoom(roomId, hostName) {
    const initialState = {
        roomId,
        status: 'lobby', // lobby, charleston, playing, ended
        players: [
            { id: newPlayerId(), name: hostName, isHost: true, active: true, seat: 0 }
        ],
        gameState: {
            wall: [],
            discards: [],
            currentTurn: 0,
            activeDiscard: null,
            claimPrompt: null,
            lastClaimUndo: null,
            canExchangeJoker: false,
            winnerMessage: null,
            roundResult: null,
            exposures: [[], [], [], []],
            charlestonStep: 0,
            charlestonPasses: [null, null, null, null],
            lastActionTime: Date.now()
        }
    };

    return writeRoom(roomId, current => {
        if (current) throw new Error("Room code already in use. Create another room.");
        return initialState;
    });
}

// The public player ID is a short fingerprint, never the private reload proof.
// This protects the normal client flow. Rooms remain code-trusted, without auth.
export function newGuestTicket(roomId) {
    return {
        roomId,
        firebase: useFirebase,
        proof: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))))
    };
}

async function guestId(ticket) {
    const bytes = new TextEncoder().encode(ticket.roomId + ':' + ticket.proof);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return btoa(String.fromCharCode(...new Uint8Array(digest, 0, 9)));
}

export async function resumeGuest(ticket) {
    if (!/^[A-Z0-9]{5}$/.test(ticket?.roomId) || !/^[A-Za-z0-9+/]{32}$/.test(ticket.proof)) return null;
    if (ticket.firebase !== useFirebase) throw new Error('Room connection changed.');
    const id = await guestId(ticket);
    const { roomId } = ticket;
    let room;
    if (useFirebase) {
        // A cached offline roster cannot confirm that this seat is still human.
        const { doc, getDocFromServer } = await import("https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js");
        const snapshot = await getDocFromServer(doc(db, 'rooms', roomId));
        if (snapshot.exists()) room = decodeRoom(snapshot.data());
    } else {
        room = JSON.parse(localStorage.getItem('mahjong_room_' + roomId));
    }
    if (room?.roomId !== roomId) return null;
    const matches = room.players.filter(player => player.id === id);
    const player = matches[0];
    if (matches.length !== 1 || player.isBot || !player.active || room.players[player.seat] !== player) return null;
    return { room, player };
}

export async function joinRoom(roomId, playerName, ticket = null) {
    const id = ticket ? await guestId(ticket) : newPlayerId();
    return writeRoom(roomId, room => {
        if (!room) throw new Error("Room not found.");
        if (room.status !== 'lobby') throw new Error("Game has already started.");
        if (room.players.length >= 4) throw new Error("Room is full.");
        if (room.players.some(player => player.id === id)) throw new Error("Please try joining again.");
        room.players.push({ id, name: playerName, isHost: false, active: true, seat: room.players.length });
        return room;
    });
}

export async function subscribeToRoom(roomId, callback) {
    if (useFirebase) {
        const { doc, onSnapshot } = await import("https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js");
        const unsub = onSnapshot(doc(db, 'rooms', roomId), (docSnap) => {
            if (!docSnap.metadata.fromCache) callback(docSnap.exists() ? decodeRoom(docSnap.data()) : null);
        });
        return unsub;
    } else {
        listeners[roomId] = callback;
        const raw = localStorage.getItem(`mahjong_room_${roomId}`);
        callback(JSON.parse(raw));
        return () => {
            if (listeners[roomId] === callback) delete listeners[roomId];
        };
    }
}

// Re-evaluate membership on every retry. Only an explicit DELETE removes the
// room. Returning undefined means an already-completed leave needs no write.
const DELETE = Symbol('delete empty room');

async function writeRoom(roomId, transform) {
    if (useFirebase) {
        const { doc, runTransaction } = await import("https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js");
        const docRef = doc(db, 'rooms', roomId);
        return runTransaction(db, async transaction => {
            const snapshot = await transaction.get(docRef);
            const result = transform(snapshot.exists() ? decodeRoom(snapshot.data()) : null);
            if (result === DELETE) transaction.delete(docRef);
            else if (result) transaction.set(docRef, encodeRoom(result));
            return result;
        });
    }

    const key = `mahjong_room_${roomId}`;
    const write = async () => {
        const result = transform(JSON.parse(localStorage.getItem(key)));
        if (result === DELETE) localStorage.removeItem(key);
        else if (result) {
            localStorage.setItem(key, JSON.stringify(result));
            listeners[roomId]?.(result);
        }
        return result;
    };
    // Serialize read/modify/write across tabs where the Web Locks API is available.
    return navigator.locks ? navigator.locks.request(key, write) : write();
}

export async function mutateRoom(roomId, transform, membership) {
    return writeRoom(roomId, room => {
        if (!room) throw new Error("Room not found.");
        if (membership) {
            const player = room.players[membership.playerIndex];
            if (!player || player.id !== membership.playerId || player.isBot || !player.active) {
                throw new Error('Your seat is no longer available.');
            }
        }
        const result = transform(room);
        if (!result) throw new Error("Room action was rejected.");
        if (result.gameState) result.gameState.lastActionTime = Date.now();
        return result;
    });
}

export async function leaveRoom(roomId, playerId, onBotTakeover) {
    await writeRoom(roomId, room => {
        if (!room) return;
        const players = room.players;
        const seat = players.findIndex(player => player.id === playerId && !player.isBot);
        if (seat < 0) return;
        if (!players.some((player, index) => index !== seat && !player.isBot)) return DELETE;

        if (room.status === 'lobby') {
            players.splice(seat, 1);
            players.forEach((player, index) => { player.seat = index; });
        } else {
            // Keep the seat and hand intact after the deal.
            const player = players[seat];
            player.name = `${player.name.replace(/ \(Bot\)$/, '').slice(0, 20)} (Bot)`;
            player.isBot = true;
            player.isHost = false;
            onBotTakeover?.(room, seat);
        }
        if (!players.some(player => player.isHost)) {
            players.find(player => !player.isBot).isHost = true;
        }
        return room;
    });
}
