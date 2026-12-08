'use client';

import React, { useState, useRef } from 'react';
import { Task, Attachment, IncidentSeverity } from '@/lib/types';
import { prepareEvidence } from '@/lib/evidence';
import { sharedWorkspace } from '@/lib/workspace-mode';
import { workspaceCommand } from '@/lib/workspace-client';
import { useConstructionStore } from '@/lib/store';
import {
  Camera,
  FileText,
  UploadCloud,
  CheckCircle2,
  Trash2,
  AlertTriangle,
  Film,
  Image as ImageIcon,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/Modal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Switch } from '@/components/ui/Switch';
import { IconBtn } from '@/components/ui/RowMenu';

interface TaskUpdateModalProps {
  task: Task | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export function TaskUpdateModal({ task, onClose, onSuccess }: TaskUpdateModalProps) {
  const report = workspaceCommand('report');
  const [uploadName, setUploadName] = useState('');
  const currentUser = useConstructionStore((s) => s.currentUser);

  const [progress, setProgress] = useState(task ? task.progress : 50);
  const [note, setNote] = useState('');
  const [weather, setWeather] = useState('');
  const [manpower, setManpower] = useState('');
  const [logDate, setLogDate] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Incident state
  const [hasIncident, setHasIncident] = useState(false);
  const [incidentTitle, setIncidentTitle] = useState('');
  const [incidentType, setIncidentType] = useState<'weather' | 'material' | 'technical' | 'site' | 'other'>('weather');
  const [incidentSeverity, setIncidentSeverity] = useState<IncidentSeverity>('high');
  const [incidentDescription, setIncidentDescription] = useState('');
  const [incidentSolution, setIncidentSolution] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  if (!task) return null;

  const isLocked = task.status === 'approved' || task.status === 'submitted';

  const handleMilestoneClick = (val: number) => {
    setProgress(val);
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length || isProcessingFiles) return;
    if (files.length + attachments.length > 20) { setErrorMessage('Tối đa 20 tệp trong một báo cáo.'); return; }
    setIsProcessingFiles(true);
    setErrorMessage(null);
    const errors: string[] = [];
    try {
      for (const file of files) {
        setUploadName(file.name);
        try {
          const attachment = await prepareEvidence(file, task, currentUser.id);
          setAttachments(current => [...current, attachment]);
        } catch (error) { errors.push(file.name + ' — ' + (error instanceof Error ? error.message : 'Tải thất bại.')); }
      }
    } finally {
      setIsProcessingFiles(false);
      setUploadName('');
      if (errors.length) setErrorMessage(errors.join(' · '));
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isProcessingFiles) return;
    if (!note.trim() || (hasIncident && !incidentTitle.trim())) {
      toast.error('Điền ghi chú hiện trường và tiêu đề sự cố nếu có.');
      return;
    }
    setIsSubmitting(true);
    const ok = await report(task.id, { progress, note, attachments, weather, manpower, logDate }, hasIncident ? {
      title: incidentTitle.trim(), type: incidentType, severity: incidentSeverity,
      description: incidentDescription.trim(), solution: incidentSolution.trim(), status: 'open', reportedBy: currentUser.name,
    } : undefined);
    setIsSubmitting(false);
    if (!ok) return;
    toast.success(progress === 100 ? 'Đã gửi báo cáo hoàn thành, đang chờ chủ trì duyệt.' : 'Đã lưu báo cáo tiến độ.');
    onSuccess?.();
    onClose();
  };

  const footer = (
    <>
      <button type="button" onClick={onClose} className="btn-ghost">
        Đóng
      </button>
      {!isLocked && (
        <button
          type="submit"
          form="update-form"
          disabled={isSubmitting || isProcessingFiles}
          className="btn-primary"
        >
          <Send className="w-4 h-4" />
          <span>Gửi báo cáo tiến độ</span>
        </button>
      )}
    </>
  );

  return (
    <Modal
      open
      onClose={onClose}
      title="Báo cáo tiến độ & Minh chứng"
      subtitle={task.title}
      footer={footer}
      size="lg"
    >
      <div className="space-y-5">
        {/* Locked state warning */}
        {isLocked && (
          <div className="p-4 rounded-2xl bg-pine-100/60 dark:bg-pine-600/10 border border-pine-500/30 text-pine-700 dark:text-pine-500 text-[13px] flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <div>
              <strong className="block font-bold">Nhiệm vụ này đã được nghiệm thu</strong>
              Nhiệm vụ đang chờ duyệt hoặc đã nghiệm thu.
            </div>
          </div>
        )}

        {/* Returned notice if any */}
        {task.status === 'returned' && task.returnReason && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300 text-[13px] space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-4 h-4" />
              Yêu cầu chỉnh sửa từ Chỉ huy trưởng:
            </div>
            <p className="italic bg-parchment/70 dark:bg-night-card/60 p-2.5 rounded-xl border border-rose-200 dark:border-rose-500/20">
              &ldquo;{task.returnReason}&rdquo;
            </p>
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {!isLocked && (
          <form onSubmit={handleSubmit} id="update-form" className="space-y-5">
            {/* Progress Slider */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-night-line/40 border border-line dark:border-night-line space-y-3">
              <div className="flex items-center justify-between">
                <label className="lbl mb-0">
                  Mức độ hoàn thành thực tế
                </label>
                <span className="font-tabular text-xl font-black text-pine-700 dark:text-pine-500">
                  {progress}%
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full h-2.5 bg-cream-deep dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-pine-600"
              />

              {/* Quick milestones — SegmentedControl thay hàng nút rời */}
              <SegmentedControl
                value={String(progress)}
                onChange={(v) => handleMilestoneClick(Number(v))}
                size="sm"
                options={[
                  { value: '25', label: '25%' },
                  { value: '50', label: '50%' },
                  { value: '75', label: '75%' },
                  { value: '100', label: '100% · Gửi duyệt' },
                ]}
              />

              {progress === 100 && (
                <p className="text-[11px] text-navy-700 dark:text-navy-100 font-medium">
                  Báo 100% sẽ tự động chuyển nhiệm vụ sang trạng thái <strong>Chờ duyệt</strong> và gửi thông báo cho Thầy Vương.
                </p>
              )}
            </div>

            {/* Note */}
            <div>
              <label className="lbl">
                Ghi chú nhật ký hiện trường *
              </label>
              <textarea
                required
                rows={3}
                maxLength={2000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Mô tả cụ thể khối lượng đã làm hôm nay, chủng loại vật tư, kết quả đo đạc..."
                className="input text-[13px]"
              />
            </div>

            {/* Nhật ký B7: ngày, thời tiết, nhân lực */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="lbl">Ngày thi công</label>
                <input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} className="input" />
              </div>
              <div>
                <label className="lbl">Thời tiết</label>
                <select value={weather} onChange={(e) => setWeather(e.target.value)} className="input">
                  <option value="">— Chưa ghi —</option>
                  <option value="Nắng">Nắng</option>
                  <option value="Nhiều mây">Nhiều mây</option>
                  <option value="Mưa nhỏ">Mưa nhỏ</option>
                  <option value="Mưa lớn">Mưa lớn</option>
                  <option value="Giông/bão">Giông/bão</option>
                </select>
              </div>
              <div>
                <label className="lbl">Nhân lực (người/ca)</label>
                <input type="text" maxLength={60} value={manpower} onChange={(e) => setManpower(e.target.value)} placeholder="Vd: 12 công nhân + 2 kỹ thuật" className="input" />
              </div>
            </div>

            {/* Mục phát sinh / Sự cố hiện trường (Incident Reporting) */}
            <div className="p-4 rounded-2xl border border-amber-300/70 bg-amber-50 dark:bg-amber-500/5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-bold text-ink dark:text-slate-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-gold-600 dark:text-gold-400" />
                  Ghi nhận mục phát sinh / Trở ngại thi công (thời tiết, chậm tiến độ,...)
                </span>
                <Switch
                  checked={hasIncident}
                  onChange={(v) => setHasIncident(v)}
                  label="Ghi nhận mục phát sinh"
                />
              </div>
              {hasIncident && (
                <span className="inline-block text-[10px] px-2 py-0.5 rounded-full font-bold bg-gold-100 text-gold-600 dark:bg-gold-500/15 dark:text-gold-400">
                  Báo cáo phát sinh
                </span>
              )}

              {hasIncident && (
                <div className="space-y-3 pt-3 border-t border-amber-300/40 text-[13px]">
                  <div>
                    <label className="lbl">Tiêu đề mục phát sinh *</label>
                    <input
                      type="text"
                      required={hasIncident}
                      value={incidentTitle}
                      onChange={(e) => setIncidentTitle(e.target.value)}
                      placeholder="Ví dụ: Mưa lớn ngập góc sân; Chậm giao ống D200; Địa chất yếu..."
                      className="input"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="lbl">Phân loại trở ngại</label>
                      <select
                        value={incidentType}
                        onChange={(e) =>
                          setIncidentType(
                            e.target.value as 'weather' | 'material' | 'technical' | 'site' | 'other'
                          )
                        }
                        className="input"
                      >
                        <option value="weather">Thời tiết / Mưa bão</option>
                        <option value="material">Chậm vật tư / Thiết bị</option>
                        <option value="technical">Kỹ thuật / Địa chất</option>
                        <option value="site">Mặt bằng / Hiện trường</option>
                        <option value="other">Phát sinh khác</option>
                      </select>
                    </div>

                    <div>
                      <label className="lbl">Mức độ ảnh hưởng</label>
                      <select
                        value={incidentSeverity}
                        onChange={(e) => setIncidentSeverity(e.target.value as IncidentSeverity)}
                        className="input"
                      >
                        <option value="low">Nhẹ (Theo dõi thêm)</option>
                        <option value="medium">Trung bình</option>
                        <option value="high">Nghiêm trọng (Chậm tiến độ)</option>
                        <option value="critical">Rất khẩn cấp (Ngừng thi công)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="lbl">Mô tả chi tiết nguyên nhân</label>
                    <textarea
                      rows={2}
                      value={incidentDescription}
                      onChange={(e) => setIncidentDescription(e.target.value)}
                      placeholder="Mô tả cụ thể trở ngại hiện trường (ví dụ: mưa dầm 3 ngày liên tiếp khiến hố ga bị đọng nước)..."
                      className="input"
                    />
                  </div>

                  <div>
                    <label className="lbl">Phương án khắc phục đề xuất</label>
                    <textarea
                      rows={2}
                      value={incidentSolution}
                      onChange={(e) => setIncidentSolution(e.target.value)}
                      placeholder="Ví dụ: Đã bố trí máy bơm rút nước, đề xuất bổ sung thêm đá dăm 1x2 để đầm nén lại..."
                      className="input"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Attachments Upload Section */}
            <div>
              <label className="lbl">
                Ảnh, video và PDF · {sharedWorkspace ? '50 MB/tệp' : '1,5 MB/tệp sau khi nén'} · Video tối đa 10 phút
              </label>

              {/* Hidden File Inputs */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,video/*,application/pdf,.pdf"
                onChange={handleFilesSelected}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*,video/*"
                capture="environment"
                onChange={handleFilesSelected}
                className="hidden"
              />

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isProcessingFiles || isSubmitting}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-4 rounded-2xl border-2 border-dashed border-line dark:border-night-line hover:border-emerald-400 bg-[#F8FAFC] dark:bg-night-line/30 text-center transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UploadCloud className="w-5 h-5 text-pine-600" />
                  <span className="text-xs font-bold text-ink dark:text-slate-300">
                    Chọn ảnh / video / PDF
                  </span>
                  <span className="text-[10px] text-ink-soft dark:text-slate-400">Từ máy tính / thư viện</span>
                </button>

                <button
                  type="button"
                  disabled={isProcessingFiles || isSubmitting}
                  onClick={() => cameraInputRef.current?.click()}
                  className="p-4 rounded-2xl border-2 border-dashed border-indigo-300 bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/15 text-center transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-5 h-5 text-gold-600 dark:text-gold-400" />
                  <span className="text-xs font-bold text-gold-600 dark:text-gold-400">
                    Chụp / Quay trực tiếp
                  </span>
                  <span className="text-[10px] text-gold-600/80 dark:text-gold-400/80">Camera công trường</span>
                </button>
              </div>

              {/* Trạng thái đọc tệp thật (FileReader) — không dùng % giả */}
              {isProcessingFiles && (
                <div className="mt-3 p-3 rounded-xl bg-slate-100 dark:bg-night-line/50 border border-line dark:border-night-line">
                  <span className="text-xs font-semibold text-ink dark:text-slate-300">
                    Đang xử lý {uploadName}…
                  </span>
                </div>
              )}

              {/* Preview Selected Attachments */}
              {attachments.length > 0 && (
                <div className="mt-3 space-y-2">
                  <span className="lbl">
                    {sharedWorkspace ? 'Đã tải lên kho minh chứng' : 'Đã chuẩn bị'} ({attachments.length})
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {attachments.map((att) => (
                      <div
                        key={att.id}
                        className="relative rounded-xl overflow-hidden border border-line dark:border-night-line p-2.5 bg-[#F8FAFC] dark:bg-night-line/30 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {att.type === 'video' ? (
                            <Film className="w-4 h-4 text-gold-600 dark:text-gold-400 shrink-0" />
                          ) : att.type === 'document' ? (
                            <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                          ) : (
                            <ImageIcon className="w-4 h-4 text-sky-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-ink dark:text-slate-200 truncate">
                              {att.name}
                            </p>
                            <span className="text-[10px] text-ink-soft dark:text-slate-400 font-tabular">
                              {att.size > 1024 * 1024
                                ? `${(att.size / (1024 * 1024)).toFixed(1)} MB`
                                : `${(att.size / 1024).toFixed(0)} KB`}{' '}
                              {att.duration
                                ? `• ${Math.floor(att.duration / 60)}:${(att.duration % 60)
                                    .toString()
                                    .padStart(2, '0')}`
                                : ''}
                            </span>
                          </div>
                        </div>
                        <IconBtn label={`Xoá ${att.name}`} onClick={() => handleRemoveAttachment(att.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </IconBtn>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
