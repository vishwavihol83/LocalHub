'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ALLOWED_AVATAR_MIME_TYPES,
  DEFAULT_AVATAR_OPTIONS,
  MAX_AVATAR_BYTES,
} from '@/lib/avatars';
import type { AvatarPreference, AvatarType, UserProfile } from '@/lib/types';

interface AvatarPickerModalProps {
  isOpen: boolean;
  user: UserProfile;
  onClose: () => void;
  onUpdated: (user: UserProfile) => void;
}

export function AvatarPickerModal(props: AvatarPickerModalProps) {
  if (!props.isOpen) return null;
  return <AvatarPickerModalInner key={props.user.avatar_url} {...props} />;
}

function AvatarPickerModalInner({
  user,
  onClose,
  onUpdated,
}: AvatarPickerModalProps) {
  const [selectedPref, setSelectedPref] = useState<AvatarPreference>(
    user.avatar_preference || 'neutral'
  );
  const [mode, setMode] = useState<'presets' | 'crop'>('presets');
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1.15);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const imageRef = useRef<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const drawCropCanvas = useCallback(
    (targetCanvas: HTMLCanvasElement | null, outputSize = 260) => {
      if (!targetCanvas || !imageRef.current) return;
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;

      const img = imageRef.current;
      const w = outputSize;
      const h = outputSize;
      targetCanvas.width = w;
      targetCanvas.height = h;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#EEF4FF';
      ctx.fillRect(0, 0, w, h);

      const baseScale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const scale = baseScale * zoom;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const ratio = w / 260;
      const drawX = (w - drawW) / 2 + offset.x * ratio;
      const drawY = (h - drawH) / 2 + offset.y * ratio;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    },
    [offset.x, offset.y, zoom]
  );

  useEffect(() => {
    if (mode === 'crop' && rawImageUrl && imageRef.current?.complete) {
      drawCropCanvas(previewCanvasRef.current, 260);
    }
  }, [mode, rawImageUrl, zoom, offset, drawCropCanvas]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !ALLOWED_AVATAR_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number]
      )
    ) {
      setError('Unsupported file format. Please choose JPG, JPEG, PNG, or WEBP.');
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setError('File is larger than 2 MB. Please select a smaller image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        imageRef.current = img;
        setRawImageUrl(dataUrl);
        setZoom(1.15);
        setOffset({ x: 0, y: 0 });
        setMode('crop');
        setTimeout(() => drawCropCanvas(previewCanvasRef.current, 260), 20);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    setDragging(true);
    dragStartRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    setOffset({
      x: Math.max(-180, Math.min(180, e.clientX - dragStartRef.current.x)),
      y: Math.max(-180, Math.min(180, e.clientY - dragStartRef.current.y)),
    });
  };

  const handlePointerUp = () => setDragging(false);

  const handleSavePreset = async (pref: AvatarPreference) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar_preference: pref }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update avatar.');
      } else if (data.user) {
        onUpdated(data.user);
        onClose();
      }
    } catch {
      setError('Network error while saving avatar.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCroppedUpload = async () => {
    if (!imageRef.current) return;
    setSaving(true);
    setError(null);

    try {
      const exportCanvas = document.createElement('canvas');
      drawCropCanvas(exportCanvas, 400);
      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob(resolve, 'image/webp', 0.9)
      );
      if (!blob) {
        setError('Unable to process cropped image.');
        setSaving(false);
        return;
      }

      const formData = new FormData();
      formData.append('file', blob, 'avatar.webp');

      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Upload failed.');
      } else if (data.user) {
        onUpdated(data.user);
        onClose();
      }
    } catch {
      setError('Network error while uploading photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveUploadedPhoto = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/profile/avatar', {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to remove photo.');
      } else if (data.user) {
        onUpdated(data.user);
        onClose();
      }
    } catch {
      setError('Network error while removing photo.');
    } finally {
      setSaving(false);
    }
  };

  const activeType: AvatarType = user.avatar_type;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14264B]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Customize Profile Photo & Avatar"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-[#E8EDF5] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8EDF5]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#EEF4FF] text-[#2457D6] flex items-center justify-center">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#172033]">
                Profile Photo &amp; Avatar
              </h3>
              <p className="text-xs text-[#68748A]">
                Choose a curated avatar or upload and crop your own photo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#68748A] hover:bg-[#F7F9FC] hover:text-[#172033]"
            aria-label="Close avatar dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />

          {mode === 'presets' ? (
            <>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#68748A] mb-3">
                  Smart Default Avatars
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {DEFAULT_AVATAR_OPTIONS.map((opt) => {
                    const isSelected =
                      selectedPref === opt.id && activeType !== 'uploaded';
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedPref(opt.id)}
                        className={`relative flex flex-col items-center text-center rounded-xl p-3.5 border transition-all ${
                          selectedPref === opt.id
                            ? 'border-[#2457D6] bg-[#EEF4FF]/60 ring-2 ring-[#2457D6]/20'
                            : 'border-[#E8EDF5] hover:border-[#2457D6]/40 bg-white'
                        }`}
                      >
                        {isSelected && (
                          <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-[#15966B] text-white flex items-center justify-center">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        <img
                          src={opt.url}
                          alt={opt.label}
                          className="h-16 w-16 rounded-full object-cover border border-[#E8EDF5] mb-2.5"
                        />
                        <span className="text-sm font-semibold text-[#172033]">
                          {opt.label}
                        </span>
                        <span className="text-[11px] text-[#68748A] mt-0.5 leading-snug">
                          {opt.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-[#2457D6]/40 bg-[#F7F9FC] p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-center sm:text-left">
                  <p className="text-sm font-semibold text-[#172033]">
                    Upload My Own Photo
                  </p>
                  <p className="text-xs text-[#68748A]">
                    JPG, JPEG, PNG or WEBP up to 2 MB • Includes crop &amp; zoom
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl bg-white border border-[#E8EDF5] px-4 py-2.5 text-sm font-semibold text-[#2457D6] hover:bg-[#EEF4FF] transition-colors shrink-0"
                >
                  <Upload className="h-4 w-4" />
                  {activeType === 'uploaded' ? 'Replace Photo' : 'Choose File'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8EDF5]">
                {activeType === 'uploaded' ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleRemoveUploadedPhoto}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove Uploaded Photo
                  </button>
                ) : (
                  <span className="text-xs text-[#68748A]">
                    Saved across all dashboards &amp; devices
                  </span>
                )}

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-[#E8EDF5] px-4 py-2 text-sm font-semibold text-[#68748A] hover:bg-[#F7F9FC]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSavePreset(selectedPref)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2457D6] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1D47B5] disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Avatar
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col items-center">
                <div
                  className="relative h-[260px] w-[260px] rounded-full overflow-hidden border-4 border-[#2457D6] shadow-lg cursor-grab active:cursor-grabbing touch-none select-none bg-[#EEF4FF]"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                >
                  <canvas
                    ref={previewCanvasRef}
                    className="h-full w-full block"
                  />
                </div>
                <p className="text-xs text-[#68748A] mt-2.5">
                  Drag image to reposition inside the circular frame
                </p>
              </div>

              <div className="flex items-center gap-3 px-2">
                <ZoomOut className="h-4 w-4 text-[#68748A] shrink-0" />
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#2457D6]"
                  aria-label="Zoom profile photo"
                />
                <ZoomIn className="h-4 w-4 text-[#68748A] shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1.15);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E8EDF5] px-2.5 py-1 text-xs font-medium text-[#68748A] hover:bg-[#F7F9FC]"
                  title="Reset position & zoom"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E8EDF5]">
                <button
                  type="button"
                  onClick={() => setMode('presets')}
                  className="rounded-xl border border-[#E8EDF5] px-4 py-2 text-sm font-semibold text-[#68748A] hover:bg-[#F7F9FC]"
                >
                  Back to Avatars
                </button>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-xl border border-[#E8EDF5] px-4 py-2 text-sm font-semibold text-[#172033] hover:bg-[#F7F9FC]"
                  >
                    Change File
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveCroppedUpload}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2457D6] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1D47B5] disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Crop &amp; Save Photo
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
