import React, { useState } from 'react';
import { Check, Lock, ShieldCheck, ShoppingBag, Tag } from 'lucide-react';
import { WEAPON_SKINS } from '../../shared/catalog';
import type { MarketListing, PlayerProfile } from '../../shared/types';

interface ShopMarketTabProps {
  profile: PlayerProfile;
  marketListings: MarketListing[];
  onBuySkin: (skinId: string) => void;
  onEquipSkin: (skinId: string) => void;
  onListSkinOnMarket: (skinId: string, price: number) => void;
  onEscrowBuy: (listingId: string) => void;
  onEscrowConfirm: (listingId: string) => void;
  onEscrowCancel: (listingId: string) => void;
}

export const ShopMarketTab: React.FC<ShopMarketTabProps> = ({
  profile,
  marketListings,
  onBuySkin,
  onEquipSkin,
  onListSkinOnMarket,
  onEscrowBuy,
  onEscrowConfirm,
  onEscrowCancel,
}) => {
  const [sellSkinId, setSellSkinId] = useState(profile.ownedSkins[0] ?? 'skin_standard');
  const [sellPrice, setSellPrice] = useState(650);

  return (
    <div className="space-y-6">
      {/* Shop & Inventory (12 Weapon Skins) */}
      <div className="bg-[#141923] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4 mb-4">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-100 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-amber-400" />
              <span>Silah Kaplama Mağazası &amp; Envanter ({WEAPON_SKINS.length} Kaplama)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Satın aldığınız ve kuşandığınız kaplamalar 3D oyun içi silahınızda anında görünür.
            </p>
          </div>
          <div className="font-mono-num text-sm font-bold text-amber-400 bg-[#0d1017] border border-slate-800 px-3.5 py-2 rounded-lg">
            Bakiye: {profile.credits} Kredi
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {WEAPON_SKINS.map((skin) => {
            const owned = profile.ownedSkins.includes(skin.id);
            const equipped = profile.equippedSkinId === skin.id;

            return (
              <div
                key={skin.id}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                  equipped
                    ? 'bg-[#1a2232] border-amber-500'
                    : 'bg-[#0d1017] border-slate-800'
                }`}
              >
                <div>
                  {/* Color Swatch Preview Bar */}
                  <div className="h-10 rounded-lg overflow-hidden flex border border-slate-700/60 mb-3">
                    <div className="flex-1" style={{ backgroundColor: skin.primaryColor }} />
                    <div className="w-1/4" style={{ backgroundColor: skin.secondaryColor }} />
                    <div className="w-4" style={{ backgroundColor: skin.accentColor }} />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-100">{skin.name}</h3>
                    <span className="text-xs text-slate-400">{skin.rarity}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{skin.description}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                  <span className="font-mono-num text-xs font-bold text-amber-400">
                    {skin.price === 0 ? 'Ücretsiz' : `${skin.price} Kredi`}
                  </span>

                  {equipped ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                      <Check className="w-3.5 h-3.5" />
                      <span>Kuşanıldı</span>
                    </span>
                  ) : owned ? (
                    <button
                      type="button"
                      onClick={() => onEquipSkin(skin.id)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 cursor-pointer"
                    >
                      Kuşan
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={profile.credits < skin.price}
                      onClick={() => onBuySkin(skin.id)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-xs font-bold text-slate-950 cursor-pointer"
                    >
                      Satın Al
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Player-to-Player Escrow Marketplace */}
      <div className="bg-[#141923] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>Oyuncular Arası Pazar Yeri (Güvenli Emanet / Escrow Sistemi)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Satın alma başlatıldığında kredi emanet kasasına kilitlenir; teslimat onaylandığında satıcıya aktarılır, iptalde alıcıya iade edilir.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Satılacak Kaplama"
              value={sellSkinId}
              onChange={(e) => setSellSkinId(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-xs text-slate-100"
            >
              {profile.ownedSkins
                .filter((id) => id !== 'skin_standard')
                .map((id) => {
                  const s = WEAPON_SKINS.find((w) => w.id === id);
                  return (
                    <option key={id} value={id}>
                      {s?.name ?? id}
                    </option>
                  );
                })}
            </select>
            <input
              type="number"
              aria-label="Satış Fiyatı"
              min={50}
              step={50}
              value={sellPrice}
              onChange={(e) => setSellPrice(Number(e.target.value))}
              className="w-24 px-2.5 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-xs font-mono-num text-slate-100"
            />
            <button
              type="button"
              disabled={profile.ownedSkins.filter((id) => id !== 'skin_standard').length === 0}
              onClick={() => onListSkinOnMarket(sellSkinId, sellPrice)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>İlana Koy</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {marketListings.map((item) => {
            const skin = WEAPON_SKINS.find((s) => s.id === item.skinId) ?? WEAPON_SKINS[0];
            return (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#0d1017] border border-slate-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-100">{skin.name}</span>
                    <span className="font-mono-num text-xs font-bold text-amber-400">
                      {item.price} Kredi
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Satıcı: {item.sellerName} · Durum:{' '}
                    <span
                      className={
                        item.status === 'satista'
                          ? 'text-sky-400'
                          : item.status === 'emanette'
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                      }
                    >
                      {item.status === 'satista'
                        ? 'Satışta'
                        : item.status === 'emanette'
                          ? `Emanette (${item.buyerName})`
                          : 'Tamamlandı'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                  {item.status === 'satista' && (
                    <button
                      type="button"
                      disabled={item.sellerName === profile.name || profile.credits < item.price}
                      onClick={() => onEscrowBuy(item.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-xs font-bold text-slate-950 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Emanet ile Satın Al</span>
                    </button>
                  )}

                  {item.status === 'emanette' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEscrowConfirm(item.id)}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        Teslimatı Onayla
                      </button>
                      <button
                        type="button"
                        onClick={() => onEscrowCancel(item.id)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
                      >
                        İptal / İade
                      </button>
                    </>
                  )}

                  {item.status === 'tamamlandi' && (
                    <span className="text-xs font-semibold text-emerald-400">
                      Emanet Güvenle Tamamlandı
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
