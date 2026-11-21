# Agrou Werewolf Backend Engine & Socket Interface

This document specifies the authoritative backend architecture, state machine, REST APIs, and Socket.IO events for the 3D Agrou Werewolf game.

---

## 1. Architecture Overview

- **Server Root**: `server/index.js` (Express + Socket.IO on port 3000)
- **Game Engine**: `server/src/game/GameEngine.js` (authoritative state machine, timer ticks, night action resolution, cascade lover deaths, hunter revenge)
- **Role System**: `server/src/game/RoleSystem.js` (7 roles: Villager, Werewolf, Seer, Witch, Guard, Hunter, Cupid)
- **Bot AI**: `server/src/game/BotAI.js` (realistic bot decision-making, coordinated wolf voting, tactical witch potions, human delays, simulated discussion banter)
- **Room Manager**: `server/src/game/RoomManager.js` (room code generation, host controls, bot addition/removal, player reconnects)
- **Socket Handler**: `server/src/socket/socketHandler.js` (real-time bi-directional events, channel-filtered chat)

---

## 2. Game Phases & State Machine Flow

```mermaid
flowchart TD
    LOBBY["LOBBY (Waiting for 4+ players/bots)"] --> NIGHT_START["NIGHT_START (Atmosphere & setup)"]
    NIGHT_START --> CUPID["CUPID (Night 1 only)"]
    CUPID --> GUARD["GUARD (Night protection)"]
    GUARD --> SEER["SEER (Inspect identity)"]
    SEER --> WEREWOLF["WEREWOLF (Pack vote)"]
    WEREWOLF --> WITCH["WITCH (Heal & Poison)"]
    WITCH --> DAY_ANNOUNCEMENT["DAY_ANNOUNCEMENT (Dawn break & casualties)"]
    DAY_ANNOUNCEMENT -->|Hunter killed at night| HUNTER_NIGHT["HUNTER_REVENGE (Revenge shot)"]
    DAY_ANNOUNCEMENT -->|No Hunter revenge| DISCUSSION["DISCUSSION (Campfire debate & chat)"]
    HUNTER_NIGHT --> DISCUSSION
    DISCUSSION --> VOTING["VOTING (Live votes & vote pointers)"]
    VOTING --> EXECUTION["EXECUTION (Gallows verdict & lover heartbreak)"]
    EXECUTION -->|Hunter executed| HUNTER_DAY["HUNTER_REVENGE (Revenge shot)"]
    EXECUTION -->|Check Win: Over| GAME_OVER["GAME_OVER (Winner reveal & roles)"]
    EXECUTION -->|Check Win: Not over| NIGHT_START
    HUNTER_DAY -->|Check Win: Over| GAME_OVER
    HUNTER_DAY -->|Check Win: Not over| NIGHT_START
    GAME_OVER -->|Restart| LOBBY
```

---

## 3. REST API Endpoints

- `GET /api/health`
  - Response: `{ status: "ok", uptime: number, timestamp: number, activeRooms: number }`
- `GET /api/roles`
  - Response: `{ roles: RoleDefinition[] }`
- `GET /api/rooms`
  - Response: `{ rooms: RoomSummary[] }`
- `POST /api/rooms`
  - Body: `{ hostName?: string, avatar?: string, roomName?: string, settings?: object }`
  - Response: `{ success: true, room: RoomSummary }`

---

## 4. Socket.IO Events Reference

### A. Client -> Server Events

| Event | Payload | Description |
|---|---|---|
| `room:create` | `{ hostName, avatar, roomName, settings }` | Creates new room, joins socket, returns `{ success, roomId, player, room }` |
| `room:join` | `{ roomId, playerName, avatar, playerId? }` | Joins existing room, returns `{ success, roomId, player, room, gameState }` |
| `room:addBot` | `{ customName? }` | Host adds AI bot to fill lobby |
| `room:removeBot` | `{ botId }` | Host removes bot from lobby |
| `room:updateSettings` | `{ settings }` | Modifies turn timers / role counts |
| `room:start` | `(none)` | Host starts match (min 4 players) |
| `game:restart` | `(none)` | Host restarts match back to lobby |
| `chat:send` | `{ message, channel: 'all' \| 'werewolf' }` | Sends chat message |
| `action:cupid` | `{ targetIds: [id1, id2] }` | Cupid binds two lovers (Night 1) |
| `action:guard` | `{ targetId }` | Guard protects target (cannot repeat consecutive nights) |
| `action:seer` | `{ targetId }` | Seer inspects target identity |
| `action:werewolfVote` | `{ targetId }` | Werewolf votes for victim |
| `action:witch` | `{ heal: boolean, poisonTargetId: string \| null }` | Witch uses heal or poison potion |
| `action:hunter` | `{ targetId }` | Hunter revenge shot upon death |
| `vote:cast` | `{ targetId }` | Player casts daytime vote |
| `vote:skip` | `(none)` | Player skips voting |

---

### B. Server -> Client Broadcast & Direct Events

| Event | Scope | Payload | Description |
|---|---|---|---|
| `room:updated` | Room | `RoomSummary` | Updates player list, host, lobby settings |
| `room:error` | Sender | `{ message }` | Action rejection / validation error |
| `game:started` | Room | `{ state: PublicGameState }` | Match started |
| `game:roleAssigned` | Private | `{ playerId, role, team, description, viDescription }` | Informs player of their secret role |
| `game:privateUpdate` | Private | `{ seerResult?, loverInfo?, packMembers?, witchNightVictim?, werewolfVotes? }` | Role-specific private updates |
| `game:phaseChange` | Room | `{ phase, duration, dayNumber, nightNumber, alivePlayers, message, state }` | Phase transitions |
| `game:tick` | Room | `{ phase, remaining }` | 1-second countdown clock |
| `game:dayAnnouncement`| Room | `{ deaths: [{ playerId, name, role, reason }], message }` | Dawn casualties |
| `game:voteUpdate` | Room | `{ votes: { voterId: targetId }, voteCounts: { targetId: count } }` | Live daytime voting progress |
| `game:executionResult`| Room | `{ executedPlayer, isTie, votesTally, loverDeaths }` | Daytime vote execution |
| `game:over` | Room | `{ winnerTeam, reason, players: [{ id, name, role, isWinner }] }` | Match outcome & role reveals |
| `chat:message` | Channel | `{ id, senderId, senderName, channel, message, timestamp, isBot, isSystem }` | Chat delivery |

---

## 5. Roles & Teams

1. **Villager (Dân Làng)** - Team: `VILLAGER`
   - Daytime reasoning & voting.
2. **Werewolf (Ma Sói)** - Team: `WEREWOLF`
   - Secret night werewolf channel & coordinated kill vote.
3. **Seer (Tiên Tri)** - Team: `VILLAGER`
   - Inspects 1 player per night to uncover their role.
4. **Witch (Phù Thủy)** - Team: `VILLAGER`
   - 1 single-use Heal potion, 1 single-use Poison potion.
5. **Guard (Bảo Vệ)** - Team: `VILLAGER`
   - Protects 1 player each night from wolves (cannot protect same target consecutive nights).
6. **Hunter (Thợ Săn)** - Team: `VILLAGER`
   - When eliminated by wolves or execution, takes down 1 player with a revenge shot.
7. **Cupid (Thần Tình Yêu)** - Team: `VILLAGER` (or `LOVERS`)
   - Links 2 players as Lovers on Night 1. If one dies, the other immediately dies of heartbreak. If Lovers are the last survivors, Lovers win!
