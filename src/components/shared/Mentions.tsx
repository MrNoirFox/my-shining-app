import { useRef, useState, useEffect } from 'react';
import { useDB, nameOf } from '@/store';
import { match } from '@/utils';
export default function Mentions({
  value,
  setValue,
  max,
  placeholder,
}: {
  value: string;
  setValue: (s: string) => void;
  max: number;
  placeholder: string;
}) {
  const db = useDB(),
    ref = useRef<HTMLTextAreaElement>(null),
    [index, select] = useState(0),
    [cursor, move] = useState(-1);
  useEffect(() => {
    if (max === 300) ref.current?.focus({ preventScroll: true });
  }, []);
  const term = cursor < 0 ? undefined : value.slice(0, cursor).match(/@([^@\s]*)$/)?.[1];
  const people =
    term === undefined
      ? []
      : db.people
          .filter((p) => p.id !== db.me && match(nameOf(p.id) + p.qq + p.name, term))
          .sort((a, b) => Number(db.following.includes(b.id)) - Number(db.following.includes(a.id)))
          .slice(0, 20);
  function insert(text: string, remove = 0) {
    const el = ref.current!,
      pos = el.selectionStart - remove,
      end = pos + text.length;
    setValue((value.slice(0, pos) + text + value.slice(el.selectionEnd)).slice(0, max));
    select(0);
    move(end);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(end, end);
    });
  }
  const choose = (id: number) =>
    insert('@' + db.people.find((p) => p.id === id)!.name + ' ', (term?.length || 0) + 1);
  return (
    <div className="rel mentions">
      <div className="rel">
        <textarea
          ref={ref}
          value={value}
          placeholder={placeholder}
          maxLength={max}
          onChange={(e) => {
            select(0);
            setValue(e.target.value);
            move(e.target.selectionStart);
          }}
          onClick={(e) => move(e.currentTarget.selectionStart)}
          onKeyDown={(e) => {
            if (!people.length || e.nativeEvent.isComposing) return;
            if (e.key === 'Escape' || e.key === 'Enter') {
              e.stopPropagation();
              e.preventDefault();
            }
            if (e.key === 'Escape') move(-1);
            if (e.key === 'Enter') {
              e.preventDefault();
              choose((people[index] ?? people[0]).id);
            }
            if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault();
              select((index + (e.key === 'ArrowUp' ? -1 : 1) + people.length) % people.length);
            }
          }}
        />
        <small className="meter">
          {value.length}/{max}
        </small>
      </div>
      <button className="pill meta" onClick={() => insert('@')}>
        @ 用户
      </button>
      {!!people.length && (
        <div className="popup scroll">
          {people.map((p, i) => (
            <button
              key={p.id}
              className={'menu-item ' + (index === i ? 'accent' : '')}
              onClick={() => choose(p.id)}
            >
              <img className="avatar" src={p.avatar} alt="" />
              {nameOf(p.id)} <small>{p.qq}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
