import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { getApiAccessKey, setApiAccessKey } from '../utils/accessKey.js';
import { Modal } from './Modal.jsx';

export function AccessKeyModal({ open, reason, onSaved, onClose }) {
  const [value, setValue] = useState(() => getApiAccessKey());

  const handleSubmit = (e) => {
    e.preventDefault();
    setApiAccessKey(value);
    onSaved?.();
  };

  return (
    <Modal
      open={open}
      title="API Access Key Required"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="access-key-form" className="btn btn-green">
            Save & Continue
          </button>
        </>
      }
    >
      <form id="access-key-form" onSubmit={handleSubmit}>
        <div className="alert alert-warning" style={{ marginBottom: 14 }}>
          <KeyRound size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            {reason ||
              'Enter your private API access key configured on the backend. It is saved only in this browser.'}
          </div>
        </div>
        <div className="field">
          <label htmlFor="api-access-key-input">X-API-Key</label>
          <input
            id="api-access-key-input"
            type="password"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Paste your API access key"
            autoFocus
          />
        </div>
      </form>
    </Modal>
  );
}
