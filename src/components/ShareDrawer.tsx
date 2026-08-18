import React, { useState } from 'react';
import { X, Link2, Lock, Unlock, Copy, Check } from 'lucide-react';
import { copyToClipboard } from '../utils/exportHelpers';
import toast from 'react-hot-toast';

interface ShareDrawerProps {
  shareURL: string;
  onCopyLink: () => void;
  onCopyLocked: () => void;
  onClose: () => void;
  modelName: string;
}

export const ShareDrawer: React.FC<ShareDrawerProps> = ({
  shareURL,
  onCopyLink,
  onCopyLocked,
  onClose,
  modelName,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(shareURL);
    if (ok) {
      setCopied(true);
      toast.success('Share link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div
        className="relative w-full max-w-lg mx-4 border border-white/10"
        style={{ backgroundColor: '#0a0b0d' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center border border-cyan-400/30">
              <Link2 size={16} className="text-cyan-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Share Model State</h2>
              <p className="text-[10px] font-mono text-white/40 mt-0.5">{modelName}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/30 hover:text-white/60 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="px-5 py-5 space-y-5">
          {/* URL Display */}
          <div>
            <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2 block">
              Shareable Link
            </label>
            <div className="flex items-stretch border border-white/10">
              <div className="flex-1 px-3 py-2.5 bg-white/[0.02] font-mono text-[10px] text-white/50 overflow-hidden overflow-ellipsis whitespace-nowrap">
                {shareURL.length > 80 ? shareURL.slice(0, 80) + '...' : shareURL}
              </div>
              <button
                onClick={handleCopy}
                className="px-4 flex items-center gap-1.5 border-l border-white/10 font-mono text-[10px] uppercase tracking-wider transition-all"
                style={{
                  color: copied ? '#10b981' : '#06b6d4',
                  background: copied ? 'rgba(16,185,129,0.05)' : 'transparent',
                }}
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Options */}
          <div className="space-y-3">
            <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block">
              Link Options
            </label>

            <button
              onClick={onCopyLink}
              className="w-full flex items-center gap-3 px-4 py-3 border border-white/5 hover:border-white/15 transition-colors text-left"
            >
              <Unlock size={14} className="text-cyan-400 flex-shrink-0" />
              <div>
                <div className="font-mono text-[10px] text-white/70 uppercase tracking-wider">Copy Link (Live)</div>
                <div className="text-[9px] text-white/30 mt-0.5">Recipient sees current market data at time of opening</div>
              </div>
            </button>

            <button
              onClick={onCopyLocked}
              className="w-full flex items-center gap-3 px-4 py-3 border border-white/5 hover:border-white/15 transition-colors text-left"
            >
              <Lock size={14} className="text-amber-400 flex-shrink-0" />
              <div>
                <div className="font-mono text-[10px] text-white/70 uppercase tracking-wider">Copy Link (Locked Snapshot)</div>
                <div className="text-[9px] text-white/30 mt-0.5">Locks current parameters and market data into the URL</div>
              </div>
            </button>
          </div>

          {/* Security Note */}
          <div className="border border-white/5 p-3">
            <div className="font-mono text-[9px] text-white/30 leading-relaxed">
              <span className="text-white/50">Security:</span> Shared URLs contain only model parameters and chart state.
              No authentication tokens, API keys, or private account data are included.
              All encoding is performed client-side using LZ-string compression.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3 border-t border-white/5">
          <button
            onClick={onClose}
            className="px-4 py-1.5 font-mono text-[10px] text-white/40 uppercase tracking-wider border border-white/5 hover:border-white/15 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
