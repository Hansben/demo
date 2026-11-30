import { Check, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { IMAGE_WALLPAPER_PRESETS, SOLID_WALLPAPER_PRESETS } from '../constants/defaults';
import type { ThemeTone, WallpaperConfig } from '../types/workspace';
import { compressImageToDataUrl, inferThemeToneFromHex } from '../utils/storage';

interface WallpaperDrawerProps {
  open: boolean;
  wallpaper: WallpaperConfig;
  storageError: string | null;
  onClose: () => void;
  onChangeWallpaper: (next: WallpaperConfig) => void;
}

export function WallpaperDrawer({
  open,
  wallpaper,
  storageError,
  onClose,
  onChangeWallpaper,
}: WallpaperDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setIsProcessing(true);
    try {
      const compressedDataUrl = await compressImageToDataUrl(file);
      onChangeWallpaper({
        mode: 'custom',
        value: compressedDataUrl,
        scrimOpacity: 25,
        themeTone: 'dark',
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : '图片处理失败');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="壁纸与外观设置"
        className="relative w-full max-w-md bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 h-full flex flex-col z-10"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
              壁纸与对比度
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              切换纯色留白、极简摄影或上传本地壁纸
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭壁纸设置面板"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto subtle-scroll p-6 space-y-6">
          {(uploadError || storageError) && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {uploadError || storageError}
            </div>
          )}

          {/* Solid colors */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                纯净留白画布
              </h3>
              <label className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer">
                <span>自定义颜色</span>
                <input
                  type="color"
                  value={wallpaper.mode === 'solid' ? wallpaper.value : '#FAFAFA'}
                  onChange={(e) => {
                    const hex = e.target.value;
                    onChangeWallpaper({
                      mode: 'solid',
                      value: hex,
                      scrimOpacity: 0,
                      themeTone: inferThemeToneFromHex(hex),
                    });
                  }}
                  className="w-5 h-5 rounded border border-zinc-300 dark:border-zinc-700 cursor-pointer bg-transparent p-0"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {SOLID_WALLPAPER_PRESETS.map((preset) => {
                const isSelected =
                  wallpaper.mode === 'solid' &&
                  wallpaper.value.toLowerCase() === preset.color.toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChangeWallpaper({
                        mode: 'solid',
                        value: preset.color,
                        scrimOpacity: 0,
                        themeTone: preset.themeTone,
                      })
                    }
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-zinc-950 dark:border-zinc-100 ring-1 ring-zinc-950 dark:ring-zinc-100'
                        : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded border border-zinc-300/80 dark:border-zinc-700 shrink-0"
                        style={{ backgroundColor: preset.color }}
                      />
                      <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {preset.name}
                      </span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-zinc-950 dark:text-zinc-50 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Image Presets */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              精选极简壁纸
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {IMAGE_WALLPAPER_PRESETS.map((preset) => {
                const isSelected =
                  wallpaper.mode === 'preset' && wallpaper.value === preset.src;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChangeWallpaper({
                        mode: 'preset',
                        value: preset.src,
                        scrimOpacity: preset.defaultScrim,
                        themeTone: preset.defaultThemeTone,
                      })
                    }
                    className={`group relative aspect-video rounded-lg overflow-hidden border text-left cursor-pointer ${
                      isSelected
                        ? 'border-zinc-950 dark:border-zinc-100 ring-2 ring-zinc-950 dark:ring-zinc-100'
                        : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
                    }`}
                  >
                    <img
                      src={preset.src}
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent flex items-end justify-between p-2">
                      <span className="text-xs font-medium text-white">{preset.name}</span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-white shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Local upload */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              本地图片上传
            </h3>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-950 dark:hover:border-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              <span>{isProcessing ? '正在处理图片...' : '选择本地图片作为壁纸'}</span>
            </button>
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
              图片将在浏览器本地自动压缩并保存，不会上传至任何服务器。
            </p>
          </section>

          {/* Theme & Scrim Controls */}
          <section className="space-y-4 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <div>
              <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                界面明暗模式
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900">
                {(['light', 'dark'] as ThemeTone[]).map((tone) => {
                  const active = wallpaper.themeTone === tone;
                  return (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => onChangeWallpaper({ ...wallpaper, themeTone: tone })}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      {tone === 'light' ? '高对比浅色' : '沉浸深色'}
                    </button>
                  );
                })}
              </div>
            </div>

            {wallpaper.mode !== 'solid' && (
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    壁纸遮罩浓度
                  </span>
                  <span className="font-mono-tabular text-zinc-500 dark:text-zinc-400">
                    {wallpaper.scrimOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={70}
                  step={5}
                  value={wallpaper.scrimOpacity}
                  onChange={(e) =>
                    onChangeWallpaper({
                      ...wallpaper,
                      scrimOpacity: Number(e.target.value),
                    })
                  }
                  aria-label="壁纸遮罩浓度"
                  className="w-full accent-zinc-950 dark:accent-zinc-100 cursor-pointer"
                />
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
