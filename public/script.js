const socket = io();

// DOM Elements
const screens = {
    landing: document.getElementById('landing-screen'),
    game: document.getElementById('game-screen')
};

const inputs = {
    username: document.getElementById('username'),
    roomCode: document.getElementById('room-code-input')
};

const buttons = {
    create: document.getElementById('btn-create'),
    join: document.getElementById('btn-join'),
    ai: document.getElementById('btn-ai'),
    rematch: document.getElementById('btn-rematch'),
    leave: document.getElementById('btn-leave'),
    sendChat: document.querySelector('.send-btn')
};

const display = {
    error: document.getElementById('error-msg'),
    roomCode: document.getElementById('display-room-code'),
    spectatorCount: document.getElementById('spectator-count'),
    playerXName: document.getElementById('player-x-name'),
    playerOName: document.getElementById('player-o-name'),
    playerXScore: document.getElementById('player-x-score'),
    playerOScore: document.getElementById('player-o-score'),
    status: document.getElementById('status-bar'),
    board: document.getElementById('board'),
    cells: document.querySelectorAll('.cell'),
    xCard: document.getElementById('player-x-card'),
    oCard: document.getElementById('player-o-card'),
    chatMessages: document.getElementById('chat-messages'),
    chatInput: document.getElementById('chat-input'),
    chatForm: document.getElementById('chat-form'),
    gameOverOverlay: document.getElementById('game-over-overlay'),
    resultTitle: document.getElementById('result-title'),
    resultDesc: document.getElementById('result-desc'),
    rematchStatus: document.getElementById('rematch-status')
};

// Global State
let currentRoom = null;
let myRole = null;
let mySymbol = null;

// --- DOM Event Listeners ---

buttons.create.addEventListener('click', () => {
    const username = inputs.username.value.trim() || 'Guest';
    socket.emit('create_room', username);
});

buttons.ai.addEventListener('click', () => {
    const username = inputs.username.value.trim() || 'Guest';
    socket.emit('create_ai_room', username);
});

buttons.join.addEventListener('click', () => {
    const code = inputs.roomCode.value.trim().toUpperCase();
    const username = inputs.username.value.trim() || 'Guest';
    if (code.length === 6) {
        socket.emit('join_room', { code, username });
    } else {
        showError('ROOM CODE MUST BE 6 CHARACTERS');
    }
});

display.cells.forEach(cell => {
    cell.addEventListener('click', (e) => {
        const index = e.target.getAttribute('data-index');
        if (myRole === 'player' && currentRoom && currentRoom.status === 'playing') {
            socket.emit('make_move', { code: currentRoom.id, index: parseInt(index) });
        }
    });
});

display.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const msg = display.chatInput.value.trim();
    if (msg && currentRoom) {
        socket.emit('chat_message', { code: currentRoom.id, msg });
        display.chatInput.value = '';
    }
});

buttons.rematch.addEventListener('click', () => {
    if (currentRoom) {
        socket.emit('vote_rematch', currentRoom.id);
        buttons.rematch.disabled = true;
        buttons.rematch.innerText = "VOTED";
    }
});

buttons.leave.addEventListener('click', () => {
    window.location.reload(); // Quick way to leave room and disconnect socket
});

// --- Socket.IO Event Listeners ---

socket.on('room_created', (code) => {
    const username = inputs.username.value.trim() || 'Guest';
    socket.emit('join_room', { code, username });
});

socket.on('error', (msg) => {
    showError(msg);
});

socket.on('joined', ({ role, symbol, roomState }) => {
    myRole = role;
    mySymbol = symbol;
    currentRoom = roomState;
    
    switchScreen('game');
    display.roomCode.innerText = roomState.id;
    updateRoomUI(roomState);
});

socket.on('room_update', (roomState) => {
    currentRoom = roomState;
    updateRoomUI(roomState);
});

socket.on('game_over', ({ result, roomState }) => {
    currentRoom = roomState;
    updateRoomUI(roomState);
    showGameOver(result);
});

socket.on('chat_message', ({ name, prefix, msg }) => {
    let cssClass = prefix === '[X]' ? 'X' : (prefix === '[O]' ? 'O' : 'Spectator');
    addChatMessage(`<span class="name ${cssClass}">${name}:</span> <span class="text">${msg}</span>`);
});

socket.on('system_message', (msg) => {
    addChatMessage(`<div class="system-msg">${msg}</div>`);
});

// --- UI Helpers ---

function switchScreen(screenName) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[screenName].classList.add('active');
}

function showError(msg) {
    display.error.innerText = msg;
    setTimeout(() => display.error.innerText = '', 3000);
}

function updateRoomUI(room) {
    // Hide overlay if playing
    if (room.status === 'playing') {
        display.gameOverOverlay.classList.add('hidden');
        display.cells.forEach(c => c.classList.remove('win-highlight'));
        buttons.rematch.disabled = false;
        buttons.rematch.innerText = "VOTE REMATCH";
    }

    // Spectators
    display.spectatorCount.innerText = room.spectators.length;

    // Players
    const px = room.players.find(p => p.symbol === 'X');
    const po = room.players.find(p => p.symbol === 'O');

    display.playerXName.innerText = px ? px.username : 'WAITING...';
    display.playerOName.innerText = po ? po.username : 'WAITING...';
    display.playerXScore.innerText = room.scores.X;
    display.playerOScore.innerText = room.scores.O;

    // Board
    room.board.forEach((val, idx) => {
        const cell = display.cells[idx];
        if (cell.innerText !== (val || '')) {
            cell.innerText = val || '';
            cell.className = 'cell';
            if (val) {
                cell.classList.add(val.toLowerCase()); // 'x' or 'o'
                cell.classList.add('pop-in');
            }
        }
    });

    // Status & Active Player
    if (room.status === 'waiting') {
        display.status.innerText = 'WAITING FOR OPPONENT...';
        display.xCard.classList.remove('active');
        display.oCard.classList.remove('active');
    } else if (room.status === 'playing') {
        display.status.innerText = room.turn === mySymbol ? 'YOUR TURN' : `${room.turn}'S TURN`;
        if (room.turn === 'X') {
            display.xCard.classList.add('active');
            display.oCard.classList.remove('active');
        } else {
            display.oCard.classList.add('active');
            display.xCard.classList.remove('active');
        }
    } else if (room.status === 'finished') {
        display.status.innerText = 'GAME OVER';
        display.xCard.classList.remove('active');
        display.oCard.classList.remove('active');
        
        // Update Rematch status
        let voters = room.players.filter(p => p.rematchVote).length;
        display.rematchStatus.innerText = `${voters}/${room.players.length} voted for rematch`;
    }
}

function showGameOver(result) {
    display.gameOverOverlay.classList.remove('hidden');
    if (result.winner) {
        display.resultTitle.innerText = `${result.winner} WINS!`;
        display.resultTitle.className = `neon-text ${result.winner === 'X' ? 'red' : 'cyan'}`;
        display.resultDesc.innerText = mySymbol === result.winner ? 'VICTORY ACHIVED 🎯' : 'DEFEAT 💀';
        
        if (myRole === 'spectator') {
            display.resultDesc.innerText = `PLAYER ${result.winner} TOOK THE CROWN 👑`;
        }

        // Highlight line
        result.line.forEach(idx => {
            display.cells[idx].classList.add('win-highlight');
        });
    } else if (result.draw) {
        display.resultTitle.innerText = `DRAW!`;
        display.resultTitle.className = `neon-text`;
        display.resultDesc.innerText = 'STALEMATE 🤝';
    }

    if (myRole === 'spectator') {
        buttons.rematch.style.display = 'none';
        display.rematchStatus.innerText = "Players are voting on a rematch...";
    } else {
        buttons.rematch.style.display = 'inline-block';
    }
}

function addChatMessage(html) {
    const el = document.createElement('div');
    el.className = 'chat-msg';
    el.innerHTML = html;
    display.chatMessages.appendChild(el);
    display.chatMessages.scrollTop = display.chatMessages.scrollHeight;
}
