import { Icon } from './Icon';

/** Hộp thoại báo truy cập bị từ chối. Không có nút nâng quyền. */
export function AccessDenied({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onPointerDown={onClose}>
      <div className="modal den" role="alertdialog" aria-label="Truy cập bị từ chối" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-title">
          <Icon name="shield" size={18} /> Truy cập bị từ chối
        </div>
        <p>{message}</p>
        <div className="modal-actions">
          <button className="btn primary" onClick={onClose} autoFocus>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
