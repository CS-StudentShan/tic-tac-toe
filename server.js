const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;

// Game State
const rooms = {};

// Helper: Generate 6 char room code
function generateRoomCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

// Logic: Check Win
function checkWin(board) {
    const lines = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Cols
        [0, 4, 8], [2, 4, 6]             // Diagonals
    ];
    for (const [a, b, c] of lines) {
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return { winner: board[a], line: [a, b, c] };
        }
    }
    if (board.every(cell => cell !== null)) {
        return { draw: true };
    }
    return null;
}

// AI Logic
function minimax(board, depth, isMaximizing, aiSymbol, humanSymbol) {
    const result = checkWin(board);
    if (result) {
        if (result.winner === aiSymbol) return 10 - depth;
        if (result.winner === humanSymbol) return depth - 10;
        if (result.draw) return 0;
    }
    
    if (isMaximizing) {
        let bestScore = -Infinity;
        for (let i = 0; i < 9; i++) {
            if (board[i] === null) {
                board[i] = aiSymbol;
                let score = minimax(board, depth + 1, false, aiSymbol, humanSymbol);
                board[i] = null;
                bestScore = Math.max(score, bestScore);
            }
        }
        return bestScore;
    } else {
        let bestScore = Infinity;
        for (let i = 0; i < 9; i++) {
            if (board[i] === null) {
                board[i] = humanSymbol;
                let score = minimax(board, depth + 1, true, aiSymbol, humanSymbol);
                board[i] = null;
                bestScore = Math.min(score, bestScore);
            }
        }
        return bestScore;
    }
}

function getAIMove(board, symbol) {
    const humanSymbol = symbol === 'X' ? 'O' : 'X';
    
    let emptySpots = [];
    board.forEach((cell, idx) => { if (!cell) emptySpots.push(idx); });

    // First move speedup/randomization
    if (emptySpots.length === 9) {
        const starters = [0, 2, 6, 8, 4];
        return starters[Math.floor(Math.random() * starters.length)];
    }

    // NERF: 20% chance to make a random move (if there's more than 2 spots left)
    // This makes the AI "Hard" but prevents it from being fundamentally unbeatable!
    if (Math.random() < 0.20 && emptySpots.length > 2) {
        return emptySpots[Math.floor(Math.random() * emptySpots.length)];
    }

    let bestScore = -Infinity;
    let move = null;
    for (let i = 0; i < 9; i++) {
        if (board[i] === null) {
            board[i] = symbol;
            let score = minimax(board, 0, false, symbol, humanSymbol);
            board[i] = null;
            if (score > bestScore) {
                bestScore = score;
                move = i;
            }
        }
    }
    return move;
}

function handleAIMove(code, ioInstance) {
    const room = rooms[code];
    if (!room || !room.isAI || room.status !== 'playing' || room.turn !== 'O') return;
    setTimeout(() => {
        if (room.status !== 'playing' || room.turn !== 'O') return;
        let index = getAIMove(room.board, 'O');
        if (index !== null) {
            room.board[index] = 'O';
            room.turn = 'X';
            const result = checkWin(room.board);
            if (result) {
                room.status = 'finished';
                if (result.winner) room.scores[result.winner]++;
                ioInstance.to(code).emit('game_over', { result, roomState: room });
            } else {
                ioInstance.to(code).emit('room_update', room);
            }
        }
    }, 600);
}

io.on('connection', (socket) => {
    socket.on('create_room', (username) => {
        let code = generateRoomCode();
        while(rooms[code]) code = generateRoomCode(); // ensure unique
        
        rooms[code] = {
            id: code,
            players: [],
            spectators: [],
            board: Array(9).fill(null),
            turn: 'X',
            status: 'waiting', // waiting, playing, finished
            scores: { X: 0, O: 0 }
        };
        
        socket.emit('room_created', code);
    });

    socket.on('create_ai_room', (username) => {
        let code = generateRoomCode();
        while(rooms[code]) code = generateRoomCode();
        
        rooms[code] = {
            id: code,
            isAI: true,
            players: [
                { id: socket.id, username: username || 'Player', symbol: 'X', rematchVote: false },
                { id: 'AI_BOT', username: 'AI Bot', symbol: 'O', rematchVote: true }
            ],
            spectators: [],
            board: Array(9).fill(null),
            turn: 'X',
            status: 'playing',
            scores: { X: 0, O: 0 }
        };
        
        socket.join(code);
        socket.emit('joined', { role: 'player', symbol: 'X', roomState: rooms[code] });
        io.to(code).emit('system_message', `You are playing against the AI!`);
        io.to(code).emit('room_update', rooms[code]);
    });

    socket.on('join_room', ({ code, username }) => {
        code = code.toUpperCase();
        if (!rooms[code]) {
            return socket.emit('error', 'Room not found');
        }

        const room = rooms[code];
        socket.join(code);
        
        let role = '';
        let symbol = '';
        if (room.players.length < 2) {
            symbol = room.players.length === 0 ? 'X' : 'O';
            role = 'player';
            room.players.push({
                id: socket.id,
                username: username || `Player ${symbol}`,
                symbol: symbol,
                rematchVote: false
            });
            if (room.players.length === 2) {
                room.status = 'playing';
            }
        } else {
            role = 'spectator';
            room.spectators.push({
                id: socket.id,
                username: username || 'Spectator',
            });
        }

        socket.emit('joined', { role, symbol, roomState: room });
        
        // System message
        io.to(code).emit('system_message', `${username || role} joined the room.`);
        io.to(code).emit('room_update', room);
    });

    socket.on('make_move', ({ code, index }) => {
        const room = rooms[code];
        if (!room || room.status !== 'playing') return;

        const player = room.players.find(p => p.id === socket.id);
        if (!player || player.symbol !== room.turn || room.board[index] !== null) {
            return; // Not their turn or invalid move
        }

        room.board[index] = player.symbol;
        room.turn = room.turn === 'X' ? 'O' : 'X';

        const result = checkWin(room.board);
        if (result) {
            room.status = 'finished';
            if (result.winner) {
                room.scores[result.winner]++;
            }
            io.to(code).emit('game_over', { result, roomState: room });
        } else {
            io.to(code).emit('room_update', room);
            if (room.isAI && room.turn === 'O') {
                handleAIMove(code, io);
            }
        }
    });

    socket.on('chat_message', ({ code, msg }) => {
        const room = rooms[code];
        if (!room) return;
        
        // Find user
        let user = room.players.find(p => p.id === socket.id);
        let prefix = user ? `[${user.symbol}]` : '[Spectator]';
        let name = user ? user.username : 'Spectator';
        
        if (!user) {
            const spectator = room.spectators.find(s => s.id === socket.id);
            if (spectator) name = spectator.username;
        }

        io.to(code).emit('chat_message', { name, prefix, msg });
    });

    socket.on('vote_rematch', (code) => {
        const room = rooms[code];
        if (!room || room.status !== 'finished') return;

        const player = room.players.find(p => p.id === socket.id);
        if (player) {
            player.rematchVote = true;
            io.to(code).emit('system_message', `${player.username} voted for a rematch.`);
            io.to(code).emit('room_update', room);

            // Check if both voted
            if (room.players.length === 2 && room.players.every(p => p.rematchVote)) {
                room.board = Array(9).fill(null);
                room.status = 'playing';
                room.turn = 'X';
                room.players.forEach(p => p.rematchVote = (p.id === 'AI_BOT'));
                io.to(code).emit('system_message', 'Rematch started!');
                io.to(code).emit('room_update', room);
            }
        }
    });

    socket.on('disconnect', () => {
        // Find room and remove player/spectator
        for (const code in rooms) {
            const room = rooms[code];
            const pIndex = room.players.findIndex(p => p.id === socket.id);
            if (pIndex !== -1) {
                const p = room.players[pIndex];
                room.players.splice(pIndex, 1);
                io.to(code).emit('system_message', `${p.username} left the game.`);
                if (room.status === 'playing') {
                    room.status = 'waiting';
                    room.board = Array(9).fill(null);
                    // Reset scores if opponent leaves? Or keep them? Let's keep them if they rejoin.
                    // But maybe cancel active game.
                }
                io.to(code).emit('room_update', room);
            } else {
                const sIndex = room.spectators.findIndex(s => s.id === socket.id);
                if (sIndex !== -1) {
                    const s = room.spectators[sIndex];
                    room.spectators.splice(sIndex, 1);
                    io.to(code).emit('system_message', `${s.username} stopped spectating.`);
                    io.to(code).emit('room_update', room);
                }
            }
            
            // Cleanup empty rooms
            if (room.players.length === 0 && room.spectators.length === 0) {
                delete rooms[code];
            }
        }
    });
});

server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
