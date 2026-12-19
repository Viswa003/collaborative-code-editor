import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { CheckIcon, CopyIcon, ShieldIcon } from '../common/Icons';

export function InviteModal({ room, isHost, onClose }) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);

  const inviteUrl = `${window.location.origin}/room/${room?.roomId}`;
  const passcodeLine = isHost && room?.passcode ? `\nPasscode: ${room.passcode}` : '';
  const fullInviteText = `Join my CoCoEd coding room: "${room?.name}"\nLink: ${inviteUrl}\nRoom Code: ${room?.roomId}${passcodeLine}`;

  const copy = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      title="Invite collaborators"
      subtitle={`Share this invite to collaborate in "${room?.name}".`}
      onClose={onClose}
      footer={
        <>
          <button
            className="btn btn-secondary"
            onClick={() => copy(fullInviteText, setCopiedFull)}
          >
            {copiedFull ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
            {copiedFull ? 'Invitation Copied!' : 'Copy Full Invitation'}
          </button>
          <button className="btn btn-primary" onClick={onClose}>Done</button>
        </>
      }
    >
      <label className="label">Room Code</label>
      <div className="invite-box">
        <div className="invite-code-big">{room?.roomId}</div>
        <button
          className="btn btn-secondary"
          onClick={() => copy(room?.roomId || '', setCopiedCode)}
        >
          {copiedCode ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
          {copiedCode ? 'Copied' : 'Copy'}
        </button>
      </div>

      {isHost && room?.passcode && (
        <>
          <label className="label">Room Passcode</label>
          <div className="invite-box">
            <input className="input mono" readOnly value={room.passcode} />
          </div>
        </>
      )}

      <label className="label">Direct Invite Link</label>
      <div className="invite-box" style={{ marginBottom: room?.waitingRoomEnabled ? 12 : 0 }}>
        <input className="input mono" readOnly value={inviteUrl} style={{ fontSize: 12.5 }} />
        <button className="btn btn-secondary" onClick={() => copy(inviteUrl, setCopiedUrl)}>
          {copiedUrl ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
          {copiedUrl ? 'Copied' : 'Copy'}
        </button>
      </div>

      {room?.waitingRoomEnabled && (
        <div className="invite-note">
          <ShieldIcon size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span>Waiting Room is enabled. You will be asked to admit new guests when they join.</span>
        </div>
      )}
    </Modal>
  );
}
