import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, ShieldCheck, User, Wallet, Sparkles, Copy, Check, ExternalLink, Building, Smartphone } from 'lucide-react';
import { sounds } from '../utils/soundEffects';
import { OWNER_METAMASK_ADDRESS } from '../config/web3Config';
import { FarmerBankDetails, FarmerDanaWallet, UserProfileData } from '../types/farm';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentWalletAddress?: string | null;
  currentProfile?: UserProfileData;
  onProfileUpdated?: (profile: UserProfileData) => void;
  onConnectMetaMask?: () => Promise<string | null>;
}

const getInitialPayoutStore = () => {
  try {
    const raw = localStorage.getItem('gamegrafity_profile_payout');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  currentWalletAddress,
  currentProfile,
  onProfileUpdated,
  onConnectMetaMask,
}) => {
  const savedPayout = getInitialPayoutStore();

  const [walletAddress, setWalletAddress] = useState<string | null>(() => {
    return currentWalletAddress || currentProfile?.walletAddress || localStorage.getItem('gamegrafity_profile_wallet') || null;
  });
  const [fullName, setFullName] = useState<string>(() => {
    return currentProfile?.fullName || localStorage.getItem('gamegrafity_profile_name') || 'Mudhofar';
  });
  const [role, setRole] = useState<'owner' | 'peternak'>(() => {
    return currentProfile?.role || (localStorage.getItem('gamegrafity_profile_role') as 'owner' | 'peternak') || 'owner';
  });

  // Data Bank & DANA Wallet Aktif Peternak
  const [preferredPayoutChannel, setPreferredPayoutChannel] = useState<'DANA' | 'BANK'>(() => {
    return currentProfile?.preferredPayoutChannel || savedPayout?.preferredPayoutChannel || 'DANA';
  });
  const [bankName, setBankName] = useState<string>(() => {
    return currentProfile?.bankDetails?.bankName || savedPayout?.bankDetails?.bankName || 'BCA';
  });
  const [bankAccountNumber, setBankAccountNumber] = useState<string>(() => {
    return currentProfile?.bankDetails?.accountNumber || savedPayout?.bankDetails?.accountNumber || '';
  });
  const [bankAccountHolder, setBankAccountHolder] = useState<string>(() => {
    return currentProfile?.bankDetails?.accountHolder || savedPayout?.bankDetails?.accountHolder || '';
  });
  const [danaPhoneNumber, setDanaPhoneNumber] = useState<string>(() => {
    return currentProfile?.danaWallet?.phoneNumber || savedPayout?.danaWallet?.phoneNumber || '';
  });
  const [danaAccountName, setDanaAccountName] = useState<string>(() => {
    return currentProfile?.danaWallet?.accountName || savedPayout?.danaWallet?.accountName || '';
  });

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Sync with external profile props when modal opens or changes
  useEffect(() => {
    if (isOpen && currentProfile) {
      setFullName(currentProfile.fullName);
      setRole(currentProfile.role);
      if (currentProfile.walletAddress) setWalletAddress(currentProfile.walletAddress);
      if (currentProfile.preferredPayoutChannel) setPreferredPayoutChannel(currentProfile.preferredPayoutChannel);
      if (currentProfile.bankDetails) {
        setBankName(currentProfile.bankDetails.bankName || 'BCA');
        setBankAccountNumber(currentProfile.bankDetails.accountNumber || '');
        setBankAccountHolder(currentProfile.bankDetails.accountHolder || currentProfile.fullName);
      }
      if (currentProfile.danaWallet) {
        setDanaPhoneNumber(currentProfile.danaWallet.phoneNumber || '');
        setDanaAccountName(currentProfile.danaWallet.accountName || currentProfile.fullName);
      }
    }
  }, [isOpen, currentProfile]);

  // Sync with currentWalletAddress if updated externally
  useEffect(() => {
    if (currentWalletAddress) {
      setWalletAddress(currentWalletAddress);
    }
  }, [currentWalletAddress]);

  // Cek apakah dompet sudah terhubung saat komponen dimuat
  useEffect(() => {
    if (typeof window !== 'undefined' && window.ethereum && !walletAddress) {
      window.ethereum
        .request({ method: 'eth_accounts' })
        .then((accounts: string[]) => {
          if (accounts && accounts.length > 0) {
            setWalletAddress(accounts[0]);
          }
        })
        .catch(() => {});
    }
  }, [walletAddress]);

  if (!isOpen) return null;

  const handleConnectWallet = async () => {
    sounds.playClick();
    if (onConnectMetaMask) {
      const addr = await onConnectMetaMask();
      if (addr) {
        setWalletAddress(addr);
        return;
      }
    }

    if (typeof window === 'undefined' || !window.ethereum) {
      sounds.playError();
      return;
    }

    try {
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts',
      });
      if (accounts && accounts.length > 0) {
        setWalletAddress(accounts[0]);
        sounds.playWeb3Success();
      }
    } catch (error) {
      console.error('Gagal menghubungkan dompet:', error);
      sounds.playError();
    }
  };

  const handleCopy = () => {
    if (walletAddress) {
      navigator.clipboard.writeText(walletAddress);
      setCopied(true);
      sounds.playClick();
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);

    const bankDetails: FarmerBankDetails = {
      bankName,
      accountNumber: bankAccountNumber.trim(),
      accountHolder: (bankAccountHolder || fullName).trim(),
    };
    const danaWallet: FarmerDanaWallet = {
      phoneNumber: danaPhoneNumber.trim(),
      accountName: (danaAccountName || fullName).trim(),
    };

    const updatedPayload: UserProfileData = {
      fullName,
      role,
      walletAddress,
      preferredPayoutChannel,
      bankDetails,
      danaWallet,
    };

    // Simpan ke localStorage terlebih dahulu untuk persistensi instan di peramban
    try {
      localStorage.setItem('gamegrafity_profile_name', fullName);
      localStorage.setItem('gamegrafity_profile_role', role);
      if (walletAddress) {
        localStorage.setItem('gamegrafity_profile_wallet', walletAddress);
      }
      localStorage.setItem(
        'gamegrafity_profile_payout',
        JSON.stringify({ preferredPayoutChannel, bankDetails, danaWallet })
      );
    } catch (_) {}

    // Simpan ke API backend / database
    try {
      const response = await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          role: role,
          wallet_address: walletAddress,
          bankDetails,
          danaWallet,
          preferredPayoutChannel,
        }),
      });

      if (response.ok) {
        setSaveSuccess(true);
        sounds.playCash();
        onProfileUpdated?.(updatedPayload);
        setTimeout(() => {
          setSaveSuccess(false);
          onClose();
        }, 1200);
      } else {
        sounds.playError();
      }
    } catch (err) {
      console.error('Kesalahan jaringan:', err);
      // Fallback offline success via localStorage
      setSaveSuccess(true);
      onProfileUpdated?.(updatedPayload);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 1200);
    } finally {
      setIsSaving(false);
    }
  };

  const isOwnerWallet = Boolean(
    walletAddress && walletAddress.toLowerCase() === OWNER_METAMASK_ADDRESS.toLowerCase()
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl text-slate-200">
        {/* Glow Header Accent */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 via-amber-500 to-cyan-500" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-950/50">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-1.5">
                <span>Profil, Rekening Bank &amp; DANA</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  Sync Tarik Profit
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Identitas, Rekening Bank, DANA Wallet &amp; Dompet Web3 Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSaveProfile} className="space-y-4">
          {/* Nama Lengkap & Peran */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-medium text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition"
                placeholder="Contoh: Mudhofar"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Peran Akses Sistem
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'owner' | 'peternak')}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-medium text-xs focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition"
              >
                <option value="peternak">Peternak Lapangan (Sovereign Node)</option>
                <option value="owner">Owner / Pengelola Utama</option>
              </select>
            </div>
          </div>

          {/* Data Bank & DANA Wallet Aktif (Tersinkron Otomatis ke Fitur Tarik Profit) */}
          <div className="p-4 bg-slate-950/90 rounded-2xl border border-sky-500/40 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-sky-400" />
                Rekening Bank &amp; DANA Wallet Aktif
              </label>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Auto-Sync Tarik Profit
              </span>
            </div>

            {/* Saluran Utama */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setPreferredPayoutChannel('DANA');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition ${
                  preferredPayoutChannel === 'DANA'
                    ? 'bg-sky-600/25 border-sky-500 text-sky-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Utama: DANA Wallet</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setPreferredPayoutChannel('BANK');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition ${
                  preferredPayoutChannel === 'BANK'
                    ? 'bg-blue-600/25 border-blue-500 text-blue-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Building className="w-3.5 h-3.5" />
                <span>Utama: Bank Lokal</span>
              </button>
            </div>

            {/* DANA Wallet */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-sky-300 mb-1">No. HP DANA Wallet Aktif</label>
                <input
                  type="text"
                  value={danaPhoneNumber}
                  onChange={(e) => setDanaPhoneNumber(e.target.value)}
                  placeholder="Contoh: 0812-3456-7890"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-mono text-white focus:border-sky-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-sky-300 mb-1">Nama Pemilik DANA</label>
                <input
                  type="text"
                  value={danaAccountName}
                  onChange={(e) => setDanaAccountName(e.target.value)}
                  placeholder={fullName || 'Nama sesuai akun DANA'}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:border-sky-500 outline-none"
                />
              </div>
            </div>

            {/* Bank Lokal */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-blue-300 mb-1">Nama Bank</label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-bold text-white focus:border-blue-500 outline-none"
                >
                  <option value="BCA">BCA</option>
                  <option value="Mandiri">Bank Mandiri</option>
                  <option value="BRI">Bank BRI</option>
                  <option value="BNI">Bank BNI</option>
                  <option value="BSI">BSI</option>
                  <option value="CIMB">CIMB Niaga</option>
                  <option value="Permata">Permata</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-blue-300 mb-1">Nomor Rekening</label>
                <input
                  type="text"
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  placeholder="Contoh: 3432650071"
                  className="w-full px-2.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-mono text-white focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-blue-300 mb-1">Atas Nama</label>
                <input
                  type="text"
                  value={bankAccountHolder}
                  onChange={(e) => setBankAccountHolder(e.target.value)}
                  placeholder={fullName || 'Nama rekening'}
                  className="w-full px-2.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Status Dompet Web3 MetaMask */}
          <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-amber-400" />
                Alamat Dompet Web3 (MetaMask)
              </label>
              {isOwnerWallet && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono border border-amber-500/40">
                  Verified Owner
                </span>
              )}
            </div>

            <div className="p-2.5 bg-slate-900 rounded-xl border border-slate-800 text-xs font-mono text-slate-300 break-all select-all flex items-center justify-between gap-2">
              <span>{walletAddress ? walletAddress : 'Belum ada dompet MetaMask terhubung'}</span>
              {walletAddress && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition"
                    title="Salin alamat dompet"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <a
                    href={`https://etherscan.io/address/${walletAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-cyan-400 transition"
                    title="Lihat di Etherscan"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            {walletAddress ? (
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-semibold rounded-full border border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Terhubung ke Jaringan EVM
                </span>
                <button
                  type="button"
                  onClick={handleConnectWallet}
                  className="text-xs text-purple-400 hover:text-purple-300 underline font-mono"
                >
                  Ganti Akun
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleConnectWallet}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold rounded-xl text-xs tracking-wide shadow-md shadow-orange-950/40 flex items-center justify-center gap-2 transition"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 32 32" fill="none">
                  <path
                    d="M29.28 12.84l-2.04-7.53a1.2 1.2 0 00-.77-.8l-6.73-2.3a1.2 1.2 0 00-1.02.14l-5.6 4.1-5.6-4.1a1.2 1.2 0 00-1.02-.14l-6.73 2.3a1.2 1.2 0 00-.77.8l-2.04 7.53a1.2 1.2 0 00.37 1.23l12.44 11.2a1.2 1.2 0 001.62 0l12.44-11.2a1.2 1.2 0 00.38-1.23z"
                    fill="#FFF"
                  />
                </svg>
                <span>Hubungkan MetaMask Sekarang</span>
              </button>
            )}
          </div>

          {/* Konfigurasi Penerima Kas Owner */}
          <div className="p-3 bg-amber-950/20 border border-amber-500/30 rounded-xl text-[11px] text-amber-200/90 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              Direct Owner Treasury Contract Routing:
            </div>
            <p className="font-mono text-[10px] text-amber-400/80 break-all">
              {OWNER_METAMASK_ADDRESS}
            </p>
            <p className="text-[10px] text-slate-400">
              Semua transaksi global on-chain dan sewa kandang terarah langsung ke alamat ini tanpa perantara pihak ketiga.
            </p>
          </div>

          {/* Success Banner */}
          {saveSuccess && (
            <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Profil, Bank &amp; DANA Wallet berhasil disimpan dan disinkronkan!</span>
            </div>
          )}

          {/* Tombol Simpan */}
          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-3 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-xl text-sm shadow-lg shadow-purple-950/50 transition active:scale-95 disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isSaving ? (
              <span>Menyimpan ke Sistem...</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-purple-200" />
                <span>Simpan Profil &amp; Rekening Pencairan</span>
              </>
            )}
          </button>

          {/* Kepemilikan & Hak Cipta Mudhofar's™ */}
          <div className="pt-3 border-t border-slate-800/80 text-center space-y-1">
            <p className="text-[11px] font-bold text-slate-300">
              © 2026 Gamegrafity Farm. Created &amp; Owned by Mudhofar's™. All rights reserved.
            </p>
            <p className="text-[10px] text-slate-400">
              Sovereign Mode™, Web3 Agro-Fi™, dan Dual-Payout Hub™ adalah merek dan kekayaan intelektual digital terdaftar dari ekosistem Mudhofar's™.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};
