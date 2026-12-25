import { Icon } from './Icon';


export function AccessDenied({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onPointerDown={onClose}>
      <div className="modal den" role="alertdialog" aria-label="Access denied" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-title">
          <Icon name="shield" size={18} /> Access denied
        </div>
        <p>{message}</p>
        <div className="modal-actions">
          <button className="btn primary" onClick={onClose} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
