'use client';
import { useState } from 'react';
import { addDays, todayLK } from '@/lib/util';
import type { Task } from '@/lib/types';
import { Topbar } from '@/components/admin/Shell';
import { DoneModal, TaskLine, TaskModal } from '@/components/admin/Tasks';
import Icon from '@/components/staff/Icon';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton } from '@/components/staff/bits';

export default function FollowUpsPage() {
  const { data, error } = useApi<Task[]>('/api/tasks');
  const { me } = useStaff();
  const [who, setWho] = useState<'mine' | 'all' | 'done'>('mine');
  const [add, setAdd] = useState(false);
  const [edit, setEdit] = useState<Task | undefined>();
  const [done, setDone] = useState<Task | null>(null);
  const today = todayLK(), week = addDays(today, 7);
  const list = (data || []).filter((t) => (who === 'done' ? t.done_at : !t.done_at && (who === 'all' || t.user_id === me.id || !t.user_id)));
  const groups: [string, Task[]][] = who === 'done' ? [['Done', [...list].reverse()]] : [['Late', list.filter((t) => t.due_date < today)], ['Today', list.filter((t) => t.due_date === today)],
    ['Next 7 days', list.filter((t) => t.due_date > today && t.due_date <= week)], ['Later', list.filter((t) => t.due_date > week)]];
  return (
    <>
      <Topbar title="Follow-ups" note="Calls to make and visits to go to, on the right day."><button className="btn btn-primary" onClick={() => setAdd(true)}><Icon name="plus" />Add reminder</button></Topbar>
      <div className="content">
        {error ? <Empty card title="Could not load this page">{error}</Empty> : !data ? <Skeleton /> : <>
          <div className="quick">{([['mine', 'For me'], ['all', 'Everyone'], ['done', 'Done']] as const).map(([k, t]) => <button key={k} className={`chip${who === k ? ' on' : ''}`} aria-pressed={who === k} onClick={() => setWho(k)}>{t}</button>)}</div>
          {list.length ? groups.filter(([, x]) => x.length).map(([name, x]) => (
            <section key={name} className="card card-pad task-group"><h3>{name} <span className="muted">{x.length}</span></h3>{x.slice(0, 100).map((t) => <TaskLine key={t.id} t={t} onDone={setDone} onEdit={setEdit} showDay={name !== 'Today'} />)}</section>
          )) : <Empty card title={who === 'done' ? 'Nothing done yet' : 'Nobody to call'}>Press “Remind me to call” on a land, a buyer or an inquiry, and it appears here on the right day.</Empty>}
        </>}
      </div>
      <TaskModal open={add} onClose={() => setAdd(false)} /><TaskModal open={!!edit} task={edit} onClose={() => setEdit(undefined)} /><DoneModal task={done} onClose={() => setDone(null)} />
    </>
  );
}
