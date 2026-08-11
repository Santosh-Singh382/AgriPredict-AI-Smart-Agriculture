import { useRef, useState } from 'react';
import { Upload, ImagePlus, Loader2, X } from 'lucide-react';
import { getAssetUrl } from '../../utils/helpers.js';

export default function ImageUploader({
  currentImage,
  onUpload,
  loading = false,
  label = 'Crop image',
  aspectClass = 'aspect-video',
}) {
  const [preview, setPreview] = useState('');
  const fileRef = useRef(null);

  const imageUrl = preview || getAssetUrl(currentImage);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
  };

  const handleUpload = () => {
    if (!fileRef.current?.files?.[0]) return;
    onUpload(fileRef.current.files[0]);
  };

  const clearSelection = () => {
    setPreview('');
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div>
      <span className="label-base">{label}</span>
      <div
        className={`relative overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 ${aspectClass}`}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt="Crop preview"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
            <ImagePlus className="h-8 w-8" />
            <span className="text-xs font-medium">No image uploaded</span>
          </div>
        )}

        {preview && (
          <button
            type="button"
            onClick={clearSelection}
            aria-label="Remove selected image"
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white backdrop-blur transition-colors hover:bg-red-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <label
          htmlFor="crop-image-input"
          className="btn-outline cursor-pointer text-xs"
        >
          <Upload size={14} />
          Choose file
          <input
            ref={fileRef}
            id="crop-image-input"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </label>

        {preview && (
          <button
            type="button"
            onClick={handleUpload}
            disabled={loading}
            className="btn-primary text-xs"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload size={14} />}
            {loading ? 'Uploading...' : 'Upload image'}
          </button>
        )}
      </div>
    </div>
  );
}
