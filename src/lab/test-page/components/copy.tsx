import { useState } from 'react';
export function Copy({ text, label }: { text: string; label: string }) {
  const [outcome, setOutcome] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setOutcome('已复制');
    } catch {
      setOutcome('请手动复制');
    }
  }
  return (
    <>
      <button type="button" className="paramBtn" onClick={copy}>
        {label}
      </button>
      <small role="status">{outcome}</small>
      {outcome === '请手动复制' && (
        <textarea className="paramInput" readOnly value={text} onFocus={(e) => e.target.select()} />
      )}
    </>
  );
}
