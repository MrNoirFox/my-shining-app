import { LoaderCircle, Check, CircleAlert } from 'lucide-react';
export function Mark({ phase }: { phase: 'busy' | 'error' | 'done' }) {
  const Icon = phase === 'busy' ? LoaderCircle : phase === 'error' ? CircleAlert : Check;
  return <Icon aria-hidden size={16} className={'markStatus ' + phase} />;
}
