<div align="center">
  <h1 align="center">Neon Arcade: Multiplayer & AI Tic-Tac-Toe</h1>
  <p align="center">
    A full-stack, real-time multiplayer implementation of Tic-Tac-Toe featuring WebSockets, Room-based matchmaking, and an unbeatable Minimax AI. 
  </p>
  <p align="center">
    <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" /></a>
    <a href="https://expressjs.com/"><img src="https://img.shields.io/badge/Express.js-404D59?style=for-the-badge" alt="Express" /></a>
    <a href="https://socket.io/"><img src="https://img.shields.io/badge/Socket.io-010101?style=for-the-badge&logo=socketdotio&logoColor=white" alt="Socket.io" /></a>
    <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript"><img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" /></a>
  </p>
</div>

---

## 👨‍💻 About The Project

This project was developed not just to recreate a classic game, but to tackle the complex technical challenges of **state synchronization**, **real-time bi-directional communication**, and **algorithmic game theory**. 

Whether it's managing concurrent socket connections, handling unpredictable user disconnects across different room states, or computing perfect game trees in milliseconds, this application serves as a comprehensive showcase of modern JavaScript backend capabilities.

## 🚀 Key Technical Achievements

### 1. Real-Time Distributed State Synchronization (Socket.IO)
- **Room-Based Matchmaking:** Engineered a robust lobby system using 6-character hashed room codes. The server dynamically allocates incoming connections into localized namespaces.
- **Role Delegation:** Automatically scales from 1v1 play to an unlimited **Spectator Mode**. The server evaluates the player array state upon connection and dynamically shifts any `n > 2` client into a read-only spectator view to protect the active game state.
- **State Integrity:** Game logic is strictly decoupled and maintained entirely server-side to prevent client-side desyncs, tampering, or cheating.

### 2. Algorithmic Game Theory (Minimax AI)
- Built a recursive **Minimax Algorithm** to simulate the optimal CPU opponent. 
- The AI evaluates the entire state space of the board (up to $9!$ possibilities), mathematically proving the best possible path to maximize its utility (win) or minimize loss (draw).
- **Difficulty Scaling:** To prioritize User Experience, the AI logic was intentionally modified into a "stochastic model". By injecting a 20% randomized sub-optimal route evaluation early in the decision tree, the AI replicates authentic human oversight—keeping the game extremely difficult but mathematically winnable.

### 3. Responsive UI/UX Architecture
- **Vanilla DOM API:** Eschewed heavy frontend frameworks like React to demonstrate a deep understanding of standard DOM manipulation, event delegation, and lightweight client footprints.
- **Neon Arcade Aesthetic:** Built a highly polished, responsive custom SCSS/CSS grid layout using `glassmorphism`, dynamic `CSS variable` state-switching, and `@keyframes` for real-time visual feedback upon socket emission.

## 🎥 Core Features

- ⚡ **Instant Multiplayer:** No polling—utilizes pure WebSockets for `O(ms)` latency gameplay.
- 🤖 **Adaptive Bot Interface:** Start an instantiated room against the AI when offline or without a partner.
- 💬 **Live Battle Chat:** Bi-directional messaging layer built into the namespace so spectators and players can interact.
- 🛡️ **Session Memory:** Active score hoarding and synchronized "Rematch Voting" ensures seamless gameplay loops without dropped logic.

## 🛠️ Installation & Usage

**Prerequisites:** [Node.js](https://nodejs.org/) installed on your machine.

```bash
# 1. Clone the repository
git clone https://github.com/CS-StudentShan/tic-tac-toe.git

# 2. Navigate to project root
cd tic-tac-toe

# 3. Install dependencies
npm install

# 4. Start the Express server
npm start
```
*Application runs on http://localhost:3000*

## 💭 Reflection & Future Scope
Building this application highlighted the intricacies of connection lifeguarding (managing `socket.on('disconnect')` hooks gracefully so a dropped user doesn't crash a live lobby state). For future iterations, I plan on migrating the volatile server RAM memory state into an in-memory datastore like **Redis** for horizontal scaling across cloud nodes for enterprise-level durability.
