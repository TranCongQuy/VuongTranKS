'use client';

import type { Attachment, Task } from './types';
import { evidenceBucket, supabase } from './supabase';
import { sharedWorkspace } from './workspace-mode';
import { workspaceRequest } from './workspace-client';

async function compressPhoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 400000) return file;
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const encoded = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.83));
    return encoded && encoded.size < file.size ? new File([encoded], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } finally { bitmap.close(); }
}
async function videoDuration(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const video = document.createElement('video');
      const timer = setTimeout(() => reject(new Error('Không đọc được thời lượng video.')), 12000);
      video.onloadedmetadata = () => { clearTimeout(timer); resolve(video.duration); };
      video.onerror = () => { clearTimeout(timer); reject(new Error('Không đọc được video.')); };
      video.preload = 'metadata';
      video.src = url;
    });
    if (!Number.isFinite(duration) || duration > 600.5) throw new Error('Video cần có thời lượng tối đa 10 phút.');
    return Math.round(duration);
  } finally { URL.revokeObjectURL(url); }
}
export async function prepareEvidence(original: File, task: Task, userId: string): Promise<Attachment> {
  if (!original.size || original.size > 50 * 1024 * 1024) throw new Error('Chọn tệp từ 1 byte đến 50 MB.');
  const file = await compressPhoto(original).catch(() => original);
  if (!['image/jpeg','image/png','image/webp','application/pdf','video/mp4','video/webm','video/quicktime'].includes(file.type)) {
    throw new Error('Chọn ảnh JPEG, PNG, WebP, video MP4, WebM, MOV hoặc PDF.');
  }
  const type = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'document';
  const duration = type === 'video' ? await videoDuration(file) : undefined;
  const base = { name: file.name.slice(0, 120), type, size: file.size, duration, projectId: task.projectId,
    taskId: task.id, uploadedBy: userId, createdAt: new Date().toISOString() } as const;
  if (sharedWorkspace) {
    if (!supabase) throw new Error('Thiếu kết nối kho minh chứng.');
    const upload = await workspaceRequest<{ id: string; path: string; token: string }>({
      action: 'prepareUpload', taskId: task.id, mime: file.type, size: file.size,
    });
    const { error } = await supabase.storage.from(evidenceBucket).uploadToSignedUrl(upload.path, upload.token, file, { contentType: file.type });
    if (error) throw new Error('Tải tệp thất bại. Hãy chọn lại tệp để thử lại.');
    return { ...base, id: upload.id, storagePath: upload.path, url: '' };
  }
  if (file.size > 1.5 * 1024 * 1024) throw new Error('Bản demo lưu tối đa 1,5 MB sau khi nén.');
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được tệp.'));
    reader.readAsDataURL(file);
  });
  return { ...base, id: crypto.randomUUID(), url };
}
