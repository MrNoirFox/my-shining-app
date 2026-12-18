import { LoaderCircle, Check, CircleAlert } from 'lucide-react';
export function Mark({ phase, size = 16 }: { phase: 'busy' | 'error' | 'done'; size?: number }) {
  const Icon = phase === 'busy' ? LoaderCircle : phase === 'error' ? CircleAlert : Check;
  return <Icon aria-hidden size={size} className={'markStatus ' + phase} />;
}
