import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  Check,
  Copy,
  Crosshair,
  Eye,
  LogOut,
  Megaphone,
  QrCode,
  Send,
  Skull,
  Snowflake,
  Sparkles,
  Swords,
  Target,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  BossState,
  CargoType,
  MultiplayerClientState,
  PlowEmoteType,
  SNOW_PLOW_CHARACTERS,
  SnowPlowCharacterId,
} from '../types/multiplayer';

interface MultiplayerPlowPanelProps {
  isOpen: boolean;
  state: MultiplayerClientState;
  onClose: () => void;
  onConnect: (roomId: string, name: string, characterId: SnowPlowCharacterId) => void;
  onDisconnect: () => void;
  onChangeProfile: (name: string, characterId: SnowPlowCharacterId) => void;
  onToggleDriving: (enabled: boolean) => void;
  onToggleFollowSelf: (enabled: boolean) => void;
  onTogglePlowBlade: (active: boolean) => void;
  onSendEmote: (emote: PlowEmoteType) => void;
  onDustSnow: () => void;
  onFocusPlayer: (playerId: string) => void;
  onFocusBoss: () => void;
  onThrowCargoAtBoss: () => void;
  onSpawnBoss: () => void;
  onSendChat: (text: string) => void;
}

export const MultiplayerPlowPanel: React.FC<MultiplayerPlowPanelProps> = ({
  isOpen,
  state,
  onClose,
  onConnect,
  onDisconnect,
  onChangeProfile,
  onToggleDriving,
  onToggleFollowSelf,
  onTogglePlowBlade,
  onSendEmote,
  onDustSnow,
  onFocusPlayer,
  onFocusBoss,
  onThrowCargoAtBoss,
  onSpawnBoss,
  onSendChat,
}) => {
  const [activeTab, setActiveTab] = useState<'garage' | 'room' | 'chat'>(
    'garage',
  );
  const [roomInput, setRoomInput] = useState(state.roomId || 'meadow-1');
  const [nameInput, setNameInput] = useState(
    state.localPlayerName || 'Bác Tài Tuyết',
  );
  const [chatInput, setChatInput] = useState('');
  const [showQrBox, setShowQrBox] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  const shareRoomId = (
    (state.status === 'connected' ? state.roomId : roomInput) || 'meadow-1'
  )
    .trim()
    .toLowerCase();

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${encodeURIComponent(shareRoomId)}`
      : `/?room=${encodeURIComponent(shareRoomId)}`;

  useEffect(() => {
    if (state.roomId && state.status === 'connected') {
      setRoomInput(state.roomId);
    }
  }, [state.roomId, state.status]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 200,
      margin: 1,
      color: {
        dark: '#2b221b',
        light: '#fffaf2',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, shareUrl]);

  if (!isOpen) return null;

  const isConnected = state.status === 'connected';
  const isBusy =
    state.status === 'connecting' || state.status === 'reconnecting';
  const sortedPlayers = [...state.players].sort(
    (a, b) => b.snowCleared - a.snowCleared,
  );
  const activeSnowCount = state.snowNodes.filter((n) => n.active).length;

  const boss = state.boss;
  const bossHpPct = boss
    ? Math.max(0, Math.min(100, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)))
    : 0;

  const statusText =
    state.status === 'connected'
      ? `Phòng ${state.roomId} · ${state.players.length} người`
      : state.status === 'connecting'
        ? 'Đang kết nối máy chủ...'
        : state.status === 'reconnecting'
          ? 'Đang kết nối lại...'
          : 'Chưa vào phòng';

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConnect(roomInput, nameInput, state.localCharacterId);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <aside
      aria-label="Nhân vật game đa người chơi Cozy Snow Plow"
      className="fixed left-3 right-3 bottom-[74px] md:bottom-auto md:left-auto md:top-4 md:right-20 z-30 md:w-[356px] max-h-[70vh] md:max-h-[calc(100vh-106px)] rounded-2xl bg-[#faf5ec]/95 border border-[#d8cbb6] text-[#382f27] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#e6dccb] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Snowflake className="w-4 h-4 text-[#2863a8] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-[#2b221b] truncate">
              Cozy Snow Plow · Multiplayer
            </h2>
            <p className="text-[10.5px] text-[#695b4c] font-mono-tabular truncate">
              {statusText}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowQrBox((prev) => !prev)}
            title="Hiện hoặc ẩn mã QR mời bạn chơi trên điện thoại"
            aria-label="Mã QR mời bạn"
            aria-pressed={showQrBox}
            className={`h-7 px-2 flex items-center gap-1 rounded-lg border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              showQrBox
                ? 'bg-[#e1ecf7] border-[#a4c2e3] text-[#264669]'
                : 'bg-[#f3ede2] border-[#d6c8b4] text-[#382f27] hover:bg-[#eae1d3]'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" />
            <span>QR</span>
          </button>

          {isConnected && (
            <button
              type="button"
              onClick={onDisconnect}
              title="Rời phòng đa người chơi"
              aria-label="Rời phòng"
              className="h-7 px-2 flex items-center gap-1 rounded-lg bg-[#f7dede] border border-[#dfa4a4] text-[#692626] hover:bg-[#f2cccc] text-[11px] font-medium whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3 h-3 shrink-0" />
              <span>Rời</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Thu gọn bảng Cozy Snow Plow"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[#594d40] hover:bg-[#eae1d3] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-3.5 py-2 border-b border-[#e6dccb] bg-[#f4ede0] flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('garage')}
          className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'garage'
              ? 'bg-[#382f27] text-[#fcf8f0] shadow-xs'
              : 'bg-[#faf5ec] text-[#594d40] border border-[#e2d7c5] hover:bg-[#eae1d3]'
          }`}
        >
          Xe & Boss
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('room')}
          className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap font-mono-tabular cursor-pointer ${
            activeTab === 'room'
              ? 'bg-[#382f27] text-[#fcf8f0] shadow-xs'
              : 'bg-[#faf5ec] text-[#594d40] border border-[#e2d7c5] hover:bg-[#eae1d3]'
          }`}
        >
          Người chơi ({state.players.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap font-mono-tabular cursor-pointer ${
            activeTab === 'chat'
              ? 'bg-[#382f27] text-[#fcf8f0] shadow-xs'
              : 'bg-[#faf5ec] text-[#594d40] border border-[#e2d7c5] hover:bg-[#eae1d3]'
          }`}
        >
          Chat ({state.chat.length})
        </button>
      </div>

      {/* Content */}
      <div className="p-3.5 overflow-y-auto flex flex-col gap-3">
        {state.error && (
          <div className="p-2 rounded-lg bg-[#f7dede] border border-[#dfa4a4] text-[11px] text-[#692626]">
            {state.error}
          </div>
        )}

        {/* QR Code Share Card for Mobile Multiplayer Join */}
        {showQrBox && (
          <div className="p-2.5 rounded-xl bg-[#fffaf2] border border-[#dfd2be] flex items-center gap-3">
            <div className="w-[78px] h-[78px] rounded-lg border border-[#dfd2be] bg-[#fffaf2] p-1 shrink-0 flex items-center justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code vào phòng ${shareRoomId}`}
                  className="w-full h-full object-contain rounded"
                />
              ) : (
                <QrCode className="w-8 h-8 text-[#8c7d6b]" />
              )}
            </div>
            <div className="min-w-0 flex-1 flex flex-col gap-1">
              <div className="text-[11px] font-semibold text-[#2b221b]">
                Quét QR trên điện thoại để vào cùng phòng
              </div>
              <div className="text-[10px] font-mono-tabular text-[#695b4c] truncate bg-[#f3ede2] px-1.5 py-0.5 rounded border border-[#e2d7c5]">
                {shareUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="self-start h-6 px-2 rounded-lg bg-[#f3ede2] hover:bg-[#eae1d3] border border-[#d6c8b4] text-[10.5px] font-semibold text-[#2b221b] flex items-center gap-1 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3 h-3 text-[#2e5926]" />
                    <span className="text-[#2e5926]">Đã sao chép link</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Sao chép link phòng</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'garage' && (
          <>
            {/* Room Join / Profile Bar */}
            <form
              onSubmit={handleJoinSubmit}
              className="flex flex-col gap-2 p-2.5 rounded-xl bg-[#f3ede2] border border-[#e2d7c5]"
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#695b4c] mb-1">
                    Tên của bạn
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    maxLength={20}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNameInput(val);
                      if (isConnected) {
                        onChangeProfile(val, state.localCharacterId);
                      }
                    }}
                    placeholder="Bác Tài Tuyết"
                    className="w-full px-2 py-1.5 text-xs bg-[#fffdf9] border border-[#cbbba3] rounded-lg text-[#2b221b] focus:outline-none focus:ring-2 focus:ring-[#a6cfa0]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#695b4c] mb-1">
                    Mã phòng
                  </label>
                  <input
                    type="text"
                    value={roomInput}
                    maxLength={24}
                    onChange={(e) => setRoomInput(e.target.value)}
                    placeholder="meadow-1"
                    className="w-full px-2 py-1.5 text-xs font-mono-tabular bg-[#fffdf9] border border-[#cbbba3] rounded-lg text-[#2b221b] focus:outline-none focus:ring-2 focus:ring-[#a6cfa0]"
                  />
                </div>
              </div>

              {(!isConnected || roomInput.trim().toLowerCase() !== state.roomId) && (
                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full py-2 px-3 rounded-xl bg-[#382f27] hover:bg-[#4d4136] disabled:opacity-60 text-[#fcf8f0] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isBusy
                      ? 'Đang vào phòng...'
                      : isConnected
                        ? `Chuyển sang phòng ${roomInput || 'meadow-1'}`
                        : 'Vào phòng chơi cùng bạn'}
                  </span>
                </button>
              )}
            </form>

            {/* Frost Titan Boss Battle Card */}
            {isConnected && boss && (
              <div className="p-2.5 rounded-xl bg-[#eef4fb] border border-[#b8d0e8] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Skull
                      className={`w-4 h-4 shrink-0 ${
                        boss.phase === 'enraged'
                          ? 'text-[#b91c1c]'
                          : 'text-[#1d4ed8]'
                      }`}
                    />
                    <span className="text-xs font-semibold text-[#1e293b] truncate">
                      {boss.name}
                    </span>
                  </div>
                  <span className="text-[10.5px] font-mono-tabular font-semibold text-[#1e3a8a] shrink-0">
                    {boss.active ? `${boss.hp}/${boss.maxHp} HP` : 'Đã bị hạ!'}
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-[#dbeafe] overflow-hidden border border-[#93c5fd]">
                  <div
                    className={`h-full transition-all duration-200 ${
                      boss.phase === 'enraged' ? 'bg-[#dc2626]' : 'bg-[#2563eb]'
                    }`}
                    style={{ width: `${boss.active ? bossHpPct : 0}%` }}
                  />
                </div>

                <div className="text-[10.5px] text-[#334155] leading-snug">
                  {boss.active
                    ? 'Ủi tuyết (hoặc ủi cỏ & cây nếu không có tuyết) để tích cầu lớn sau lưng, rồi tông thẳng vào Boss hoặc nhấn F để ném cầu!'
                    : 'Boss sẽ hồi sinh sau vài giây, hoặc gọi Boss xuất hiện ngay:'}
                </div>

                <div className="flex items-center gap-1.5">
                  {boss.active ? (
                    <>
                      <button
                        type="button"
                        onClick={onFocusBoss}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-[#fffdf9] border border-[#b8d0e8] hover:bg-[#e1ecf7] text-[11px] font-semibold text-[#1e3a8a] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Target className="w-3.5 h-3.5 shrink-0" />
                        <span>Tìm Boss</span>
                      </button>
                      <button
                        type="button"
                        onClick={onThrowCargoAtBoss}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-[#f8fafc] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5 shrink-0" />
                        <span>Ném cầu ({state.localCargoMass}%)</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onSpawnBoss}
                      className="w-full py-1.5 px-2 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-[#f8fafc] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Skull className="w-3.5 h-3.5 shrink-0" />
                      <span>Triệu hồi Boss ngay</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 5 Character Skin Picker */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#594d40]">
                  Chọn nhân vật xe ủi tuyết
                </span>
                <span className="text-[10.5px] text-[#7a6b5a] font-mono-tabular">
                  {activeSnowCount} đống tuyết
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {SNOW_PLOW_CHARACTERS.map((char) => {
                  const selected = state.localCharacterId === char.id;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => {
                        onChangeProfile(nameInput, char.id);
                      }}
                      className={`p-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#e3eedc] border-[#8bbd7e]'
                          : 'bg-[#f3ede2] border-[#e2d7c5] hover:bg-[#eae1d3]'
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded-lg border border-black/15 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${char.bodyColor} 0%, ${char.bladeColor} 100%)`,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#2b221b] truncate">
                          {char.name}
                        </div>
                        <div className="text-[10.5px] text-[#695b4c] truncate">
                          {char.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Controls when Connected */}
            {isConnected && (
              <div className="flex flex-col gap-2 pt-1 border-t border-[#e6dccb]">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleDriving(!state.drivingEnabled)}
                    aria-pressed={state.drivingEnabled}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      state.drivingEnabled
                        ? 'bg-[#2e5926] text-[#f4fbf0] border-[#22421c]'
                        : 'bg-[#f3ede2] text-[#382f27] border-[#d6c8b4] hover:bg-[#eae1d3]'
                    }`}
                  >
                    <Car className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {state.drivingEnabled ? 'Đang lái (WASD)' : 'Bật lái WASD'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTogglePlowBlade(!state.localPlowActive)}
                    aria-pressed={state.localPlowActive}
                    title="Hạ hoặc nâng lưỡi ủi tuyết (Phím P)"
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      state.localPlowActive
                        ? 'bg-[#e1ecf7] text-[#264669] border-[#a4c2e3]'
                        : 'bg-[#f3ede2] text-[#594d40] border-[#d6c8b4] hover:bg-[#eae1d3]'
                    }`}
                  >
                    <Snowflake className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {state.localPlowActive ? 'Đang hạ lưỡi' : 'Nâng lưỡi'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFollowSelf(!state.followSelf)}
                    aria-pressed={state.followSelf}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      state.followSelf
                        ? 'bg-[#fdf2d0] text-[#665014] border-[#e5cc87]'
                        : 'bg-[#f3ede2] text-[#594d40] border-[#d6c8b4] hover:bg-[#eae1d3]'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5 shrink-0" />
                    <span>Camera theo xe</span>
                  </button>

                  <button
                    type="button"
                    onClick={onDustSnow}
                    title="Phủ tuyết mới lên hành tinh & tạo đống tuyết"
                    className="py-2 px-2.5 rounded-xl border bg-[#f3ede2] border-[#d6c8b4] text-[#264669] hover:bg-[#e1ecf7] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Rắc tuyết mới</span>
                  </button>
                </div>

                {/* Emotes */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSendEmote('wave')}
                    className="flex-1 py-1.5 px-2 rounded-lg bg-[#f3ede2] border border-[#e2d7c5] hover:bg-[#eae1d3] text-[11px] font-medium cursor-pointer"
                  >
                    👋 Vẫy tay
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendEmote('sparkle')}
                    className="flex-1 py-1.5 px-2 rounded-lg bg-[#f3ede2] border border-[#e2d7c5] hover:bg-[#eae1d3] text-[11px] font-medium cursor-pointer"
                  >
                    ✨ Tỏa sáng
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendEmote('honk')}
                    className="flex-1 py-1.5 px-2 rounded-lg bg-[#f3ede2] border border-[#e2d7c5] hover:bg-[#eae1d3] text-[11px] font-medium cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Megaphone className="w-3 h-3 shrink-0" />
                    <span>Bấm còi</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'room' && (
          <div className="flex flex-col gap-2">
            {sortedPlayers.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#f3ede2] border border-[#e2d7c5] text-center text-xs text-[#594d40]">
                Hãy kết nối phòng để thấy người chơi khác cùng lái xe ủi tuyết
                trên hành tinh.
              </div>
            ) : (
              sortedPlayers.map((p, idx) => {
                const charDef =
                  SNOW_PLOW_CHARACTERS.find((c) => c.id === p.characterId) ??
                  SNOW_PLOW_CHARACTERS[0];
                const isSelf = p.id === state.selfId;
                return (
                  <div
                    key={p.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                      isSelf
                        ? 'bg-[#e3eedc] border-[#8bbd7e]'
                        : 'bg-[#f3ede2] border-[#e2d7c5]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-4 text-[11px] font-semibold font-mono-tabular text-[#695b4c]">
                        #{idx + 1}
                      </span>
                      <span
                        className="w-5 h-5 rounded-md border border-black/15 shrink-0"
                        style={{ backgroundColor: charDef.bodyColor }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#2b221b] truncate">
                          {p.name}
                          {isSelf ? ' (Bạn)' : ''}
                        </div>
                        <div className="text-[10.5px] text-[#594d40] font-mono-tabular truncate">
                          {p.snowCleared}❄ · {p.bossKills ?? 0}🏆 Boss ·{' '}
                          {p.cargoType === 'grass' ? '🌿' : '⚪'}
                          {Math.round(p.cargoMass ?? 0)}%
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onFocusPlayer(p.id)}
                      className="h-7 px-2 rounded-lg bg-[#faf5ec] border border-[#cbbba3] text-[11px] font-medium text-[#2b221b] hover:bg-[#eae1d3] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Eye className="w-3 h-3 shrink-0" />
                      <span>Xem</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="flex flex-col gap-2">
            <div className="h-44 overflow-y-auto flex flex-col gap-1.5 p-2 rounded-xl bg-[#f3ede2] border border-[#e2d7c5]">
              {state.chat.length === 0 ? (
                <p className="text-[11px] text-[#7a6b5a] text-center my-auto">
                  Chưa có tin nhắn. Gửi lời chào đến mọi người trong phòng!
                </p>
              ) : (
                state.chat.map((msg) => {
                  const charDef =
                    SNOW_PLOW_CHARACTERS.find((c) => c.id === msg.characterId) ??
                    SNOW_PLOW_CHARACTERS[0];
                  return (
                    <div key={msg.id} className="text-xs leading-snug">
                      <span
                        className="font-semibold mr-1.5"
                        style={{ color: charDef.bodyColor }}
                      >
                        {msg.playerName}:
                      </span>
                      <span className="text-[#2b221b]">{msg.text}</span>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
              <input
                type="text"
                value={chatInput}
                maxLength={140}
                disabled={!isConnected}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  isConnected ? 'Nhắn tin cùng phòng...' : 'Vào phòng để chat'
                }
                className="flex-1 px-2.5 py-1.5 text-xs bg-[#fffdf9] border border-[#cbbba3] rounded-lg text-[#2b221b] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#a6cfa0]"
              />
              <button
                type="submit"
                disabled={!isConnected || !chatInput.trim()}
                aria-label="Gửi tin nhắn"
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#382f27] text-[#fcf8f0] disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </aside>
  );
};

interface SnowPlowDrivingPadProps {
  visible: boolean;
  plowActive: boolean;
  selfScore: number;
  cargoMass: number;
  cargoType: CargoType;
  boss: BossState | null;
  onDriveInput: (forward: number, turn: number, boost: boolean) => void;
  onTogglePlow: () => void;
  onBoostEmote: () => void;
  onThrowAtBoss: () => void;
  onFocusBoss: () => void;
}

export const SnowPlowDrivingOverlay: React.FC<SnowPlowDrivingPadProps> = ({
  visible,
  plowActive,
  selfScore,
  cargoMass,
  cargoType,
  boss,
  onDriveInput,
  onTogglePlow,
  onBoostEmote,
  onThrowAtBoss,
  onFocusBoss,
}) => {
  if (!visible) return null;

  const btnCls =
    'w-9 h-9 flex items-center justify-center rounded-xl bg-[#faf5ec]/95 border border-[#d8cbb6] text-[#382f27] shadow-md active:scale-95 hover:bg-[#e8decb] cursor-pointer select-none touch-none';

  const isGrassCargo = cargoType === 'grass';
  const bossHpPct = boss
    ? Math.max(0, Math.min(100, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)))
    : 0;

  return (
    <div
      aria-label="Bảng điều khiển lái xe ủi tuyết"
      className="fixed bottom-[132px] md:bottom-4 left-3 md:left-4 z-20 flex items-end gap-2 max-w-[calc(100vw-24px)]"
    >
      <div className="grid grid-cols-3 gap-1 shrink-0">
        <div />
        <button
          type="button"
          aria-label="Tiến"
          onPointerDown={() => onDriveInput(1, 0, false)}
          onPointerUp={() => onDriveInput(0, 0, false)}
          onPointerLeave={() => onDriveInput(0, 0, false)}
          onPointerCancel={() => onDriveInput(0, 0, false)}
          className={btnCls}
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Rẽ trái"
          onPointerDown={() => onDriveInput(0.7, 1, false)}
          onPointerUp={() => onDriveInput(0, 0, false)}
          onPointerLeave={() => onDriveInput(0, 0, false)}
          onPointerCancel={() => onDriveInput(0, 0, false)}
          className={btnCls}
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Lùi"
          onPointerDown={() => onDriveInput(-1, 0, false)}
          onPointerUp={() => onDriveInput(0, 0, false)}
          onPointerLeave={() => onDriveInput(0, 0, false)}
          onPointerCancel={() => onDriveInput(0, 0, false)}
          className={btnCls}
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Rẽ phải"
          onPointerDown={() => onDriveInput(0.7, -1, false)}
          onPointerUp={() => onDriveInput(0, 0, false)}
          onPointerLeave={() => onDriveInput(0, 0, false)}
          onPointerCancel={() => onDriveInput(0, 0, false)}
          className={btnCls}
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col gap-1 min-w-0">
        {/* Boss mini HUD */}
        {boss && (
          <div className="px-2.5 py-1 rounded-lg bg-[#eef4fb]/95 border border-[#b8d0e8] text-[10.5px] font-mono-tabular text-[#1e3a8a] shadow-sm flex items-center gap-2">
            <Skull className="w-3.5 h-3.5 shrink-0 text-[#dc2626]" />
            <div className="flex-1 min-w-[78px]">
              <div className="flex items-center justify-between gap-2 leading-none mb-0.5">
                <span className="font-semibold truncate">Boss</span>
                <span>{boss.active ? `${boss.hp}/${boss.maxHp}` : 'Hồi sinh...'}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#dbeafe] overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    boss.phase === 'enraged' ? 'bg-[#dc2626]' : 'bg-[#2563eb]'
                  }`}
                  style={{ width: `${boss.active ? bossHpPct : 0}%` }}
                />
              </div>
            </div>
            {boss.active && (
              <button
                type="button"
                onClick={onFocusBoss}
                title="Xoay camera tới Boss"
                aria-label="Tìm Boss"
                className="w-6 h-6 rounded-md bg-[#fffdf9] border border-[#b8d0e8] flex items-center justify-center hover:bg-[#dbeafe] cursor-pointer shrink-0"
              >
                <Target className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* Score & Growing Ball Behind Back HUD */}
        <div className="px-2.5 py-1 rounded-lg bg-[#faf5ec]/95 border border-[#d8cbb6] text-[11px] font-mono-tabular text-[#2b221b] shadow-sm flex items-center gap-2">
          <span>
            Điểm: <strong>{selfScore}❄</strong>
          </span>
          <span className="text-[#b8aa96]">|</span>
          <span className="flex items-center gap-1">
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15 inline-block shrink-0"
              style={{
                backgroundColor: isGrassCargo ? '#74b852' : '#f4fbff',
              }}
            />
            <span>
              {isGrassCargo ? 'Cỏ/Cây' : 'Cục tuyết'}: <strong>{cargoMass}%</strong>
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onPointerDown={() => onDriveInput(1, 0, true)}
            onPointerUp={() => onDriveInput(0, 0, false)}
            onPointerLeave={() => onDriveInput(0, 0, false)}
            onPointerCancel={() => onDriveInput(0, 0, false)}
            onClick={onBoostEmote}
            className="h-9 px-2.5 rounded-xl bg-[#fdf2d0]/95 border border-[#e5cc87] text-[#665014] text-xs font-semibold flex items-center gap-1 shadow-md cursor-pointer select-none touch-none"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>Tăng tốc</span>
          </button>
          <button
            type="button"
            onClick={onTogglePlow}
            className={`h-9 px-2.5 rounded-xl border text-xs font-semibold shadow-md cursor-pointer whitespace-nowrap ${
              plowActive
                ? 'bg-[#2e5926] text-[#f4fbf0] border-[#22421c]'
                : 'bg-[#faf5ec]/95 text-[#382f27] border-[#d8cbb6]'
            }`}
          >
            {plowActive ? 'Lưỡi: Hạ' : 'Lưỡi: Nâng'}
          </button>
          {boss?.active && (
            <button
              type="button"
              onClick={onThrowAtBoss}
              title="Ném cục tuyết/cỏ sau lưng vào Boss (Phím F)"
              className="h-9 px-2.5 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] border border-[#1e40af] text-[#f8fafc] text-xs font-semibold flex items-center gap-1 shadow-md cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-3.5 h-3.5 shrink-0" />
              <span>Ném Boss (F)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
