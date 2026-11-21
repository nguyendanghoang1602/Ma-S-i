# 🐺 Agrou 3D - Game Ma Sói Lửa Trại (Werewolf 3D)

Dự án game **Ma Sói 3D phong cách Agrou** hoàn chỉnh, hỗ trợ chơi nhiều người trực tuyến (Multiplayer) qua WebSockets hoặc chơi đơn / lấp đầy phòng với **Bot AI thông minh**.

---

## ✨ Điểm nổi bật & Tính năng (Agrou Features)

### 1. Không gian 3D Lửa Trại (Three.js WebGL)
- **Vòng lửa trại Agrou**: Lửa bập bùng với ánh sáng động đa tầng (PointLight flickering), hiệu ứng tàn tro đỏ rực và khói bốc lên trời đêm.
- **Rừng thông thần bí**: Khu rừng low-poly hơn 70 cây thông đung đưa theo gió, đá tảng, cỏ dại, 650 ngôi sao lấp lánh và bầu trời chuyển dịch mượt mà giữa Ngày/Đêm.
- **Mô hình nhân vật Low-poly**: Ngồi quanh khúc gỗ tròn, có hoạt ảnh thở nhàn rỗi, biểu cảm, đổi thành bia đá rêu phong khi tử vong và linh hồn lơ lửng.
- **Hiệu ứng Bỏ phiếu 3D**: Mũi tên ánh sáng bay hình parabol cắm thẳng vào người bị bỏ phiếu, vòng sóng năng lượng và vòng sáng dưới chân người đang phát biểu.
- **Camera Director**: Xoay quanh đống lửa bằng chuột/cảm ứng, tự động phóng to vào người chơi khi tới lượt biện hộ hoặc hành động.

### 2. Hệ thống Âm thanh Procedural (Web Audio API)
- 100% tự tạo bằng sóng âm toán học, không phụ thuộc file tải ngoài:
  - 🐺 **Tiếng sói hú** đêm trăng rằm (FM Frequency Modulation + âm vang hang động).
  - 🔥 **Tiếng củi lách tách** (Pink noise lọc thông dải + nổ ngẫu nhiên).
  - 🐓 **Tiếng gà gáy rạng đông** báo hiệu ngày mới.
  - ⏱️ **Tiếng đồng hồ đếm ngược** dồn dập kịch tính trong pha bỏ phiếu.
  - 🔔 **Chuông thiêu sống / chuông nhà thờ Gothic** rền vang khi có người bị xử tử.
  - 🔮 **Âm thanh kỹ năng**: Tiên tri soi bài, Phù thủy độc dược sủi bọt, Khiên bảo vệ va đập, Thợ săn bắn phát súng cuối cùng.

### 3. Hệ thống Vai trò & Luật chơi đầy đủ
- **Dân Làng (Villager)**: Thảo luận, quan sát và bỏ phiếu tìm ra bầy sói.
- **Ma Sói (Werewolf)**: Thức dậy trong đêm, kênh chat bí mật giữa bầy sói, đồng thuận chọn con mồi.
- **Tiên Tri (Seer)**: Soi danh tính thực sự của một người chơi mỗi đêm với hiệu ứng lật thẻ bài cổ tích.
- **Phù Thủy (Witch)**: Sở hữu 1 bình Cứu (cứu nạn nhân bị sói cắn) và 1 bình Độc (đầu độc 1 người bất kỳ).
- **Bảo Vệ (Guard)**: Chọn 1 người để bảo vệ khỏi nanh vuốt sói mỗi đêm (không bảo vệ 1 người 2 đêm liên tiếp).
- **Thợ Săn (Hunter)**: Khi bị chết (bị cắn hoặc bị treo cổ), được bắn 1 viên đạn trả thù kéo theo một người khác cùng chết.
- **Thần Tình Yêu (Cupid)**: Ghép đôi 2 người chơi vào đêm đầu tiên; nếu 1 trong 2 người chết, người kia sẽ chết theo vì đau lòng.

### 4. Bot AI Thông minh (Smart AI Bots)
- Chơi được ngay mà không cần chờ đủ người: nút **"Thêm Bot"** trong phòng chờ lấp đầy từ 6 đến 16 người chơi.
- Sói AI biết bàn bạc phối hợp cắn mục tiêu hiểm yếu, Tiên Tri AI biết ghi nhớ suy luận, Phù Thủy AI biết tính toán thời điểm dùng bình, Bảo Vệ AI biết đoán mục tiêu sói.
- Bot chat tiếng Việt tự nhiên trong các pha thảo luận ban ngày để nghi ngờ, biện minh và tranh luận.

---

## 🚀 Hướng dẫn Chạy Game

### Yêu cầu:
- Đã cài đặt **Node.js** (v16 trở lên).

### Khởi động Server:
Mở terminal tại thư mục gốc của dự án (`d:\Ma Sói`) và chạy:

```bash
# Khởi động máy chủ Socket.IO & Game
npm start
```

Máy chủ sẽ chạy tại:
👉 **`http://localhost:3000`**

Mở trình duyệt truy cập địa chỉ trên để vào sảnh chờ, tạo phòng, thêm Bot và bắt đầu trải nghiệm! Bạn cũng có thể mở nhiều tab hoặc mời bạn bè trong mạng LAN truy cập qua IP máy tính của bạn.

---

## 🧪 Kiểm thử Tích hợp (Verification Suites)

Toàn bộ hệ thống đã được kiểm thử tự động với 9 bộ test:
```bash
npm test
```
- ✅ **Unit - Role System**: Định nghĩa 7 vai trò, phân phối ngẫu nhiên, kiểm tra điều kiện thắng.
- ✅ **Unit - Bot AI Engine**: Trí tuệ nhân tạo của Sói, Tiên tri, Phù thủy, Thợ săn và chatbox.
- ✅ **Unit - Room Manager & Lobby**: Tạo/vào phòng, host migration, cấu hình luật chơi.
- ✅ **Unit - Game Engine State Machine**: Luồng chuyển đổi pha (Ngày/Đêm/Biện hộ/Bỏ phiếu/Xử tử/Tình nhân).
- ✅ **Integration - Game Simulations**: Mô phỏng tự động toàn bộ trận đấu 6-10 bots từ đầu đến khi kết thúc.
- ✅ **Integration - Server REST & Socket.IO APIs**: Test API `/api/health`, `/api/roles`, `/api/rooms`.
- ✅ **Client - Static Assets & 3D Three.js Campfire Experience**: Xác thực asset giao diện và Three.js scene.

---

## 📁 Cấu trúc Thư mục

```
d:\Ma Sói\
├── client/                     # Frontend 3D WebGL & HUD
│   ├── css/                    # Giao diện phong cách Agrou (style.css, animations.css)
│   ├── src/
│   │   ├── audio/              # SoundSynthesizer (Web Audio API procedural sound)
│   │   ├── network/            # GameClient (Socket.IO adapter)
│   │   ├── three/              # ThreeScene, Campfire, Environment, PlayerAvatar, VoteEffects
│   │   ├── ui/                 # BannerUI, PlayerListUI, ActionDialogsUI, ChatUI, LobbyUI, VictoryUI
│   │   └── main.js             # Client bootstrap
│   └── index.html              # Entry point HTML
├── server/                     # Backend Server Node.js
│   ├── src/
│   │   ├── game/               # GameEngine, RoleSystem, BotAI, RoomManager
│   │   ├── socket/             # Socket.IO Event Handlers
│   │   └── constants.js        # Hằng số pha & cấu hình game
│   ├── tests/                  # Backend unit tests
│   ├── API_AND_EVENTS.md       # Tài liệu đặc tả API & Socket Events
│   └── index.js                # Express & Socket.IO server bootstrap
├── tests/                      # Unified Test Suites & Automated Game Simulations
└── package.json                # Project configuration & npm scripts
```
